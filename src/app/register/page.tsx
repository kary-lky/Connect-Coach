import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { getCurrentUser, homeFor } from "@/lib/session";
import { RegisterForm } from "./RegisterForm";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const [locale, sp] = await Promise.all([getLocale(), searchParams]);
  const defaultRole = sp.role === "COACH" ? "COACH" : "STUDENT";
  return <RegisterForm defaultRole={defaultRole} locale={locale} />;
}
