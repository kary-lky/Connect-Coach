import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "@/lib/db";
import { getS3Config, sniff } from "@/lib/files";
import { registerUser } from "@/server/services/account";
import {
  bookSlot,
  cancelBookingByStudent,
  cancelSlot,
  completeBooking,
  createSlots,
  creditCredits,
  reviewBooking,
} from "@/server/services/booking";
import { reviewCoachProfile, updateCoachProfile } from "@/server/services/coach";
import { requestPayout, reviewCreditPurchase, reviewPayout } from "@/server/services/payments";
import { setUserStatus } from "@/server/services/admin";

const tag = `test_${Date.now()}`;
const createdUserIds: string[] = [];

async function makeUser(suffix: string, role: "STUDENT" | "COACH") {
  const email = `${tag}_${suffix}@test.local`;
  const res = await registerUser({
    name: `Test ${suffix}`,
    email,
    password: "StrongPassword123!",
    role,
    locale: "zh-HK",
    acceptTerms: "on",
  });
  createdUserIds.push(res.id);
  const full = await prisma.user.findUniqueOrThrow({
    where: { id: res.id },
    include: { coachProfile: true },
  });
  return full;
}

describe("Connect Coach v2 security & business invariants", () => {
  let adminId: string;

  beforeAll(async () => {
    const admin = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
    adminId = admin.id;
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it("rejects spoofed file types via magic-byte sniffing", () => {
    expect(sniff(Buffer.from("<script>alert(1)</script>"))).toBeNull();
    expect(sniff(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))?.mime).toBe(
      "image/png",
    );
    expect(sniff(Buffer.from("%PDF-1.7\n1 0 obj"))?.mime).toBe("application/pdf");
  });

  it("resolves S3 config across Railway bare vars, AWS_* vars, S3_* overrides, and null when unset", () => {
    const keys = [
      "S3_BUCKET",
      "S3_ENDPOINT",
      "S3_ACCESS_KEY_ID",
      "S3_SECRET_ACCESS_KEY",
      "S3_REGION",
      "S3_FORCE_PATH_STYLE",
      "AWS_S3_BUCKET_NAME",
      "AWS_ENDPOINT_URL",
      "AWS_ACCESS_KEY_ID",
      "AWS_SECRET_ACCESS_KEY",
      "AWS_DEFAULT_REGION",
      "AWS_REGION",
      "BUCKET",
      "ENDPOINT",
      "ACCESS_KEY_ID",
      "SECRET_ACCESS_KEY",
      "REGION",
    ] as const;
    const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    const clearAll = () => {
      for (const k of keys) delete process.env[k];
    };

    try {
      clearAll();
      expect(getS3Config()).toBeNull();

      // Railway Bucket bare reference vars
      process.env.BUCKET = "rw-bucket";
      process.env.ENDPOINT = "https://t3.storageapi.dev";
      process.env.ACCESS_KEY_ID = "rw-key";
      process.env.SECRET_ACCESS_KEY = "rw-secret";
      process.env.REGION = "auto";
      expect(getS3Config()).toEqual({
        bucket: "rw-bucket",
        endpoint: "https://t3.storageapi.dev",
        accessKeyId: "rw-key",
        secretAccessKey: "rw-secret",
        region: "auto",
        forcePathStyle: false,
      });

      // Railway "Add to Service" AWS_* vars take precedence over bare vars
      process.env.AWS_S3_BUCKET_NAME = "aws-bucket";
      process.env.AWS_ENDPOINT_URL = "https://t3.storageapi.dev";
      process.env.AWS_ACCESS_KEY_ID = "aws-key";
      process.env.AWS_SECRET_ACCESS_KEY = "aws-secret";
      process.env.AWS_DEFAULT_REGION = "us-east-1";
      expect(getS3Config()).toEqual({
        bucket: "aws-bucket",
        endpoint: "https://t3.storageapi.dev",
        accessKeyId: "aws-key",
        secretAccessKey: "aws-secret",
        region: "us-east-1",
        forcePathStyle: false,
      });

      // Explicit S3_* overrides take highest precedence
      process.env.S3_BUCKET = "s3-bucket";
      process.env.S3_ENDPOINT = "https://r2.example.com";
      process.env.S3_ACCESS_KEY_ID = "s3-key";
      process.env.S3_SECRET_ACCESS_KEY = "s3-secret";
      process.env.S3_REGION = "apac";
      process.env.S3_FORCE_PATH_STYLE = "true";
      expect(getS3Config()).toEqual({
        bucket: "s3-bucket",
        endpoint: "https://r2.example.com",
        accessKeyId: "s3-key",
        secretAccessKey: "s3-secret",
        region: "apac",
        forcePathStyle: true,
      });
    } finally {
      clearAll();
      for (const k of keys) {
        if (saved[k] !== undefined) process.env[k] = saved[k];
      }
    }
  });

  it("prevents coach self-verification and requires admin approval before publishing slots", async () => {
    const coachUser = await makeUser("coach1", "COACH");
    const coachId = coachUser.coachProfile!.id;

    // Even if an attacker passes status: 'APPROVED' in raw payload, schema strips it.
    await updateCoachProfile(coachId, {
      displayName: "Attacker Coach",
      headline: "Test",
      bio: "Long enough bio for verification testing purposes.",
      skills: ["React"],
      languages: ["English"],
      district: "Central",
      yearsExperience: 5,
      ...({ status: "APPROVED" } as Record<string, unknown>),
    });

    const reloaded = await prisma.coachProfile.findUniqueOrThrow({ where: { id: coachId } });
    expect(reloaded.status).toBe("DRAFT");

    const tomorrow = new Date(Date.now() + 48 * 3600_000);
    await expect(
      createSlots(coachId, {
        startsAt: tomorrow,
        durationMin: 60,
        skill: "React",
        priceCredits: 30,
        capacity: 1,
        mode: "ONLINE",
      }),
    ).rejects.toThrow("coachNotApproved");

    // Admin approves -> coach can publish slots
    await reviewCoachProfile(adminId, coachId, "APPROVED", "Verified");
    const count = await createSlots(coachId, {
      startsAt: tomorrow,
      durationMin: 60,
      skill: "React",
      priceCredits: 30,
      capacity: 1,
      mode: "ONLINE",
    });
    expect(count).toBe(1);
  });

  it("prevents concurrent overbooking and double-spending credits", async () => {
    const coachUser = await makeUser("coach2", "COACH");
    const coachId = coachUser.coachProfile!.id;
    await reviewCoachProfile(adminId, coachId, "APPROVED");

    const s1 = await makeUser("stu1", "STUDENT");
    const s2 = await makeUser("stu2", "STUDENT");
    await prisma.$transaction(async (tx) => {
      await creditCredits(tx, s1.id, 30, "ADJUSTMENT", null, "test");
      await creditCredits(tx, s2.id, 30, "ADJUSTMENT", null, "test");
    });

    const future = new Date(Date.now() + 72 * 3600_000);
    await createSlots(coachId, {
      startsAt: future,
      durationMin: 60,
      skill: "TypeScript",
      priceCredits: 30,
      capacity: 1,
      mode: "ONLINE",
    });
    const slot = await prisma.slot.findFirstOrThrow({ where: { coachId } });

    // Both students race for the single seat
    const results = await Promise.allSettled([bookSlot(s1.id, slot.id), bookSlot(s2.id, slot.id)]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);

    const updatedSlot = await prisma.slot.findUniqueOrThrow({ where: { id: slot.id } });
    expect(updatedSlot.bookedCount).toBe(1);

    // Winner paid 30; loser still has 30 (rolled back cleanly)
    const [u1, u2] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: s1.id } }),
      prisma.user.findUniqueOrThrow({ where: { id: s2.id } }),
    ]);
    expect(u1.creditBalance + u2.creditBalance).toBe(30);

    // Winner cancels >24h before start -> full refund & seat freed
    const winnerId = u1.creditBalance === 0 ? s1.id : s2.id;
    const booking = await prisma.booking.findFirstOrThrow({ where: { slotId: slot.id } });
    const cancelRes = await cancelBookingByStudent(winnerId, booking.id);
    expect(cancelRes.refund).toBe(30);

    const afterCancel = await prisma.user.findUniqueOrThrow({ where: { id: winnerId } });
    expect(afterCancel.creditBalance).toBe(30);
    const slotAfterCancel = await prisma.slot.findUniqueOrThrow({ where: { id: slot.id } });
    expect(slotAfterCancel.bookedCount).toBe(0);
  });

  it("handles session completion fee settlement, reviews, coach cancellation refunds, and payout guards", async () => {
    const coachUser = await makeUser("coach3", "COACH");
    const coachId = coachUser.coachProfile!.id;
    await reviewCoachProfile(adminId, coachId, "APPROVED");

    const stu = await makeUser("stu3", "STUDENT");
    await prisma.$transaction((tx) => creditCredits(tx, stu.id, 200, "ADJUSTMENT", null, "test"));

    // Create a slot in the future, book it, then move start time to past to test settlement
    const start1 = new Date(Date.now() + 48 * 3600_000);
    await createSlots(coachId, {
      startsAt: start1,
      durationMin: 60,
      skill: "Badminton",
      priceCredits: 100,
      capacity: 2,
      mode: "IN_PERSON",
    });
    const slot1 = await prisma.slot.findFirstOrThrow({ where: { coachId } });
    const booking = await bookSlot(stu.id, slot1.id);

    // Simulate time passing so session has started
    await prisma.slot.update({
      where: { id: slot1.id },
      data: { startsAt: new Date(Date.now() - 3600_000), endsAt: new Date(Date.now() - 1000) },
    });

    const settled = await completeBooking(coachId, booking.id, "COMPLETED");
    expect(settled.fee).toBe(15);
    expect(settled.net).toBe(85);

    // Student reviews completed booking -> coach rating updates
    await reviewBooking(stu.id, booking.id, { rating: 5, comment: "Great coach!" });
    const coachAfter = await prisma.coachProfile.findUniqueOrThrow({ where: { id: coachId } });
    expect(coachAfter.earningsBalance).toBe(85);
    expect(coachAfter.ratingAvg).toBe(5);
    expect(coachAfter.ratingCount).toBe(1);

    // Concurrent payout overdraw attempt (2 requests for 60 credits each against 85 balance)
    const payResults = await Promise.allSettled([
      requestPayout(coachId, { credits: 60, method: "FPS", accountInfo: "91234567" }),
      requestPayout(coachId, { credits: 60, method: "FPS", accountInfo: "91234567" }),
    ]);
    expect(payResults.filter((r) => r.status === "fulfilled").length).toBe(1);

    // Admin rejects payout -> credits returned
    const payout = await prisma.payoutRequest.findFirstOrThrow({ where: { coachId } });
    await reviewPayout(adminId, payout.id, "REJECTED", "Wrong FPS");
    const coachRestored = await prisma.coachProfile.findUniqueOrThrow({ where: { id: coachId } });
    expect(coachRestored.earningsBalance).toBe(85);

    // Coach cancels a future slot -> student gets full refund
    const start2 = new Date(Date.now() + 96 * 3600_000);
    await createSlots(coachId, {
      startsAt: start2,
      durationMin: 60,
      skill: "Badminton",
      priceCredits: 50,
      capacity: 1,
      mode: "IN_PERSON",
    });
    const slot2 = await prisma.slot.findFirstOrThrow({
      where: { coachId, startsAt: start2 },
    });
    await bookSlot(stu.id, slot2.id);
    const beforeCoachCancel = await prisma.user.findUniqueOrThrow({ where: { id: stu.id } });
    expect(beforeCoachCancel.creditBalance).toBe(50);

    await cancelSlot(coachId, slot2.id);
    const afterCoachCancel = await prisma.user.findUniqueOrThrow({ where: { id: stu.id } });
    expect(afterCoachCancel.creditBalance).toBe(100);
  });

  it("makes admin receipt approval strictly idempotent and bumps sessionVersion on freeze", async () => {
    const stu = await makeUser("stu4", "STUDENT");
    const pkg = await prisma.creditPackage.findFirstOrThrow({ where: { active: true } });
    const file = await prisma.file.create({
      data: {
        ownerId: stu.id,
        kind: "RECEIPT",
        mime: "image/png",
        size: 100,
        storageKey: `receipt/${tag}_test.png`,
        originalName: "r.png",
      },
    });
    const purchase = await prisma.creditPurchase.create({
      data: {
        userId: stu.id,
        packageId: pkg.id,
        credits: pkg.credits,
        amountHkd: pkg.priceHkd,
        method: "FPS",
        receiptFileId: file.id,
      },
    });

    // Two concurrent approvals -> only 1 succeeds, credits added once
    const approvals = await Promise.allSettled([
      reviewCreditPurchase(adminId, purchase.id, "APPROVED"),
      reviewCreditPurchase(adminId, purchase.id, "APPROVED"),
    ]);
    expect(approvals.filter((r) => r.status === "fulfilled").length).toBe(1);
    const reloaded = await prisma.user.findUniqueOrThrow({ where: { id: stu.id } });
    expect(reloaded.creditBalance).toBe(pkg.credits);

    // Freeze bumps sessionVersion so existing JWTs are invalidated immediately
    const prevVersion = reloaded.sessionVersion;
    await setUserStatus(adminId, stu.id, "FROZEN");
    const frozen = await prisma.user.findUniqueOrThrow({ where: { id: stu.id } });
    expect(frozen.status).toBe("FROZEN");
    expect(frozen.sessionVersion).toBe(prevVersion + 1);
  });
});
