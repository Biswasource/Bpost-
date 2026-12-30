import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/admin";
import { isSmtpConfigured, sendOtpEmail } from "@/lib/mail/nodemailer";

const sendSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  purpose: z.enum(["signup", "login"]).default("login"),
});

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
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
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
    const purpose = parsed.data.purpose;
    const admin = createAdminClient();

    // Enforce 30-second resend cooldown
    const { data: recent, error: recentError } = await admin
      .from("otp_codes")
      .select("created_at")
      .eq("email", email)
      .eq("purpose", purpose)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (recentError) {
      return NextResponse.json(
        {
          error:
            "otp_codes table is missing. Run supabase/migrations/20261230000002_otp_codes.sql in Supabase SQL Editor.",
        },
        { status: 500 }
      );
    }

    if (recent?.created_at) {
      const elapsedSec = (Date.now() - new Date(recent.created_at).getTime()) / 1000;
      if (elapsedSec < 30) {
        return NextResponse.json(
          { error: `Please wait ${Math.ceil(30 - elapsedSec)}s before requesting another code.` },
          { status: 429 }
        );
      }
    }

    // For login, check that the account exists
    if (purpose === "login") {
      const { data: list } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const exists = list?.users?.some(
        (u) => u.email?.toLowerCase() === email
      );
      if (!exists) {
        return NextResponse.json(
          { error: "No account found with this email. Please sign up first." },
          { status: 404 }
        );
      }
    }

    // Generate cryptographically secure 6-digit OTP
    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = hashCode(email, code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const { error: insertError } = await admin.from("otp_codes").insert({
      email,
      code_hash: codeHash,
      purpose,
      expires_at: expiresAt,
    });

    if (insertError) throw insertError;

    await sendOtpEmail({ to: email, code, purpose });

    return NextResponse.json({ success: true, message: "OTP sent via email" });
  } catch (err) {
    console.error("[otp/send]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send OTP email" },
      { status: 500 }
    );
  }
}
