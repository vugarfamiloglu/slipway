// In-app notifications with an optional SMTP email mirror.
// Email is sent only when SMTP_HOST is configured and the user has an email.

import nodemailer from "nodemailer";
import { getDb, nowIso, uid } from "./db";

export function notify(
  userId: string,
  kind: "info" | "task" | "deploy" | "alert",
  title: string,
  body = "",
  link = ""
): void {
  try {
    getDb()
      .prepare(
        `INSERT INTO notifications (id, user_id, kind, title, body, link, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(uid(), userId, kind, title, body, link, nowIso());
    void sendEmail(userId, title, body);
  } catch (e) {
    console.error("[slipway:notify]", e);
  }
}

export function notifyAdmins(
  kind: "info" | "task" | "deploy" | "alert",
  title: string,
  body = "",
  link = ""
): void {
  const admins = getDb()
    .prepare("SELECT id FROM users WHERE role = 'admin' AND deleted_at IS NULL")
    .all() as { id: string }[];
  for (const admin of admins) notify(admin.id, kind, title, body, link);
}

async function sendEmail(userId: string, subject: string, text: string): Promise<void> {
  const host = process.env.SMTP_HOST;
  if (!host) return;
  const user = getDb()
    .prepare("SELECT email, display_name FROM users WHERE id = ?")
    .get(userId) as { email: string; display_name: string } | undefined;
  if (!user?.email) return;
  try {
    const transport = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "1",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" }
        : undefined,
    });
    await transport.sendMail({
      from: process.env.SMTP_FROM ?? "slipway@localhost",
      to: user.email,
      subject: `[Slipway] ${subject}`,
      text,
    });
  } catch (e) {
    console.error("[slipway:email]", e);
  }
}
