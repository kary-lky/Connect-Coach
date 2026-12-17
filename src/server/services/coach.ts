import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { saveUpload, deleteStoredFile } from "@/lib/files";
import { audit } from "@/lib/audit";

/**
 * Strict allowlist of editable coach profile fields.
 * `status`, `reviewedById`, `earningsBalance`, `ratingAvg` can NEVER be touched here.
 */
export const coachProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(60),
  headline: z.string().trim().max(120).default(""),
  bio: z.string().trim().max(2000).default(""),
  skills: z.array(z.string().trim().min(1).max(40)).max(12),
  languages: z.array(z.string().trim().min(1).max(30)).max(6),
  district: z.string().trim().max(60).default(""),
  yearsExperience: z.coerce.number().int().min(0).max(60).default(0),
});

export async function updateCoachProfile(
  coachId: string,
  input: z.input<typeof coachProfileSchema>,
) {
  const data = coachProfileSchema.parse(input);
  return prisma.coachProfile.update({
    where: { id: coachId },
    data: {
      displayName: data.displayName,
      headline: data.headline,
      bio: data.bio,
      skills: data.skills,
      languages: data.languages,
      district: data.district,
      yearsExperience: data.yearsExperience,
    },
  });
}

export async function addCoachDocument(
  userId: string,
  coachId: string,
  title: string,
  fileInput: File | null | undefined,
) {
  const cleanTitle = z.string().trim().min(2).max(100).parse(title);
  return prisma.$transaction(async (tx) => {
    const file = await saveUpload(fileInput, userId, "QUALIFICATION", tx);
    return tx.coachDocument.create({
      data: { coachId, fileId: file.id, title: cleanTitle },
    });
  });
}

export async function deleteCoachDocument(coachId: string, docId: string) {
  const doc = await prisma.coachDocument.findUnique({
    where: { id: docId },
    include: { file: true },
  });
  if (!doc || doc.coachId !== coachId) throw new AppError("notFound", 404);
  await prisma.file.delete({ where: { id: doc.fileId } });
  await deleteStoredFile(doc.file.storageKey).catch(() => {});
}

/**
 * Coach submits their profile + qualification document(s) for admin verification.
 * Only transitions DRAFT or REJECTED -> PENDING; coaches can never self-approve.
 */
export async function submitCoachForVerification(coachId: string) {
  const profile = await prisma.coachProfile.findUnique({
    where: { id: coachId },
    include: { documents: { select: { id: true } } },
  });
  if (!profile) throw new AppError("notFound", 404);
  if (profile.status !== "DRAFT" && profile.status !== "REJECTED") {
    throw new AppError("alreadyProcessed");
  }
  if (
    !profile.displayName ||
    profile.bio.trim().length < 20 ||
    profile.skills.length === 0 ||
    profile.documents.length === 0
  ) {
    throw new AppError("profileIncomplete");
  }

  return prisma.coachProfile.update({
    where: { id: coachId },
    data: { status: "PENDING", submittedAt: new Date(), reviewNote: null },
  });
}

/** Admin approves, rejects, or suspends a coach profile. */
export async function reviewCoachProfile(
  adminId: string,
  coachId: string,
  decision: "APPROVED" | "REJECTED" | "SUSPENDED",
  note = "",
) {
  return prisma.$transaction(async (tx) => {
    const coach = await tx.coachProfile.findUnique({ where: { id: coachId } });
    if (!coach) throw new AppError("notFound", 404);

    await tx.coachProfile.update({
      where: { id: coachId },
      data: {
        status: decision,
        reviewNote: note.trim().slice(0, 500) || null,
        reviewedById: adminId,
        reviewedAt: new Date(),
      },
    });
    await audit(tx, adminId, `coach.${decision.toLowerCase()}`, "CoachProfile", coachId, {
      note: note.trim().slice(0, 200),
    });
  });
}
