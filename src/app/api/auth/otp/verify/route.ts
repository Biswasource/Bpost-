import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/admin";

const verifySchema = z.object({
  email: z.string().email("Enter a valid email address"),
  token: z
    .string()
    .length(6, "OTP must be 6 digits")
    .regex(/^\d{6}$/, "OTP must contain only digits"),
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
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid code" },
        { status: 400 }
      );
    }

    if (!isSupabaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Supabase admin key is not configured." },
        { status: 503 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const { token, purpose } = parsed.data;
    const admin = createAdminClient();

    const { data: otpRow, error: fetchError } = await admin
      .from("otp_codes")
      .select("*")
      .eq("email", email)
      .eq("purpose", purpose)
      .is("used_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchError || !otpRow) {
      return NextResponse.json(
        { error: "No active OTP found. Please request a new code." },
        { status: 400 }
      );
    }

    if (otpRow.attempts >= 5) {
      return NextResponse.json(
        { error: "Too many failed attempts. Please request a new code." },
        { status: 429 }
      );
    }

    if (new Date(otpRow.expires_at).getTime() < Date.now()) {
      return NextResponse.json(
        { error: "OTP has expired. Please request a new code." },
        { status: 400 }
      );
    }

    const expectedHash = hashCode(email, token);
    const matches = crypto.timingSafeEqual(
      Buffer.from(otpRow.code_hash, "hex"),
      Buffer.from(expectedHash, "hex")
    );

    if (!matches) {
      await admin
        .from("otp_codes")
        .update({ attempts: otpRow.attempts + 1 })
        .eq("id", otpRow.id);
      return NextResponse.json(
        { error: "Invalid OTP code. Please try again." },
        { status: 400 }
      );
    }

    // Mark OTP as used
    await admin
      .from("otp_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("id", otpRow.id);

    // Find user and confirm email on signup
    const { data: usersList } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    const existingUser = usersList?.users?.find(
      (u) => u.email?.toLowerCase() === email
    );

    if (!existingUser) {
      return NextResponse.json(
        { error: "Account not found for this email." },
        { status: 404 }
      );
    }

    if (purpose === "signup" && !existingUser.email_confirmed_at) {
      await admin.auth.admin.updateUserById(existingUser.id, {
        email_confirm: true,
      });
    }

    // Generate a one-time Supabase session token hash so the browser signs in securely
    const { data: linkData, error: linkError } =
      await admin.auth.admin.generateLink({
        type: "magiclink",
        email,
      });

    if (linkError || !linkData?.properties?.hashed_token) {
      throw linkError ?? new Error("Could not create auth session token");
    }

    return NextResponse.json({
      success: true,
      token_hash: linkData.properties.hashed_token,
      user_id: existingUser.id,
    });
  } catch (err) {
    console.error("[otp/verify]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification failed" },
      { status: 500 }
    );
  }
}
