"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { AccountMenu } from "./AccountMenu";

export interface PortalNavLink {
  href: string;
  label: string;
  exact?: boolean;
}

export interface PortalShellProps {
  homeHref: string;
  portalLabel: string;
  navItems?: PortalNavLink[];
  children: ReactNode;
}

export function PortalShell({
  homeHref,
  portalLabel,
  navItems,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);

  const canUseBulkRequests = hasAnyPermission(
    "imports:request:read:own",
    "imports:request:create",
    "client:org:read"
  );

  const resolvedNav: PortalNavLink[] =
    navItems ??
    (homeHref === "/portal"
      ? [
          { href: "/portal", label: "Overview", exact: true },
          ...(canUseBulkRequests
            ? [{ href: "/portal/bulk-requests", label: "Bulk Requests" }]
            : []),
        ]
      : [{ href: homeHref, label: "Overview", exact: true }]);

  const showNav = resolvedNav.length > 1;
  const orgBadge = user?.client_org_name || user?.client_org_code;

  function isLinkActive(item: PortalNavLink) {
    return item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  return (
    <div className="flex min-h-[100svh] flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 shadow-[0_1px_2px_rgba(17,24,39,0.03)] backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-6">
            <Link
              href={homeHref}
              className="inline-flex min-w-0 shrink-0 items-center gap-2.5 transition-opacity hover:opacity-85"
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-gold" />
              <span className="text-[16px] font-semibold tracking-[-0.02em] text-ink">
                IIDRC
              </span>
              <span className="h-4 w-px bg-border" aria-hidden="true" />
              <span className="truncate text-xs font-semibold text-ink-muted">
                {portalLabel}
              </span>
            </Link>

            {showNav && (
              <nav
                aria-label="Portal navigation"
                className="hidden h-16 items-center gap-1 sm:flex"
              >
                {resolvedNav.map((item) => {
                  const active = isLinkActive(item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex h-full items-center px-3 text-[13px] font-medium transition-colors",
                        active ? "text-ink" : "text-ink-muted hover:text-ink"
                      )}
                    >
                      <span>{item.label}</span>
                      {active && (
                        <motion.span
                          layoutId="portal-nav-underline"
                          transition={{ duration: 0.22, ease: EASE_SLEEK }}
                          className="absolute inset-x-1.5 bottom-0 h-[2.5px] rounded-full bg-gold"
                        />
                      )}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {orgBadge && (
              <span className="hidden max-w-[200px] truncate rounded-full border border-gold/30 bg-gold-soft px-3 py-1 text-[11px] font-semibold text-gold-hover md:inline-flex">
                {orgBadge}
              </span>
            )}
            <AccountMenu />
          </div>
        </div>

        {/* Mobile Secondary Tab Strip */}
        {showNav && (
          <nav
            aria-label="Portal navigation"
            className="flex items-center gap-1 overflow-x-auto border-t border-border/80 bg-canvas/70 px-4 sm:hidden"
          >
            {resolvedNav.map((item) => {
              const active = isLinkActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative shrink-0 px-3 py-2.5 text-xs font-semibold transition-colors",
                    active ? "text-ink" : "text-ink-muted"
                  )}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-gold" />
                  )}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
        {children}
      </main>

      <footer className="border-t border-border bg-surface/60 px-4 py-4 text-center text-xs text-ink-muted sm:px-6">
        © 2026 IIDRC · Private &amp; encrypted proceedings
      </footer>
    </div>
  );
}