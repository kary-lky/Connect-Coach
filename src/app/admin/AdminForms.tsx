"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import {
  reviewCoachAction,
  reviewPurchaseAction,
  reviewPayoutAction,
  setUserStatusAction,
  adjustCreditsAction,
  updateSettingsAction,
  createPackageAction,
} from "@/server/actions/admin";
import { ActionAlert } from "@/components/ActionAlert";
import type { Settings } from "@/lib/settings";

export function CoachReviewForm({ coachId, currentStatus }: { coachId: string; currentStatus: string }) {
  const t = useTranslations("admin");
  const [state, formAction, pending] = useActionState(reviewCoachAction, null);

  return (
    <form action={formAction} className="stack-sm">
      <input type="hidden" name="coachId" value={coachId} />
      <ActionAlert state={state} />
      <input name="note" placeholder={t("notePlaceholder")} maxLength={500} className="input" />
      <div className="row">
        {currentStatus !== "APPROVED" && (
          <button
            type="submit"
            name="decision"
            value="APPROVED"
            disabled={pending}
            className="btn btn-primary btn-sm"
          >
            ✓ {t("approve")}
          </button>
        )}
        {currentStatus !== "REJECTED" && (
          <button
            type="submit"
            name="decision"
            value="REJECTED"
            disabled={pending}
            className="btn btn-danger btn-sm"
          >
            {t("reject")}
          </button>
        )}
        {currentStatus === "APPROVED" && (
          <button
            type="submit"
            name="decision"
            value="SUSPENDED"
            disabled={pending}
            className="btn btn-outline btn-sm"
          >
            {t("suspend")}
          </button>
        )}
      </div>
    </form>
  );
}

export function PurchaseReviewForm({ purchaseId }: { purchaseId: string }) {
  const t = useTranslations("admin");
  const [state, formAction, pending] = useActionState(reviewPurchaseAction, null);

  return (
    <form action={formAction} className="stack-sm">
      <input type="hidden" name="purchaseId" value={purchaseId} />
      <ActionAlert state={state} />
      <input name="note" placeholder={t("notePlaceholder")} maxLength={500} className="input" />
      <div className="row">
        <button
          type="submit"
          name="decision"
          value="APPROVED"
          disabled={pending}
          className="btn btn-primary btn-sm"
        >
          ✓ {t("approve")}
        </button>
        <button
          type="submit"
          name="decision"
          value="REJECTED"
          disabled={pending}
          className="btn btn-danger btn-sm"
        >
          {t("reject")}
        </button>
      </div>
    </form>
  );
}

export function PayoutReviewForm({ payoutId }: { payoutId: string }) {
  const t = useTranslations("admin");
  const [state, formAction, pending] = useActionState(reviewPayoutAction, null);

  return (
    <form action={formAction} className="stack-sm">
      <input type="hidden" name="payoutId" value={payoutId} />
      <ActionAlert state={state} />
      <input name="note" placeholder={t("notePlaceholder")} maxLength={500} className="input" />
      <div className="row">
        <button
          type="submit"
          name="decision"
          value="PAID"
          disabled={pending}
          className="btn btn-primary btn-sm"
        >
          ✓ {t("markPaid")}
        </button>
        <button
          type="submit"
          name="decision"
          value="REJECTED"
          disabled={pending}
          className="btn btn-danger btn-sm"
        >
          {t("reject")}
        </button>
      </div>
    </form>
  );
}

export function UserAdminControls({
  userId,
  status,
  isSelf,
}: {
  userId: string;
  status: string;
  isSelf: boolean;
}) {
  const t = useTranslations("admin");
  const [stState, stAction, stPending] = useActionState(setUserStatusAction, null);
  const [crState, crAction, crPending] = useActionState(adjustCreditsAction, null);

  return (
    <div className="stack-sm">
      <ActionAlert state={stState} />
      <ActionAlert state={crState} />
      <div className="row">
        {!isSelf && (
          <form action={stAction}>
            <input type="hidden" name="userId" value={userId} />
            <input
              type="hidden"
              name="status"
              value={status === "ACTIVE" ? "FROZEN" : "ACTIVE"}
            />
            <button
              type="submit"
              disabled={stPending}
              className={`btn btn-sm ${status === "ACTIVE" ? "btn-danger" : "btn-outline"}`}
            >
              {status === "ACTIVE" ? t("freeze") : t("unfreeze")}
            </button>
          </form>
        )}
        <form action={crAction} className="row" style={{ gap: 6 }}>
          <input type="hidden" name="userId" value={userId} />
          <input
            name="delta"
            type="number"
            required
            placeholder={t("delta")}
            className="input"
            style={{ width: 96, padding: "6px 8px" }}
          />
          <input
            name="note"
            required
            minLength={2}
            placeholder={t("reason")}
            className="input"
            style={{ width: 150, padding: "6px 8px" }}
          />
          <button type="submit" disabled={crPending} className="btn btn-outline btn-sm">
            {t("adjustCredits")}
          </button>
        </form>
      </div>
    </div>
  );
}

export function SettingsForm({ settings }: { settings: Settings }) {
  const t = useTranslations("admin");
  const [state, formAction, pending] = useActionState(updateSettingsAction, null);

  return (
    <form action={formAction} className="stack">
      <ActionAlert state={state} successMessage="Saved." />
      <div className="grid-2">
        <div className="field">
          <label htmlFor="platformFeePercent">{t("platformFee")}</label>
          <input
            id="platformFeePercent"
            name="platformFeePercent"
            type="number"
            min={0}
            max={50}
            defaultValue={settings.platformFeePercent}
            className="input"
          />
        </div>
        <div className="field">
          <label htmlFor="hkdPerCredit">{t("hkdPerCredit")}</label>
          <input
            id="hkdPerCredit"
            name="hkdPerCredit"
            type="number"
            min={1}
            max={1000}
            defaultValue={settings.hkdPerCredit}
            className="input"
          />
        </div>
        <div className="field">
          <label htmlFor="cancellationHours">{t("cancellationHours")}</label>
          <input
            id="cancellationHours"
            name="cancellationHours"
            type="number"
            min={0}
            max={168}
            defaultValue={settings.cancellationHours}
            className="input"
          />
        </div>
        <div className="field">
          <label htmlFor="minPayoutCredits">{t("minPayoutCredits")}</label>
          <input
            id="minPayoutCredits"
            name="minPayoutCredits"
            type="number"
            min={1}
            max={10000}
            defaultValue={settings.minPayoutCredits}
            className="input"
          />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary" style={{ width: "fit-content" }}>
        {t("saveSettings")}
      </button>
    </form>
  );
}

export function CreatePackageForm() {
  const t = useTranslations("admin");
  const [state, formAction, pending] = useActionState(createPackageAction, null);

  return (
    <form action={formAction} className="stack">
      <ActionAlert state={state} />
      <div className="grid-4">
        <div className="field">
          <label>{t("nameZh")}</label>
          <input name="nameZh" required className="input" />
        </div>
        <div className="field">
          <label>{t("nameEn")}</label>
          <input name="nameEn" required className="input" />
        </div>
        <div className="field">
          <label>Credits</label>
          <input name="credits" type="number" min={1} required className="input" />
        </div>
        <div className="field">
          <label>{t("priceDollars")}</label>
          <input name="priceHkdDollars" type="number" min={1} required className="input" />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn btn-navy" style={{ width: "fit-content" }}>
        + {t("addPackage")}
      </button>
    </form>
  );
}
