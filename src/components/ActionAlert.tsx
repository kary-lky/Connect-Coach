"use client";

import { useTranslations } from "next-intl";
import type { ActionResult } from "@/lib/errors";

export function ActionAlert({
  state,
  successMessage,
}: {
  state: ActionResult<unknown> | null;
  successMessage?: string;
}) {
  const tErr = useTranslations("errors");
  if (!state) return null;
  if (state.ok) {
    return successMessage ? <div className="alert alert-success">{successMessage}</div> : null;
  }
  return (
    <div className="alert alert-error" role="alert">
      {tErr(state.error)}
    </div>
  );
}
