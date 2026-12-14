"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { cancelBookingAction, reviewBookingAction } from "@/server/actions/student";
import { ActionAlert } from "@/components/ActionAlert";

export function CancelBookingButton({
  bookingId,
  cancellationHours,
}: {
  bookingId: string;
  cancellationHours: number;
}) {
  const t = useTranslations("bookings");
  const [state, formAction, pending] = useActionState(cancelBookingAction, null);

  return (
    <div className="stack-sm">
      <ActionAlert
        state={state}
        successMessage={
          state?.ok
            ? state.data && state.data.refund > 0
              ? t("cancelledRefund", { refund: state.data.refund })
              : t("cancelledNoRefund")
            : undefined
        }
      />
      {!state?.ok && (
        <form
          action={formAction}
          onSubmit={(e) => {
            if (!confirm(t("cancelConfirm", { hours: cancellationHours }))) e.preventDefault();
          }}
        >
          <input type="hidden" name="bookingId" value={bookingId} />
          <button type="submit" disabled={pending} className="btn btn-danger btn-sm">
            {t("cancel")}
          </button>
        </form>
      )}
    </div>
  );
}

export function ReviewBookingForm({ bookingId }: { bookingId: string }) {
  const t = useTranslations("bookings");
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(reviewBookingAction, null);

  if (state?.ok) return <span className="badge badge-jade">✓ {t("reviewed")}</span>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn btn-outline btn-sm">
        ★ {t("leaveReview")}
      </button>
    );
  }

  return (
    <form action={formAction} className="stack-sm" style={{ marginTop: 10 }}>
      <input type="hidden" name="bookingId" value={bookingId} />
      <ActionAlert state={state} />
      <div className="field">
        <label>{t("rating")}</label>
        <select name="rating" defaultValue="5" className="select" style={{ maxWidth: 140 }}>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {"★".repeat(n)} ({n})
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>{t("comment")}</label>
        <textarea name="comment" maxLength={1000} className="textarea" style={{ minHeight: 72 }} />
      </div>
      <div className="row">
        <button type="submit" disabled={pending} className="btn btn-primary btn-sm">
          {t("submitReview")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm">
          ×
        </button>
      </div>
    </form>
  );
}
