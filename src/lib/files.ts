import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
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

function uploadDir() {
  return path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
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
  const full = path.join(uploadDir(), storageKey);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, buf, { mode: 0o600 });

  const originalName = (file.name || "upload").replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 120);
  try {
    return await tx.file.create({
      data: { ownerId, kind, mime: type.mime, size: buf.length, storageKey, originalName },
    });
  } catch (e) {
    await unlink(full).catch(() => {});
    throw e;
  }
}

export async function readStoredFile(storageKey: string) {
  const full = path.join(uploadDir(), storageKey);
  // Guard against path traversal even though keys are generated server-side.
  if (!full.startsWith(uploadDir() + path.sep)) throw new AppError("notFound", 404);
  return readFile(full);
}
