import nodemailer from 'nodemailer';

const transport = nodemailer.createTransport(process.env.SMTP_URL);
const FROM = process.env.MAIL_FROM;

const TEMPLATES = {
  invited: ({ workspaceName, inviteUrl }) => ({
    subject: `You're invited to ${workspaceName}`,
    text: `Join ${workspaceName}: ${inviteUrl}`,
  }),
};

export async function sendEmail(template, to, data) {
  const { subject, text } = TEMPLATES[template](data);
  await transport.sendMail({ from: FROM, to, subject, text });
}
