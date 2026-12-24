"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Lock, LogOut } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AuthShell } from "@/components/layout/AuthShell";
import {
  AlertBanner,
  Button,
  Input,
  PasswordStrength,
  type ButtonStatus,
} from "@/components/ui";
import { authApi, establishSessionFromTokens } from "@/lib/api/auth";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { changePasswordSchema } from "@/lib/validators";
import { useAuthStore } from "@/stores/authStore";

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

function ChangePasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const getDefaultRoute = useAuthStore((s) => s.getDefaultRoute);

  const isRequired = Boolean(
    user?.must_change_password || searchParams.get("required") === "1"
  );

  const [buttonStatus, setButtonStatus] = useState<ButtonStatus>("idle");
  const [formError, setFormError] = useState<ApiError | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    mode: "onTouched",
    defaultValues: {
      current_password: "",
      new_password: "",
      confirm_password: "",
    },
  });

  const newPasswordValue = watch("new_password") ?? "";
  const confirmValue = watch("confirm_password") ?? "";
  const passwordsMatch =
    confirmValue.length > 0 && confirmValue === newPasswordValue;

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authApi.logout(refreshToken);
    } finally {
      router.replace("/login");
    }
  }

  async function onSubmit(values: ChangePasswordValues) {
    setFormError(null);
    setButtonStatus("loading");

    try {
      const tokens = await authApi.changePassword({
        current_password: values.current_password,
        new_password: values.new_password,
      });
      await establishSessionFromTokens(tokens);

      setButtonStatus("success");
      toast.success("Password updated.");

      redirectTimerRef.current = setTimeout(() => {
        router.replace(getDefaultRoute());
      }, 380);
    } catch (err) {
      const apiErr = parseApiError(err);
      setButtonStatus("idle");
      setFormError(apiErr);

      if (apiErr.code === "INVALID_CURRENT_PASSWORD") {
        setError("current_password", {
          type: "server",
          message: "Current password is incorrect.",
        });
      }
      if (apiErr.code === "PASSWORD_UNCHANGED") {
        setError("new_password", {
          type: "server",
          message: "Choose a password different from your current one.",
        });
      }
      const fields = apiErr.fieldErrors;
      if (fields.current_password) {
        setError("current_password", {
          type: "server",
          message: fields.current_password,
        });
      }
      if (fields.new_password) {
        setError("new_password", {
          type: "server",
          message: fields.new_password,
        });
      }
    }
  }

  return (
    <AuthShell
      size="lg"
      title="Update your password"
      subtitle={
        isRequired
          ? "You’re signed in with a temporary password. Set a personal password to open your workspace."
          : "Change your password anytime. Your other signed-in devices will be signed out."
      }
      backHref={isRequired ? null : getDefaultRoute()}
      backLabel="Back to workspace"
      headerAction={
        isRequired ? (
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-60 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{signingOut ? "Signing out..." : "Sign out"}</span>
          </button>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {isRequired && !formError && (
          <AlertBanner
            variant="info"
            title="Required step"
            message="Choose a strong new password below to finish setting up your account."
          />
        )}

        {formError && (
          <AlertBanner
            variant="error"
            title="Could not update password"
            message={formError.message}
            requestId={formError.status >= 500 ? formError.requestId : null}
          />
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Input
            label={isRequired ? "Temporary password" : "Current password"}
            type="password"
            required
            autoComplete="current-password"
            placeholder="Enter your current password"
            leftIcon={<Lock className="h-4 w-4" />}
            error={errors.current_password?.message}
            disabled={buttonStatus !== "idle"}
            {...register("current_password")}
          />

          <div className="space-y-2.5">
            <Input
              label="New password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Create a strong password"
              leftIcon={<Lock className="h-4 w-4" />}
              error={errors.new_password?.message}
              disabled={buttonStatus !== "idle"}
              {...register("new_password")}
            />
            <PasswordStrength value={newPasswordValue} />
          </div>

          <Input
            label="Confirm new password"
            type="password"
            required
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            leftIcon={<Lock className="h-4 w-4" />}
            error={errors.confirm_password?.message}
            hint={passwordsMatch ? "Passwords match." : undefined}
            disabled={buttonStatus !== "idle"}
            {...register("confirm_password")}
          />

          <div className="pt-1">
            <Button
              type="submit"
              size="lg"
              fullWidth
              status={buttonStatus}
              loadingText="Saving..."
              successText="Password updated"
            >
              <span>
                {isRequired ? "Save & open workspace" : "Update password"}
              </span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Button>
          </div>
        </form>
      </div>
    </AuthShell>
  );
}

export default function ChangePasswordPage() {
  return (
    <AuthGuard allowMustChangePassword>
      <Suspense
        fallback={
          <AuthShell
            size="lg"
            title="Update your password"
            subtitle="Set a personal password to secure your account."
          >
            <div className="space-y-4">
              <div className="h-11 rounded-xl bg-[#efece6]" />
              <div className="h-28 rounded-2xl bg-[#efece6]" />
              <div className="h-12 rounded-full bg-[#efece6]" />
            </div>
          </AuthShell>
        }
      >
        <ChangePasswordContent />
      </Suspense>
    </AuthGuard>
  );
}