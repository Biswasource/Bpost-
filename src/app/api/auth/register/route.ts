import crypto from "crypto";
import { NextResponse } from "next/server";
import { registerSchema } from "@/lib/validations";
import { createAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/admin";
import { isSmtpConfigured, sendOtpEmail } from "@/lib/mail/nodemailer";

function hashCode(email: string, code: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || "bpost-otp-salt";
  return crypto
    .createHash("sha256")
    .update(`${email.toLowerCase()}:${code}:${secret}`)
    .digest("hex");
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details" },
        { status: 400 }
      );
    }

    if (!isSupabaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Supabase admin key is not configured in .env.local." },
        { status: 503 }
      );
    }

    if (!isSmtpConfigured()) {
      return NextResponse.json(
        {
          error:
            "Nodemailer SMTP is not configured yet. Add SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS to .env.local.",
        },
        { status: 503 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const password = parsed.data.password;
    const admin = createAdminClient();

    // Check if user already exists
    const { data: list } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    const existing = list?.users?.find((u) => u.email?.toLowerCase() === email);

    if (existing && existing.email_confirmed_at) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in." },
        { status: 409 }
      );
    }

    if (!existing) {
      const { error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: false,
      });
      if (createError) throw createError;
    } else {
      // Unconfirmed user re-registering: update password & re-send OTP
      await admin.auth.admin.updateUserById(existing.id, { password });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = hashCode(email, code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const { error: insertError } = await admin.from("otp_codes").insert({
      email,
      code_hash: codeHash,
      purpose: "signup",
      expires_at: expiresAt,
    });

    if (insertError) {
      return NextResponse.json(
        {
          error:
            "otp_codes table is missing. Run supabase/migrations/20261230000002_otp_codes.sql in Supabase SQL Editor.",
        },
        { status: 500 }
      );
    }

    await sendOtpEmail({ to: email, code, purpose: "signup" });

    return NextResponse.json({
      success: true,
      message: "Verification code sent to your email",
    });
  } catch (err) {
    console.error("[auth/register]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
