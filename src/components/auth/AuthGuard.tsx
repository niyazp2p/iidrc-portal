"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, WifiOff } from "lucide-react";
import { authApi } from "@/lib/api/auth";
import { ApiError, parseApiError } from "@/lib/api/errors";
import { Button, WorkspaceSkeleton } from "@/components/ui";
import { useAuthStore } from "@/stores/authStore";
import type { RoleCode } from "@/types/rbac";

export interface AuthGuardProps {
  children: ReactNode;
  allowedRoles?: RoleCode[];
  allowMustChangePassword?: boolean;
  fallback?: ReactNode;
}

export function AuthGuard({
  children,
  allowedRoles,
  allowMustChangePassword = false,
  fallback,
}: AuthGuardProps) {
  const router = useRouter();
  const {
    accessToken,
    user,
    isHydrated,
    hydrate,
    setUser,
    clearSession,
    getDefaultRoute,
  } = useAuthStore();

  const [retryCount, setRetryCount] = useState(0);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!isHydrated) {
      hydrate();
    }
  }, [isHydrated, hydrate]);

  useEffect(() => {
    if (!isHydrated) return;

    if (!accessToken) {
      router.replace("/login");
      return;
    }

    if (user) {
      setNetworkError(null);
      setChecking(false);
      return;
    }

    let cancelled = false;
    setChecking(true);
    setNetworkError(null);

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
        setChecking(false);
      })
      .catch((err) => {
        if (cancelled) return;
        const apiErr = parseApiError(err);

        if (apiErr.isTokenRevoked) {
          clearSession();
          router.replace("/login?reason=revoked");
          return;
        }

        if (
          apiErr.status === 401 ||
          apiErr.code === "USER_NOT_FOUND" ||
          apiErr.code === "ACCOUNT_INACTIVE"
        ) {
          clearSession();
          router.replace("/login?reason=expired");
          return;
        }

        // Preserve tokens on network/5xx blips and offer a calm retry
        setChecking(false);
        setNetworkError(
          apiErr instanceof ApiError
            ? apiErr.message
            : "We could not reach IIDRC right now. Please try again."
        );
      });

    return () => {
      cancelled = true;
    };
  }, [
    isHydrated,
    accessToken,
    user,
    retryCount,
    router,
    setUser,
    clearSession,
  ]);

  useEffect(() => {
    if (!isHydrated || !user) return;

    if (user.must_change_password && !allowMustChangePassword) {
      router.replace("/change-password?required=1");
      return;
    }

    if (
      allowedRoles &&
      allowedRoles.length > 0 &&
      !allowedRoles.some((role) => user.roles.includes(role))
    ) {
      router.replace(getDefaultRoute());
    }
  }, [
    isHydrated,
    user,
    allowedRoles,
    allowMustChangePassword,
    router,
    getDefaultRoute,
  ]);

  if (networkError) {
    return (
      <div className="flex min-h-[100svh] items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-sm rounded-[24px] border border-border bg-surface p-7 text-center shadow-soft">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-gold-soft text-gold-hover">
            <WifiOff className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-medium text-ink">
            Connection interrupted
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
            {networkError}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Button
              fullWidth
              onClick={() => setRetryCount((n) => n + 1)}
            >
              <RefreshCw className="h-4 w-4" />
              <span>Try again</span>
            </Button>
            <Button
              fullWidth
              variant="ghost"
              onClick={() => {
                clearSession();
                router.replace("/login");
              }}
            >
              Back to sign in
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!isHydrated || !accessToken || checking || !user) {
    return <>{fallback ?? <WorkspaceSkeleton />}</>;
  }

  if (user.must_change_password && !allowMustChangePassword) {
    return <>{fallback ?? <WorkspaceSkeleton />}</>;
  }

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    !allowedRoles.some((role) => user.roles.includes(role))
  ) {
    return <>{fallback ?? <WorkspaceSkeleton />}</>;
  }

  return <>{children}</>;
}