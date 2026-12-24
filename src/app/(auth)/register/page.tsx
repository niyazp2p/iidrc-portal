"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "motion/react";
import { ArrowRight, Check, Lock, Mail, Phone, User } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { GuestGuard } from "@/components/auth/GuestGuard";
import { AuthShell } from "@/components/layout/AuthShell";
import {
  AlertBanner,
  Button,
  Input,
  PasswordStrength,
  type ButtonStatus,
} from "@/components/ui";
import { authApi } from "@/lib/api/auth";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { EASE_SLEEK } from "@/lib/motion";
import { registerSchema } from "@/lib/validators";

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [buttonStatus, setButtonStatus] = useState<ButtonStatus>("idle");
  const [formError, setFormError] = useState<ApiError | null>(null);
  const [cooldown, setCooldown] = useState<number>(0);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    defaultValues: {
      full_name: "",
      email: "",
      phone: "",
      password: "",
      confirm_password: "",
    },
  });

  const passwordValue = watch("password") ?? "";
  const confirmValue = watch("confirm_password") ?? "";
  const passwordsMatch =
    confirmValue.length > 0 &&
    confirmValue === passwordValue &&
    !errors.confirm_password;

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  async function onSubmit(values: RegisterFormValues) {
    if (cooldown > 0) return;
    setFormError(null);
    setButtonStatus("loading");

    try {
      await authApi.register({
        full_name: values.full_name.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone?.trim() || null,
        password: values.password,
      });

      setButtonStatus("success");
      toast.success("Account created. You can sign in now.");

      const nextEmail = encodeURIComponent(values.email.trim().toLowerCase());
      redirectTimerRef.current = setTimeout(() => {
        router.replace(`/login?registered=1&email=${nextEmail}`);
      }, 420);
    } catch (err) {
      const apiErr = parseApiError(err);
      setButtonStatus("idle");
      setFormError(apiErr);

      if (apiErr.isRateLimited && apiErr.retryAfterSeconds) {
        setCooldown(apiErr.retryAfterSeconds);
      }

      if (apiErr.code === "EMAIL_EXISTS") {
        setError("email", {
          type: "server",
          message: "An account with this email already exists.",
        });
      }

      const fields = apiErr.fieldErrors;
      (["full_name", "email", "phone", "password"] as const).forEach((key) => {
        if (fields[key]) {
          setError(key, { type: "server", message: fields[key] });
        }
      });
    }
  }

  return (
    <GuestGuard>
      <AuthShell
        size="xl"
        title="Create an account"
        subtitle="Set up your claimant account to file and track cases online."
        footer={
          <p>
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-ink underline decoration-gold/80 underline-offset-4 transition-colors hover:decoration-gold"
            >
              Sign in
            </Link>
          </p>
        }
      >
        <div className="space-y-4">
          {formError && (
            <AlertBanner
              variant={formError.isRateLimited ? "warning" : "error"}
              title={
                formError.isRateLimited
                  ? "Too many attempts"
                  : "Could not create account"
              }
              message={formError.message}
              requestId={formError.status >= 500 ? formError.requestId : null}
              retryAfterSeconds={cooldown > 0 ? cooldown : null}
              onCountdownComplete={() => {
                setCooldown(0);
                setFormError(null);
              }}
              action={
                formError.code === "EMAIL_EXISTS" ? (
                  <Link
                    href="/login"
                    className="font-medium text-ink underline decoration-gold underline-offset-4"
                  >
                    Sign in instead
                  </Link>
                ) : undefined
              }
            />
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-3.5"
          >
            {/* Row 1: Name + Optional Mobile */}
            <div className="grid grid-cols-1 items-start gap-3.5 sm:grid-cols-2">
              <Input
                label="Full name"
                required
                autoComplete="name"
                placeholder="Ananya Sharma"
                leftIcon={<User className="h-4 w-4" />}
                error={errors.full_name?.message}
                disabled={buttonStatus !== "idle"}
                {...register("full_name")}
              />

              <Input
                label="Mobile (optional)"
                type="tel"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                leftIcon={<Phone className="h-4 w-4" />}
                error={errors.phone?.message}
                disabled={buttonStatus !== "idle"}
                {...register("phone")}
              />
            </div>

            {/* Row 2: Full-width Work Email */}
            <Input
              label="Work email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@company.in"
              leftIcon={<Mail className="h-4 w-4" />}
              error={errors.email?.message}
              disabled={buttonStatus !== "idle"}
              {...register("email")}
            />

            {/* Row 3: Password + Confirm Password (side-by-side aligned) */}
            <div className="grid grid-cols-1 items-start gap-3.5 sm:grid-cols-2">
              <Input
                label="Password"
                type="password"
                required
                autoComplete="new-password"
                placeholder="Create a strong password"
                leftIcon={<Lock className="h-4 w-4" />}
                error={errors.password?.message}
                disabled={buttonStatus !== "idle"}
                {...register("password")}
              />

              <Input
                label="Confirm password"
                type="password"
                required
                autoComplete="new-password"
                placeholder="Re-enter password"
                leftIcon={<Lock className="h-4 w-4" />}
                error={errors.confirm_password?.message}
                disabled={buttonStatus !== "idle"}
                rightSlot={
                  passwordsMatch ? (
                    <motion.span
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.18, ease: EASE_SLEEK }}
                      aria-label="Passwords match"
                      title="Passwords match"
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"
                    >
                      <Check className="h-3 w-3" />
                    </motion.span>
                  ) : null
                }
                {...register("confirm_password")}
              />
            </div>

            {/* Row 4: Compact Password Strength Guide */}
            <PasswordStrength value={passwordValue} compact />

            {/* Row 5: Submit */}
            <div className="pt-1">
              <Button
                type="submit"
                size="lg"
                fullWidth
                status={buttonStatus}
                loadingText="Creating account..."
                successText="Account created"
                disabled={cooldown > 0}
              >
                <span>Create account</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Button>
            </div>
          </form>
        </div>
      </AuthShell>
    </GuestGuard>
  );
}