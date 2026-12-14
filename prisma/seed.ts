import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const prisma = new PrismaClient();
const hashPw = (pw: string) => hash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1 });

async function main() {
  // 1. Default platform settings
  const defaults: Record<string, string> = {
    platformFeePercent: "15",
    hkdPerCredit: "5",
    cancellationHours: "24",
    minPayoutCredits: "20",
  };
  for (const [key, value] of Object.entries(defaults)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  // 2. Default HKD credit packages
  const pkgCount = await prisma.creditPackage.count();
  if (pkgCount === 0) {
    await prisma.creditPackage.createMany({
      data: [
        { nameEn: "Starter Pack", nameZh: "體驗套票", credits: 20, priceHkd: 10000, sortOrder: 1 },
        { nameEn: "Standard Pack", nameZh: "標準套票", credits: 50, priceHkd: 24000, sortOrder: 2 },
        { nameEn: "Pro Pack", nameZh: "進階套票", credits: 120, priceHkd: 54000, sortOrder: 3 },
        { nameEn: "Team Pack", nameZh: "專業套票", credits: 250, priceHkd: 105000, sortOrder: 4 },
      ],
    });
  }

  // 3. Initial Admin user
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@example.com").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminPassword && adminPassword.length >= 10) {
    const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (!existing) {
      await prisma.user.create({
        data: {
          email: adminEmail,
          name: "Platform Admin",
          passwordHash: await hashPw(adminPassword),
          role: "ADMIN",
          locale: "zh-HK",
        },
      });
      console.log(`Seeded admin: ${adminEmail}`);
    }
  } else {
    console.warn("Skipping admin seed: set SEED_ADMIN_PASSWORD (>=10 chars) to create admin.");
  }

  // 4. Optional demo data (only when SEED_DEMO=true)
  if (process.env.SEED_DEMO !== "true") return;

  const demoPw = await hashPw("DemoPass2026!");

  const demoCoaches = [
    {
      email: "coach.alex@demo.local",
      name: "Alex Chan",
      displayName: "Alex Chan 陳子朗",
      headline: "資深全端工程師｜React / TypeScript / 系統設計導師",
      bio: "擁有 9 年香港金融科技及初創工程團隊經驗，專注指導轉行工程師、大學畢業專題及技術面試準備。課堂以實戰 code review 與架構拆解為主。",
      skills: ["TypeScript", "React", "Next.js", "System Design", "Career Coaching"],
      languages: ["廣東話", "English"],
      district: "中環 Central",
      yearsExperience: 9,
      ratingAvg: 4.9,
      ratingCount: 14,
      slots: [
        { dayOffset: 2, hour: 19, durationMin: 60, skill: "System Design", priceCredits: 30, capacity: 1, mode: "ONLINE" as const, locationNote: "Google Meet" },
        { dayOffset: 4, hour: 20, durationMin: 60, skill: "React", priceCredits: 25, capacity: 2, mode: "ONLINE" as const, locationNote: "Google Meet" },
        { dayOffset: 6, hour: 14, durationMin: 90, skill: "Career Coaching", priceCredits: 40, capacity: 1, mode: "IN_PERSON" as const, locationNote: "中環共享空間" },
      ],
    },
    {
      email: "coach.claire@demo.local",
      name: "Claire Wong",
      displayName: "Claire Wong 黃詠詩",
      headline: "國家級羽毛球教練｜一對一技術糾正及比賽策略",
      bio: "前香港青年隊代表，持有香港羽毛球總會二級教練證書。擅長步法訓練、發力技巧及雙打戰術部署，適合初學者至校隊成員。",
      skills: ["Badminton", "Footwork", "Fitness", "Match Strategy"],
      languages: ["廣東話", "English", "普通話"],
      district: "九龍灣 Kowloon Bay",
      yearsExperience: 7,
      ratingAvg: 4.8,
      ratingCount: 21,
      slots: [
        { dayOffset: 1, hour: 18, durationMin: 60, skill: "Badminton", priceCredits: 28, capacity: 2, mode: "IN_PERSON" as const, locationNote: "九龍灣體育館 3 號場" },
        { dayOffset: 3, hour: 19, durationMin: 90, skill: "Match Strategy", priceCredits: 36, capacity: 4, mode: "IN_PERSON" as const, locationNote: "觀塘體育館" },
      ],
    },
    {
      email: "coach.david@demo.local",
      name: "David Lam",
      displayName: "David Lam 林志遠",
      headline: "IELTS 8.5 & 商業英語演講教練",
      bio: "牛津大學語言學碩士，曾為跨國銀行及顧問公司提供行政人員簡報與英文面試培訓。提供度身訂造口語練習及即時回饋。",
      skills: ["IELTS", "Business English", "Public Speaking", "Interview Prep"],
      languages: ["English", "廣東話"],
      district: "銅鑼灣 Causeway Bay",
      yearsExperience: 11,
      ratingAvg: 5.0,
      ratingCount: 9,
      slots: [
        { dayOffset: 2, hour: 21, durationMin: 60, skill: "IELTS", priceCredits: 24, capacity: 1, mode: "ONLINE" as const, locationNote: "Zoom" },
        { dayOffset: 5, hour: 11, durationMin: 60, skill: "Business English", priceCredits: 32, capacity: 1, mode: "IN_PERSON" as const, locationNote: "銅鑼灣咖啡室" },
      ],
    },
  ];

  for (const c of demoCoaches) {
    const existing = await prisma.user.findUnique({ where: { email: c.email } });
    if (existing) continue;
    const user = await prisma.user.create({
      data: {
        email: c.email,
        name: c.name,
        passwordHash: demoPw,
        role: "COACH",
        locale: "zh-HK",
        coachProfile: {
          create: {
            displayName: c.displayName,
            headline: c.headline,
            bio: c.bio,
            skills: c.skills,
            languages: c.languages,
            district: c.district,
            yearsExperience: c.yearsExperience,
            status: "APPROVED",
            ratingAvg: c.ratingAvg,
            ratingCount: c.ratingCount,
            reviewedAt: new Date(),
          },
        },
      },
      include: { coachProfile: true },
    });

    if (user.coachProfile) {
      const now = new Date();
      await prisma.slot.createMany({
        data: c.slots.map((s) => {
          const startsAt = new Date(now);
          startsAt.setDate(now.getDate() + s.dayOffset);
          startsAt.setHours(s.hour, 0, 0, 0);
          return {
            coachId: user.coachProfile!.id,
            startsAt,
            endsAt: new Date(startsAt.getTime() + s.durationMin * 60_000),
            skill: s.skill,
            priceCredits: s.priceCredits,
            capacity: s.capacity,
            mode: s.mode,
            locationNote: s.locationNote,
          };
        }),
      });
    }
  }

  // Demo student with starter credits
  const studentEmail = "student@demo.local";
  if (!(await prisma.user.findUnique({ where: { email: studentEmail } }))) {
    const student = await prisma.user.create({
      data: {
        email: studentEmail,
        name: "Kary Lee",
        passwordHash: demoPw,
        role: "STUDENT",
        locale: "zh-HK",
        creditBalance: 100,
      },
    });
    await prisma.creditLedger.create({
      data: {
        userId: student.id,
        delta: 100,
        balanceAfter: 100,
        type: "ADJUSTMENT",
        note: "Demo starter credits",
      },
    });
  }

  console.log("Demo data seeded.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
