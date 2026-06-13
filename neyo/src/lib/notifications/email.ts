/**
 * Email transport seam (Feature A.7 — Resend, built later).
 *
 * RIGHT NOW: development transport. Logs the email to the server console and
 * reports success. When A.7 lands, replace the body of `sendEmail` with a real
 * Resend call; every caller (magic link, receipts, etc.) keeps working.
 */
export interface SendEmailResult {
  ok: boolean;
  provider: "dev-console" | "resend";
  messageId?: string;
}

export async function sendEmail(
  to: string,
  subject: string,
  body: string
): Promise<SendEmailResult> {
  // --- Real provider goes here in A.7 (Resend) ---
  // await resend.emails.send({ from, to, subject, html: body });

  console.log(`\n[EMAIL → ${to}]\nSubject: ${subject}\n${body}\n`);
  return { ok: true, provider: "dev-console", messageId: `dev_${Date.now()}` };
}

/** In development we surface the magic link to the caller so it can be tested. */
export const SHOW_DEV_LINK = process.env.NODE_ENV !== "production";

/** Base URL for building absolute links in emails. */
export function appBaseUrl(): string {
  return process.env.APP_BASE_URL || "http://localhost:3000";
}
