"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import {
  updateCoachProfileAction,
  uploadCoachDocAction,
  submitVerificationAction,
} from "@/server/actions/coach";
import { ActionAlert } from "@/components/ActionAlert";

type ProfileProps = {
  displayName: string;
  headline: string;
  bio: string;
  skills: string[];
  languages: string[];
  district: string;
  yearsExperience: number;
  status: string;
};

export function CoachProfileForm({ profile }: { profile: ProfileProps }) {
  const t = useTranslations("coach");
  const [state, formAction, pending] = useActionState(updateCoachProfileAction, null);

  return (
    <form action={formAction} className="stack">
      <ActionAlert state={state} successMessage={t("saved")} />
      <div className="grid-2">
        <div className="field">
          <label htmlFor="displayName">{t("displayName")}</label>
          <input
            id="displayName"
            name="displayName"
            defaultValue={profile.displayName}
            required
            className="input"
          />
        </div>
        <div className="field">
          <label htmlFor="district">{t("district")}</label>
          <input id="district" name="district" defaultValue={profile.district} className="input" />
        </div>
      </div>

      <div className="field">
        <label htmlFor="headline">{t("headline")}</label>
        <input id="headline" name="headline" defaultValue={profile.headline} className="input" />
      </div>

      <div className="field">
        <label htmlFor="bio">{t("bio")}</label>
        <textarea id="bio" name="bio" defaultValue={profile.bio} className="textarea" />
      </div>

      <div className="grid-3">
        <div className="field">
          <label htmlFor="skills">{t("skills")}</label>
          <input
            id="skills"
            name="skills"
            defaultValue={profile.skills.join(", ")}
            className="input"
          />
        </div>
        <div className="field">
          <label htmlFor="languages">{t("languages")}</label>
          <input
            id="languages"
            name="languages"
            defaultValue={profile.languages.join(", ")}
            className="input"
          />
        </div>
        <div className="field">
          <label htmlFor="yearsExperience">{t("yearsExperience")}</label>
          <input
            id="yearsExperience"
            name="yearsExperience"
            type="number"
            min={0}
            max={60}
            defaultValue={profile.yearsExperience}
            className="input"
          />
        </div>
      </div>

      <button type="submit" disabled={pending} className="btn btn-primary" style={{ width: "fit-content" }}>
        {t("saveProfile")}
      </button>
    </form>
  );
}

export function UploadDocForm() {
  const t = useTranslations("coach");
  const [state, formAction, pending] = useActionState(uploadCoachDocAction, null);

  return (
    <form action={formAction} className="stack">
      <ActionAlert state={state} />
      <div className="grid-2">
        <div className="field">
          <label htmlFor="title">{t("docTitle")}</label>
          <input id="title" name="title" required minLength={2} maxLength={100} className="input" />
        </div>
        <div className="field">
          <label htmlFor="file">{t("docFile")}</label>
          <input
            id="file"
            name="file"
            type="file"
            required
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="input"
          />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn btn-navy" style={{ width: "fit-content" }}>
        {t("uploadDoc")}
      </button>
    </form>
  );
}

export function SubmitVerificationButton() {
  const t = useTranslations("coach");
  const [state, formAction, pending] = useActionState(submitVerificationAction, null);

  return (
    <form action={formAction} className="stack-sm">
      <ActionAlert state={state} successMessage={t("submittedVerify")} />
      <button type="submit" disabled={pending} className="btn btn-primary">
        {t("submitVerify")}
      </button>
    </form>
  );
}
