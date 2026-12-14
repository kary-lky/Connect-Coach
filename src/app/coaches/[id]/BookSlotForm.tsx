"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { bookSlotAction } from "@/server/actions/student";
import { ActionAlert } from "@/components/ActionAlert";

export function BookSlotForm({
  slotId,
  priceCredits,
  disabled,
}: {
  slotId: string;
  priceCredits: number;
  disabled: boolean;
}) {
  const t = useTranslations("coaches");
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(bookSlotAction, null);

  if (state?.ok) {
    return <div className="alert alert-success">{t("bookedSuccess")}</div>;
  }

  if (!open) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="btn btn-primary btn-sm"
      >
        {disabled ? t("full") : t("bookBtn")}
      </button>
    );
  }

  return (
    <form action={formAction} className="stack-sm" style={{ marginTop: 10 }}>
      <input type="hidden" name="slotId" value={slotId} />
      <ActionAlert state={state} />
      <input name="note" maxLength={500} placeholder={t("bookingNote")} className="input" />
      <div className="row">
        <button type="submit" disabled={pending} className="btn btn-primary btn-sm">
          {t("confirmBook", { credits: priceCredits })}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm">
          ×
        </button>
      </div>
    </form>
  );
}
