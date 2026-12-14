import "server-only";
import nodemailer from "nodemailer";

type Mail = { to: string; subject: string; text: string; html?: string };

export async function sendMail(mail: Mail) {
  const host = process.env.SMTP_HOST;
  if (!host) {
    if (process.env.NODE_ENV === "production") {
      console.error("[mail] SMTP_HOST is not configured; email not sent to", mail.to);
      return;
    }
    // Development only: print the email instead of sending it.
    console.info(`[mail:dev] To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}`);
    return;
  }
  const transport = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  await transport.sendMail({ from: process.env.MAIL_FROM, ...mail });
}
