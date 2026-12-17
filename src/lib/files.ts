import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type { FileKind } from "@prisma/client";
import { prisma, type Tx } from "./db";
import { AppError } from "./errors";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const ALLOWED: Record<string, { mime: string; ext: string }> = {
  png: { mime: "image/png", ext: "png" },
  jpg: { mime: "image/jpeg", ext: "jpg" },
  webp: { mime: "image/webp", ext: "webp" },
  pdf: { mime: "application/pdf", ext: "pdf" },
};

/** Detect file type from magic bytes – never trust the client-supplied MIME type. */
export function sniff(buf: Buffer): (typeof ALLOWED)[string] | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf.toString("ascii", 1, 4) === "PNG") return ALLOWED.png!;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ALLOWED.jpg!;
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP")
    return ALLOWED.webp!;
  if (buf.toString("ascii", 0, 5) === "%PDF-") return ALLOWED.pdf!;
  return null;
}

export type S3Config = {
  bucket: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  forcePathStyle: boolean;
};

/**
 * Resolves S3-compatible object storage configuration from environment variables.
 * Supports S3_* overrides, Railway Bucket "Add to Service" AWS_* vars, Railway
 * Bucket bare reference vars (BUCKET/ENDPOINT/...), Cloudflare R2, and AWS S3.
 * Returns null when object storage is not configured (falls back to local disk).
 */
export function getS3Config(): S3Config | null {
  const bucket =
    process.env.S3_BUCKET ||
    process.env.AWS_S3_BUCKET_NAME ||
    process.env.BUCKET ||
    "";
  const endpoint =
    process.env.S3_ENDPOINT ||
    process.env.AWS_ENDPOINT_URL ||
    process.env.ENDPOINT ||
    undefined;
  const accessKeyId =
    process.env.S3_ACCESS_KEY_ID ||
    process.env.AWS_ACCESS_KEY_ID ||
    process.env.ACCESS_KEY_ID ||
    "";
  const secretAccessKey =
    process.env.S3_SECRET_ACCESS_KEY ||
    process.env.AWS_SECRET_ACCESS_KEY ||
    process.env.SECRET_ACCESS_KEY ||
    "";
  const region =
    process.env.S3_REGION ||
    process.env.AWS_DEFAULT_REGION ||
    process.env.AWS_REGION ||
    process.env.REGION ||
    "auto";
  const forcePathStyle = process.env.S3_FORCE_PATH_STYLE === "true";

  if (!bucket || !accessKeyId || !secretAccessKey) return null;
  return {
    bucket,
    endpoint: endpoint || undefined,
    accessKeyId,
    secretAccessKey,
    region,
    forcePathStyle,
  };
}

let cachedS3: { sig: string; client: S3Client } | null = null;

function getS3Client(cfg: S3Config): S3Client {
  const sig = `${cfg.endpoint ?? ""}|${cfg.bucket}|${cfg.region}|${cfg.accessKeyId}|${cfg.forcePathStyle}`;
  if (cachedS3 && cachedS3.sig === sig) return cachedS3.client;
  const client = new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint,
    forcePathStyle: cfg.forcePathStyle,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  cachedS3 = { sig, client };
  return client;
}

function uploadDir() {
  return path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
}

function localFilePath(storageKey: string) {
  const full = path.join(uploadDir(), storageKey);
  // Guard against path traversal even though keys are generated server-side.
  if (!full.startsWith(uploadDir() + path.sep)) throw new AppError("notFound", 404);
  return full;
}

/** Validates and stores an uploaded file privately, returning the File row. */
export async function saveUpload(
  file: File | null | undefined,
  ownerId: string,
  kind: FileKind,
  tx: Tx = prisma,
) {
  if (!file || typeof file === "string" || file.size === 0) throw new AppError("invalidFile");
  if (file.size > MAX_UPLOAD_BYTES) throw new AppError("fileTooLarge");
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniff(buf);
  if (!type) throw new AppError("invalidFile");

  const storageKey = `${kind.toLowerCase()}/${randomBytes(16).toString("hex")}.${type.ext}`;
  const s3Cfg = getS3Config();

  if (s3Cfg) {
    const client = getS3Client(s3Cfg);
    await client.send(
      new PutObjectCommand({
        Bucket: s3Cfg.bucket,
        Key: storageKey,
        Body: buf,
        ContentType: type.mime,
      }),
    );
  } else {
    const full = localFilePath(storageKey);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, buf, { mode: 0o600 });
  }

  const originalName = (file.name || "upload").replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 120);
  try {
    return await tx.file.create({
      data: { ownerId, kind, mime: type.mime, size: buf.length, storageKey, originalName },
    });
  } catch (e) {
    await deleteStoredFile(storageKey).catch(() => {});
    throw e;
  }
}

export async function readStoredFile(storageKey: string): Promise<Buffer> {
  const s3Cfg = getS3Config();
  if (s3Cfg) {
    const client = getS3Client(s3Cfg);
    try {
      const res = await client.send(
        new GetObjectCommand({
          Bucket: s3Cfg.bucket,
          Key: storageKey,
        }),
      );
      if (!res.Body) throw new AppError("notFound", 404);
      const bytes = await res.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch (e) {
      if (e instanceof AppError) throw e;
      throw new AppError("notFound", 404);
    }
  }
  return readFile(localFilePath(storageKey));
}

export async function deleteStoredFile(storageKey: string): Promise<void> {
  const s3Cfg = getS3Config();
  if (s3Cfg) {
    const client = getS3Client(s3Cfg);
    try {
      await client.send(
        new DeleteObjectCommand({
          Bucket: s3Cfg.bucket,
          Key: storageKey,
        }),
      );
    } catch {
      // Best-effort cleanup; ignore missing or transient errors.
    }
    return;
  }
  try {
    await unlink(localFilePath(storageKey));
  } catch {
    // Ignore missing file.
  }
}
