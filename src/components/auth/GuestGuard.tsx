"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { authApi } from "@/lib/api/auth";
import { EASE_SLEEK } from "@/lib/motion";
import { useAuthStore } from "@/stores/authStore";

export interface GuestGuardProps {
  children: ReactNode;
}

export function GuestGuard({ children }: GuestGuardProps) {
  const router = useRouter();
  const checkedOnMountRef = useRef(false);
  const [checking, setChecking] = useState(false);

  const { isHydrated, hydrate, setUser, clearSession, getDefaultRoute } =
    useAuthStore();

  useEffect(() => {
    if (!isHydrated) {
      hydrate();
    }
  }, [isHydrated, hydrate]);

  useEffect(() => {
    if (!isHydrated || checkedOnMountRef.current) return;
    checkedOnMountRef.current = true;

    const { accessToken, user } = useAuthStore.getState();
    if (!accessToken) return;

    if (user) {
      router.replace(
        user.must_change_password
          ? "/change-password?required=1"
          : getDefaultRoute()
      );
      return;
    }

    let cancelled = false;
    setChecking(true);

    authApi
      .getMe()
      .then((me) => {
        if (cancelled) return;
        setUser({
          id: me.id,
          email: me.email,
          full_name: me.full_name,
          staff_code: me.staff_code,
          scope: me.scope,
          status: me.status,
          roles: me.roles,
          permissions: me.permissions,
          delegated_permissions: me.delegated_permissions,
          effective_permissions: me.effective_permissions,
          must_change_password: me.must_change_password,
          claimant_org_id: me.claimant_org_id,
          loan_id: me.loan_id,
        });
        router.replace(
          me.must_change_password
            ? "/change-password?required=1"
            : useAuthStore.getState().getDefaultRoute()
        );
      })
      .catch(() => {
        if (cancelled) return;
        clearSession();
        setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isHydrated, router, setUser, clearSession, getDefaultRoute]);

  if (checking) {
    return (
      <div
        role="status"
        aria-label="Checking session"
        className="flex min-h-[100svh] items-center justify-center bg-canvas"
      >
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: EASE_SLEEK }}
          className="flex items-center gap-2.5 text-sm text-ink-muted"
        >
          <span className="h-2 w-2 rounded-full bg-gold" aria-hidden="true" />
          <span>Opening your workspace...</span>
        </motion.div>
      </div>
    );
  }

  return <>{children}</>;
}