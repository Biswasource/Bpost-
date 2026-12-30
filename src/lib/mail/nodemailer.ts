import nodemailer from "nodemailer";

export function isSmtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      !process.env.SMTP_USER.includes("your-email")
  );
}

function getTransporter() {
  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === "true"
      : port === 465;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export async function sendOtpEmail({
  to,
  code,
  purpose,
}: {
  to: string;
  code: string;
  purpose: "signup" | "login";
}) {
  if (!isSmtpConfigured()) {
    throw new Error(
      "SMTP is not configured yet. Add SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS to .env.local."
    );
  }

  const from =
    process.env.MAIL_FROM ||
    process.env.SMTP_FROM ||
    `BPost <${process.env.SMTP_USER}>`;
  const subject =
    purpose === "signup"
      ? `${code} is your BPost verification code`
      : `${code} is your BPost login code`;

  const heading =
    purpose === "signup" ? "Verify your email address" : "Sign in to BPost";
  const bodyText =
    purpose === "signup"
      ? "Enter this 6-digit code to finish creating your BPost account."
      : "Enter this 6-digit code to sign in to your BPost account.";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; background: #ffffff; border: 1px solid #e6e7ec; border-radius: 16px;">
      <div style="font-size: 20px; font-weight: 700; color: #0f172a; margin-bottom: 16px;">BPost</div>
      <h1 style="font-size: 18px; font-weight: 600; color: #0c0c0e; margin: 0 0 8px;">${heading}</h1>
      <p style="font-size: 14px; color: #6b7280; margin: 0 0 24px;">${bodyText}</p>
      <div style="background: #f4f4f5; border-radius: 12px; padding: 20px; text-align: center; letter-spacing: 10px; font-size: 32px; font-weight: 700; font-family: monospace; color: #0f172a;">
        ${code}
      </div>
      <p style="font-size: 12px; color: #6b7280; margin: 24px 0 0;">
        This code expires in <strong>10 minutes</strong>. If you did not request this email, you can safely ignore it.
      </p>
    </div>
  `;

  const transporter = getTransporter();
  await transporter.sendMail({
    from,
    to,
    subject,
    text: `${heading}\n\nYour BPost code is: ${code}\n\nExpires in 10 minutes.`,
    html,
  });
}
