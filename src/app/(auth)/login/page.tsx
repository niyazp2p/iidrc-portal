"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, KeyRound, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { GuestGuard } from "@/components/auth/GuestGuard";
import { AuthShell } from "@/components/layout/AuthShell";
import { AlertBanner, Button, Input, type ButtonStatus } from "@/components/ui";
import { authApi, establishSessionFromTokens } from "@/lib/api/auth";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { loginSchema } from "@/lib/validators";
import { useAuthStore } from "@/stores/authStore";

type LoginFormValues = z.infer<typeof loginSchema>;

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [buttonStatus, setButtonStatus] = useState<ButtonStatus>("idle");
  const [formError, setFormError] = useState<ApiError | null>(null);
  const [cooldown, setCooldown] = useState<number>(0);

  const reasonParam = searchParams.get("reason");
  const registeredParam = searchParams.get("registered");
  const resetParam = searchParams.get("reset");
  const emailParam = searchParams.get("email") ?? "";

  const [bannerDismissed, setBannerDismissed] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: emailParam,
      password: "",
    },
  });

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const contextNotice = (() => {
    if (bannerDismissed || formError) return null;
    if (reasonParam === "revoked") {
      return {
        variant: "warning" as const,
        title: "Signed out for security",
        message: "Your session was ended after a security or role update. Please sign in again.",
      };
    }
    if (reasonParam === "expired") {
      return {
        variant: "info" as const,
        title: "Session expired",
        message: "Please sign in again to continue where you left off.",
      };
    }
    if (registeredParam === "1") {
      return {
        variant: "success" as const,
        title: "Account created",
        message: "You're ready to sign in and open your workspace.",
      };
    }
    if (resetParam === "1") {
      return {
        variant: "success" as const,
        title: "Password updated",
        message: "Sign in using your new password.",
      };
    }
    return null;
  })();

  async function onSubmit(values: LoginFormValues) {
    if (cooldown > 0) return;
    setFormError(null);
    setButtonStatus("loading");

    try {
      const tokens = await authApi.login({
        email: values.email.trim(),
        password: values.password,
      });
      const profile = await establishSessionFromTokens(tokens);
      setButtonStatus("success");

      const target = profile.must_change_password
        ? "/change-password?required=1"
        : useAuthStore.getState().getDefaultRoute();

      toast.success(
        profile.must_change_password
          ? "Please set a new password to continue."
          : `Welcome back, ${profile.full_name.split(" ")[0]}.`
      );

      redirectTimerRef.current = setTimeout(() => {
        router.replace(target);
      }, 360);
    } catch (err) {
      const apiErr = parseApiError(err);
      setButtonStatus("idle");
      setFormError(apiErr);

      if (apiErr.isRateLimited && apiErr.retryAfterSeconds) {
        setCooldown(apiErr.retryAfterSeconds);
      }

      const fields = apiErr.fieldErrors;
      if (fields.email) {
        setError("email", { type: "server", message: fields.email });
      }
      if (fields.password) {
        setError("password", { type: "server", message: fields.password });
      }
    }
  }

  return (
    <GuestGuard>
      <AuthShell
        title="Sign in"
        subtitle="Enter your email or staff ID to open your workspace."
        footer={
          <div className="space-y-2.5">
            <p>
              New to IIDRC?{" "}
              <Link
                href="/register"
                className="font-medium text-ink underline decoration-gold/80 underline-offset-4 transition-colors hover:decoration-gold"
              >
                Create an account
              </Link>
            </p>
            <p>
              <Link
                href="/borrower-login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
              >
                <KeyRound className="h-3.5 w-3.5 text-gold" />
                <span>Received a notice? Sign in with your Loan ID</span>
              </Link>
            </p>
          </div>
        }
      >
        <div className="space-y-4">
          {contextNotice && (
            <AlertBanner
              variant={contextNotice.variant}
              title={contextNotice.title}
              message={contextNotice.message}
              onDismiss={() => setBannerDismissed(true)}
            />
          )}

          {formError && (
            <AlertBanner
              variant={formError.isAccountLocked ? "locked" : formError.isRateLimited ? "warning" : "error"}
              title={
                formError.isAccountLocked
                  ? "Account temporarily locked"
                  : formError.isRateLimited
                    ? "Too many attempts"
                    : "Could not sign in"
              }
              message={formError.message}
              requestId={formError.status >= 500 ? formError.requestId : null}
              retryAfterSeconds={cooldown > 0 ? cooldown : null}
              onCountdownComplete={() => {
                setCooldown(0);
                setFormError(null);
              }}
              action={
                formError.isAccountLocked ? (
                  <Link
                    href="/forgot-password"
                    className="font-medium text-ink underline decoration-gold underline-offset-4"
                  >
                    Need help signing in?
                  </Link>
                ) : undefined
              }
            />
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <Input
              label="Email or staff ID"
              placeholder="name@company.com or IIDRC-CM-001"
              autoComplete="username"
              leftIcon={<Mail className="h-4 w-4" />}
              error={errors.email?.message}
              disabled={buttonStatus === "loading" || buttonStatus === "success"}
              {...register("email")}
            />

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="login-password"
                  className="text-xs font-medium text-ink"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-ink-muted transition-colors hover:text-gold-hover"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="login-password"
                type="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                leftIcon={<Lock className="h-4 w-4" />}
                error={errors.password?.message}
                disabled={buttonStatus === "loading" || buttonStatus === "success"}
                {...register("password")}
              />
            </div>

            <div className="pt-1">
              <Button
                type="submit"
                size="lg"
                fullWidth
                status={buttonStatus}
                loadingText="Signing in..."
                successText="Signed in"
                disabled={cooldown > 0}
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Button>
            </div>
          </form>
        </div>
      </AuthShell>
    </GuestGuard>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AuthShell
          title="Sign in"
          subtitle="Enter your email or staff ID to open your workspace."
        >
          <div className="space-y-4">
            <div className="h-11 rounded-xl bg-[#efece6]" />
            <div className="h-11 rounded-xl bg-[#efece6]" />
            <div className="h-12 rounded-full bg-[#efece6]" />
          </div>
        </AuthShell>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}