"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, KeyRound, LogOut, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui";
import { authApi } from "@/lib/api/auth";
import { parseApiError } from "@/lib/api/errors";
import { EASE_SLEEK } from "@/lib/motion";
import {
  getInitials,
  ROLE_BADGE_VARIANTS,
  ROLE_LABELS,
} from "@/lib/navigation";
import { useAuthStore } from "@/stores/authStore";

export function AccountMenu() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const getPrimaryRole = useAuthStore((s) => s.getPrimaryRole);

  const [open, setOpen] = useState(false);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [busyAction, setBusyAction] = useState<"single" | "all" | null>(null);

  useEffect(() => {
    if (!open) return;

    function onMouseDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setConfirmLogoutAll(false);
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        setConfirmLogoutAll(false);
      }
    }

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const primaryRole = getPrimaryRole();
  const roleLabel = primaryRole ? ROLE_LABELS[primaryRole] : "Member";
  const roleVariant = primaryRole
    ? ROLE_BADGE_VARIANTS[primaryRole]
    : "neutral";
  const identifierLine = user.staff_code ?? user.loan_id ?? user.email ?? "";

  async function handleSignOut() {
    setBusyAction("single");
    try {
      await authApi.logout(refreshToken);
      toast.success("Signed out.");
    } catch {
      toast.success("Signed out.");
    } finally {
      setBusyAction(null);
      setOpen(false);
      router.replace("/login");
    }
  }

  async function handleSignOutAll() {
    if (!confirmLogoutAll) {
      setConfirmLogoutAll(true);
      return;
    }

    setBusyAction("all");
    try {
      await authApi.logoutAll();
      toast.success("Signed out of all devices.");
      setOpen(false);
      router.replace("/login");
    } catch (err) {
      toast.error(parseApiError(err).message);
      setBusyAction(null);
      setConfirmLogoutAll(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setConfirmLogoutAll(false);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-9 items-center gap-2 rounded-full border border-border bg-surface pl-1 pr-2.5 transition-colors duration-150 hover:border-gold/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 cursor-pointer"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#111214] text-[11px] font-semibold tracking-[0.02em] text-[#F5F4F0]">
          {getInitials(user.full_name)}
        </span>

        <span className="hidden min-w-0 text-left sm:block">
          <span className="block max-w-[132px] truncate text-xs font-medium leading-[1.15] text-ink">
            {user.full_name}
          </span>
          <span className="block max-w-[132px] truncate text-[10px] leading-[1.15] text-ink-muted">
            {roleLabel}
          </span>
        </span>

        <ChevronDown
          strokeWidth={1.5}
          className={`h-3.5 w-3.5 text-ink-muted transition-transform duration-200 ${
            open ? "rotate-180 text-ink" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: EASE_SLEEK }}
            className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-border bg-surface shadow-soft"
          >
            <div className="border-b border-border bg-canvas/70 px-4 py-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {user.full_name}
                  </p>
                  {identifierLine && (
                    <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted">
                      {identifierLine}
                    </p>
                  )}
                </div>
                <Badge variant={roleVariant} size="sm">
                  {roleLabel}
                </Badge>
              </div>
              {user.email && user.email !== identifierLine && (
                <p className="mt-1.5 truncate text-[11px] text-ink-muted">
                  {user.email}
                </p>
              )}
            </div>

            <div className="p-1.5">
              <Link
                href="/change-password"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-canvas"
              >
                <KeyRound strokeWidth={1.5} className="h-4 w-4 text-ink-muted" />
                <span>Change password</span>
              </Link>

              <button
                type="button"
                role="menuitem"
                disabled={busyAction !== null}
                onClick={() => void handleSignOut()}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-canvas disabled:opacity-60 cursor-pointer"
              >
                <LogOut strokeWidth={1.5} className="h-4 w-4 text-ink-muted" />
                <span>
                  {busyAction === "single" ? "Signing out..." : "Sign out"}
                </span>
              </button>

              <div className="my-1 h-px bg-border/80" />

              <button
                type="button"
                role="menuitem"
                disabled={busyAction !== null}
                onClick={() => void handleSignOutAll()}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors disabled:opacity-60 cursor-pointer ${
                  confirmLogoutAll
                    ? "bg-red-50 text-red-700 hover:bg-red-100/80"
                    : "text-ink-muted hover:bg-red-50/60 hover:text-red-700"
                }`}
              >
                <ShieldAlert
                  strokeWidth={1.5}
                  className="h-4 w-4 shrink-0"
                />
                <span>
                  {busyAction === "all"
                    ? "Signing out all devices..."
                    : confirmLogoutAll
                      ? "Click again to sign out everywhere"
                      : "Sign out of all devices"}
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}