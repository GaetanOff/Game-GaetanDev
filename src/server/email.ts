import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "./env";

let transporter: Transporter | undefined;

function getTransporter(): Transporter {
  if (transporter) return transporter;
  const e = env();
  transporter = nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_SECURE,
    auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASSWORD ?? "" } : undefined,
  });
  return transporter;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Gabarit HTML commun : fond sombre, accent or, compatible clients mail. */
function layout(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="fr"><body style="margin:0;background:#07080d;font-family:Arial,Helvetica,sans-serif;color:#f4f1ea">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#11131c;border:1px solid #2a2d3d;border-radius:16px;padding:32px">
<tr><td style="font-size:13px;letter-spacing:3px;color:#e6b450;text-transform:uppercase">Gaetan Casino</td></tr>
<tr><td style="padding-top:16px;font-size:22px;font-weight:bold">${escapeHtml(title)}</td></tr>
<tr><td style="padding-top:16px;font-size:15px;line-height:1.6;color:#c9cbd6">${bodyHtml}</td></tr>
<tr><td style="padding-top:28px;font-size:12px;color:#6b7085">Monnaie virtuelle sans valeur réelle. Aucun achat ni retrait.</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendPasswordResetEmail(params: { to: string; username: string; url: string }) {
  const { to, username, url } = params;
  const safeUrl = escapeHtml(url);
  const html = layout(
    "Réinitialisation du mot de passe",
    `<p>Bonjour ${escapeHtml(username)},</p>
     <p>Une demande de réinitialisation de mot de passe a été faite pour ton compte. Ce lien est valable 1 heure.</p>
     <p style="padding:16px 0"><a href="${safeUrl}" style="display:inline-block;background:#e6b450;color:#1a1305;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px">Choisir un nouveau mot de passe</a></p>
     <p style="font-size:13px;color:#8d93a8">Si tu n'es pas à l'origine de cette demande, ignore simplement cet email.</p>`,
  );
  await getTransporter().sendMail({
    from: env().MAIL_FROM,
    to,
    subject: "Réinitialise ton mot de passe — Gaetan Casino",
    html,
    text: `Bonjour ${username},\n\nPour choisir un nouveau mot de passe (lien valable 1 heure) :\n${url}\n\nSi tu n'es pas à l'origine de cette demande, ignore cet email.`,
  });
}
