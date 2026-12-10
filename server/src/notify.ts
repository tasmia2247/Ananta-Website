import nodemailer from 'nodemailer';
import { config } from './config.ts';
import { q, one } from './db.ts';

// ── Website cache revalidation (published content appears without redeploys) ─
let pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;
export function revalidate(...tags: string[]): void {
  if (!config.revalidateSecret) return;
  tags.forEach((t) => pending.add(t));
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const list = [...pending, 'site'];
    pending = new Set<string>();
    try {
      await fetch(`${config.websiteUrl}/api/revalidate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-revalidate-secret': config.revalidateSecret },
        body: JSON.stringify({ tags: list }),
        signal: AbortSignal.timeout(4000),
      });
    } catch { /* website may be offline; it also revalidates on a timer */ }
  }, 400);
}

// ── Email: always queued in the database first so failures never lose data ─
const transport = config.smtp.host
  ? nodemailer.createTransport({ host: config.smtp.host, port: config.smtp.port, secure: config.smtp.port === 465, auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined })
  : null;

export interface MailInput { to: string; subject: string; text: string; related?: string | null }
export interface MailResult { queued?: boolean; sent: boolean; error?: string }

export async function sendMail({ to, subject, text, related }: MailInput): Promise<MailResult> {
  const row = (await one<{ id: number }>('INSERT INTO email_outbox (to_addr, subject, body, related) VALUES ($1,$2,$3,$4) RETURNING id', [to, subject, text, related || null]))!;
  if (!transport) return { queued: true, sent: false };
  try {
    await transport.sendMail({ from: config.smtp.from, to, subject, text });
    await q("UPDATE email_outbox SET status='sent', sent_at=now(), attempts=attempts+1 WHERE id=$1", [row.id]);
    return { sent: true };
  } catch (e) {
    await q("UPDATE email_outbox SET status='failed', error=$2, attempts=attempts+1 WHERE id=$1", [row.id, String((e as Error).message).slice(0, 500)]);
    return { sent: false, error: (e as Error).message };
  }
}
