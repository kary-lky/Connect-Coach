"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { createSlotsAction, cancelSlotAction } from "@/server/actions/coach";
import { ActionAlert } from "@/components/ActionAlert";

export function CreateSlotForm({ defaultSkills }: { defaultSkills: string[] }) {
  const t = useTranslations("coach");
  const tCoaches = useTranslations("coaches");
  const [state, formAction, pending] = useActionState(createSlotsAction, null);

  return (
    <form action={formAction} className="stack">
      <ActionAlert
        state={state}
        successMessage={state?.ok ? t("slotAdded", { count: state.data ?? 1 }) : undefined}
      />
      <div className="grid-3">
        <div className="field">
          <label htmlFor="startsAt">{t("startsAt")}</label>
          <input id="startsAt" name="startsAt" type="datetime-local" required className="input" />
        </div>
        <div className="field">
          <label htmlFor="durationMin">{t("duration")}</label>
          <input
            id="durationMin"
            name="durationMin"
            type="number"
            min={15}
            max={480}
            defaultValue={60}
            required
            className="input"
          />
        </div>
        <div className="field">
          <label htmlFor="skill">{t("skill")}</label>
          <input
            id="skill"
            name="skill"
            defaultValue={defaultSkills[0] ?? ""}
            required
            className="input"
          />
        </div>
      </div>

      <div className="grid-4">
        <div className="field">
          <label htmlFor="priceCredits">{t("priceCredits")}</label>
          <input
            id="priceCredits"
            name="priceCredits"
            type="number"
            min={0}
            max={10000}
            defaultValue={25}
            required
            className="input"
          />
        </div>
        <div className="field">
          <label htmlFor="capacity">{t("capacity")}</label>
          <input
            id="capacity"
            name="capacity"
            type="number"
            min={1}
            max={50}
            defaultValue={1}
            required
            className="input"
          />
        </div>
        <div className="field">
          <label htmlFor="mode">{t("mode")}</label>
          <select id="mode" name="mode" defaultValue="ONLINE" className="select">
            <option value="ONLINE">{tCoaches("modeOnline")}</option>
            <option value="IN_PERSON">{tCoaches("modeInPerson")}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="repeatWeeks">{t("repeatWeeks")}</label>
          <input
            id="repeatWeeks"
            name="repeatWeeks"
            type="number"
            min={1}
            max={12}
            defaultValue={1}
            className="input"
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="locationNote">{t("locationNote")}</label>
        <input id="locationNote" name="locationNote" maxLength={200} className="input" />
      </div>

      <button type="submit" disabled={pending} className="btn btn-primary" style={{ width: "fit-content" }}>
        {t("addSlotBtn")}
      </button>
    </form>
  );
}

export function CancelSlotButton({ slotId }: { slotId: string }) {
  const t = useTranslations("coach");
  const [state, formAction, pending] = useActionState(cancelSlotAction, null);

  return (
    <form action={formAction}>
      <input type="hidden" name="slotId" value={slotId} />
      <ActionAlert state={state} />
      <button type="submit" disabled={pending} className="btn btn-danger btn-sm">
        {t("cancelSlot")}
      </button>
    </form>
  );
}
