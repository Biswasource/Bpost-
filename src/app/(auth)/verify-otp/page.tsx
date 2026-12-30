"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, MailCheck, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

function VerifyOtpInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";
  const type = (searchParams.get("type") === "signup" ? "signup" : "login") as
    | "signup"
    | "login";

  const [email, setEmail] = useState(initialEmail);
  const [token, setToken] = useState("");
  const [cooldown, setCooldown] = useState(30);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(token)) {
      toast.error("Please enter the 6-digit verification code");
      return;
    }
    if (!isSupabaseConfigured()) {
      toast.error("Supabase is not configured yet.");
      return;
    }
    setIsVerifying(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token, purpose: type }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.token_hash) {
        throw new Error(result.error || "Invalid or expired OTP code");
      }

      const supabase = createClient();
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: result.token_hash,
        type: "magiclink",
      });
      if (error) throw error;

      toast.success("Verified! Signing you in...");
      if (type === "signup") {
        router.push("/onboarding");
      } else if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("profile_completed")
          .eq("id", data.user.id)
          .single();
        router.push(profile?.profile_completed ? "/home" : "/onboarding");
      } else {
        router.push("/home");
      }
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Invalid or expired OTP code"
      );
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || !email) return;
    setIsResending(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, purpose: type }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not resend OTP");
      setCooldown(60);
      toast.success("A new 6-digit code has been sent");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not resend OTP");
    } finally {
      setIsResending(false);
    }
  }

  return (
    <Card>
      <CardHeader className="text-center">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary">
          <MailCheck className="h-6 w-6" />
        </div>
        <CardTitle className="text-2xl">Verify your email</CardTitle>
        <CardDescription>
          Enter the 6-digit code sent to{" "}
          <span className="font-medium text-foreground">
            {email || "your email"}
          </span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleVerify} className="space-y-4">
          {!initialEmail && (
            <div className="space-y-1.5">
              <Label htmlFor="verify-email">Email</Label>
              <Input
                id="verify-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="otp-code">6-digit code</Label>
            <Input
              id="otp-code"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={token}
              onChange={(e) =>
                setToken(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className="text-center font-mono text-2xl tracking-[0.5em] h-12"
            />
          </div>

          <Button type="submit" className="w-full" disabled={isVerifying}>
            {isVerifying && <Loader2 className="h-4 w-4 animate-spin" />}
            Verify code
          </Button>

          <div className="flex items-center justify-center">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResend}
              disabled={cooldown > 0 || isResending}
            >
              {isResending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense>
      <VerifyOtpInner />
    </Suspense>
  );
}

