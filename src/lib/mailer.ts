import nodemailer from "nodemailer";

export function smtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export type Attachment = { filename: string; content: Buffer; contentType: string };

export async function sendMail(to: string, subject: string, text: string, attachments: Attachment[] = []) {
  if (!smtpConfigured()) throw new Error("Aucune boîte mail connectée : reliez votre boîte depuis le menu Connexions, ou utilisez « Ouvrir dans ma messagerie ».");
  const port = Number(process.env.SMTP_PORT ?? 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transport.sendMail({ from: process.env.SMTP_FROM ?? process.env.SMTP_USER, to, subject, text, attachments });
}
