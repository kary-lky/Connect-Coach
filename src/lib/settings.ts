import "server-only";
import { prisma, type Tx } from "./db";

export const SETTING_DEFAULTS = {
  /** Percentage of each completed session kept by the platform */
  platformFeePercent: 15,
  /** HKD paid out to coaches per earned credit */
  hkdPerCredit: 5,
  /** Students get a full refund if they cancel at least this many hours before start */
  cancellationHours: 24,
  /** Minimum credits per payout request */
  minPayoutCredits: 20,
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = Record<SettingKey, number>;

export async function getSettings(tx: Tx = prisma): Promise<Settings> {
  const rows = await tx.setting.findMany();
  const out: Settings = { ...SETTING_DEFAULTS };
  for (const r of rows) {
    if (r.key in SETTING_DEFAULTS) {
      const n = Number(r.value);
      if (Number.isFinite(n)) out[r.key as SettingKey] = n;
    }
  }
  return out;
}
