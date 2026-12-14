"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { completeBookingAction } from "@/server/actions/coach";
import { ActionAlert } from "@/components/ActionAlert";

export function CompleteBookingControls({ bookingId }: { bookingId: string }) {
  const t = useTranslations("coach");
  const [state, formAction, pending] = useActionState(completeBookingAction, null);

  return (
    <div className="stack-sm">
      <ActionAlert state={state} />
      <div className="row">
        <form action={formAction}>
          <input type="hidden" name="bookingId" value={bookingId} />
          <input type="hidden" name="outcome" value="COMPLETED" />
          <button type="submit" disabled={pending} className="btn btn-primary btn-sm">
            ✓ {t("markComplete")}
          </button>
        </form>
        <form action={formAction}>
          <input type="hidden" name="bookingId" value={bookingId} />
          <input type="hidden" name="outcome" value="NO_SHOW" />
          <button type="submit" disabled={pending} className="btn btn-outline btn-sm">
            {t("markNoShow")}
          </button>
        </form>
      </div>
    </div>
  );
}
