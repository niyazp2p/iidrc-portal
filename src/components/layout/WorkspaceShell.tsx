"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { EASE_SLEEK } from "@/lib/motion";
import {
  getNavGroupsForUser,
  getPageTitleForPath,
  type NavItem,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useUIStore } from "@/stores/uiStore";
import { AccountMenu } from "./AccountMenu";
import { CommandPalette } from "./CommandPalette";
import { JobsPopover } from "./JobsPopOver";

interface CollapsedTooltipState {
  label: string;
  ready: boolean;
  top: number;
}

function SidebarNavContent({
  collapsed,
  isMobile = false,
  onNavigate,
  onHoverItem,
}: {
  collapsed: boolean;
  isMobile?: boolean;
  onNavigate?: () => void;
  onHoverItem?: (tip: CollapsedTooltipState | null) => void;
}) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);

  if (!user) return null;

  const groups = getNavGroupsForUser(user, hasAnyPermission);

  function handlePointerEnter(
    e: React.MouseEvent<HTMLElement>,
    item: NavItem
  ) {
    if (!collapsed || !onHoverItem) return;
    const rect = e.currentTarget.getBoundingClientRect();
    onHoverItem({
      label: item.label,
      ready: item.ready,
      top: rect.top + rect.height / 2,
    });
  }

  function renderItem(item: NavItem) {
    const Icon = item.icon;
    const isActive =
      pathname === item.href || pathname.startsWith(`${item.href}/`);

    const content = (
      <>
        {isActive && (
          <motion.span
            layoutId={isMobile ? "mobile-sidebar-active" : "sidebar-active-bg"}
            transition={{ duration: 0.24, ease: EASE_SLEEK }}
            className="absolute inset-0 rounded-lg bg-white/[0.08]"
          />
        )}
        {isActive && (
          <motion.span
            layoutId={isMobile ? "mobile-sidebar-bar" : "sidebar-active-bar"}
            transition={{ duration: 0.26, ease: EASE_SLEEK }}
            className={cn(
              "absolute top-2 bottom-2 w-[2.5px] rounded-full bg-gold",
              collapsed ? "left-0.5" : "left-0"
            )}
          />
        )}

        <Icon
          strokeWidth={1.5}
          className={cn(
            "relative z-10 h-[17px] w-[17px] shrink-0 transition-colors duration-200",
            isActive
              ? "text-gold"
              : item.ready
                ? "text-white/55 group-hover:text-white/95"
                : "text-white/40 group-hover:text-white/75"
          )}
        />

        {!collapsed && (
          <span className="relative z-10 flex min-w-0 flex-1 items-center justify-between gap-2">
            <span className="truncate transition-transform duration-200 ease-out group-hover:translate-x-[2px]">
              {item.label}
            </span>
            {!item.ready && (
              <span className="rounded-md border border-white/[0.1] bg-white/[0.03] px-1.5 py-[1px] text-[9px] font-medium tracking-[0.04em] text-white/40 transition-colors group-hover:border-white/15 group-hover:text-white/55">
                Soon
              </span>
            )}
          </span>
        )}
      </>
    );

    const sharedClass = cn(
      "group relative flex h-9.5 w-full items-center rounded-lg text-[13px] font-medium tracking-[-0.005em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50",
      collapsed ? "justify-center px-0" : "gap-3 px-3",
      isActive
        ? "text-[#F5F4F0]"
        : item.ready
          ? "text-white/65 hover:bg-white/[0.05] hover:text-[#F5F4F0]"
          : "text-white/50 hover:bg-white/[0.04] hover:text-white/80"
    );

    if (item.ready) {
      return (
        <Link
          key={item.id}
          href={item.href}
          onClick={onNavigate}
          onMouseEnter={(e) => handlePointerEnter(e, item)}
          onMouseLeave={() => onHoverItem?.(null)}
          aria-current={isActive ? "page" : undefined}
          aria-label={collapsed ? item.label : undefined}
          className={sharedClass}
        >
          {content}
        </Link>
      );
    }

    return (
      <button
        key={item.id}
        type="button"
        onMouseEnter={(e) => handlePointerEnter(e, item)}
        onMouseLeave={() => onHoverItem?.(null)}
        aria-label={collapsed ? `${item.label} (coming soon)` : undefined}
        onClick={() => {
          toast.info(`${item.label} opens in the next build phase.`);
          onNavigate?.();
        }}
        className={cn(sharedClass, "text-left cursor-pointer")}
      >
        {content}
      </button>
    );
  }

  return (
    <nav aria-label="Workspace navigation" className="space-y-5">
      {groups.map((group) => (
        <div key={group.title}>
          {!collapsed ? (
            <p className="mb-1.5 px-3 text-[10px] font-medium uppercase tracking-[0.14em] text-white/35">
              {group.title}
            </p>
          ) : (
            <div className="mx-auto mb-2.5 h-px w-5 bg-white/[0.08]" />
          )}
          <div className="space-y-0.5">{group.items.map(renderItem)}</div>
        </div>
      ))}
    </nav>
  );
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed);
  const mobileMenuOpen = useUIStore((s) => s.mobileMenuOpen);
  const hydrateUI = useUIStore((s) => s.hydrateUI);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen);
  const setCommandOpen = useUIStore((s) => s.setCommandOpen);

  const [hoveredTip, setHoveredTip] = useState<CollapsedTooltipState | null>(
    null
  );
  const [toggleTip, setToggleTip] = useState<number | null>(null);
  const [shortcutLabel, setShortcutLabel] = useState("Ctrl K");

  useEffect(() => {
    hydrateUI();
    if (
      typeof navigator !== "undefined" &&
      /Mac|iPod|iPhone|iPad/i.test(navigator.platform)
    ) {
      setShortcutLabel("⌘K");
    }
  }, [hydrateUI]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setHoveredTip(null);
    setToggleTip(null);
  }, [pathname, sidebarCollapsed, setMobileMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileMenuOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen, setMobileMenuOpen]);

  const pageTitle = getPageTitleForPath(pathname);

  return (
    <div className="flex min-h-[100svh] bg-canvas text-ink">
      {/* Desktop Carbon Black Collapsible Sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-[100svh] shrink-0 flex-col border-r border-white/[0.08] bg-[#111214] text-[#F5F4F0] transition-[width] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex",
          sidebarCollapsed ? "w-[72px]" : "w-[256px]"
        )}
      >
        {/* Top Seam-Aligned Header (Toggle stays pinned at top in both states) */}
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-white/[0.08]",
            sidebarCollapsed ? "justify-center px-2" : "justify-between pl-5 pr-3.5"
          )}
        >
          {!sidebarCollapsed && (
            <Link
              href="/dashboard"
              className="inline-flex min-w-0 items-center gap-2.5 overflow-hidden transition-opacity hover:opacity-85"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-gold"
                aria-hidden="true"
              />
              <span className="truncate text-[15px] font-semibold tracking-[-0.02em] text-[#F5F4F0]">
                IIDRC
              </span>
            </Link>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={toggleSidebar}
            onMouseEnter={(e) => {
              if (!sidebarCollapsed) return;
              const rect = e.currentTarget.getBoundingClientRect();
              setToggleTip(rect.top + rect.height / 2);
            }}
            onMouseLeave={() => setToggleTip(null)}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!sidebarCollapsed}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-white/60 transition-colors duration-150 hover:border-white/[0.08] hover:bg-white/[0.07] hover:text-[#F5F4F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 cursor-pointer"
          >
            <AnimatePresence mode="wait" initial={false}>
              {sidebarCollapsed ? (
                <motion.span
                  key="open-icon"
                  initial={{ opacity: 0, rotate: -10, scale: 0.9 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 10, scale: 0.9 }}
                  transition={{ duration: 0.16, ease: EASE_SLEEK }}
                >
                  <PanelLeftOpen strokeWidth={1.5} className="h-[17px] w-[17px]" />
                </motion.span>
              ) : (
                <motion.span
                  key="close-icon"
                  initial={{ opacity: 0, rotate: 10, scale: 0.9 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: -10, scale: 0.9 }}
                  transition={{ duration: 0.16, ease: EASE_SLEEK }}
                >
                  <PanelLeftClose strokeWidth={1.5} className="h-[17px] w-[17px]" />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </div>

        <div
          data-lenis-prevent
          onScroll={() => setHoveredTip(null)}
          className="flex-1 overflow-y-auto px-3 py-5"
        >
          <SidebarNavContent
            collapsed={sidebarCollapsed}
            onHoverItem={setHoveredTip}
          />
        </div>
      </aside>

      {/* Non-clipping Fixed Tooltip for Collapsed Carbon Sidebar */}
      <AnimatePresence>
        {sidebarCollapsed && (hoveredTip || toggleTip !== null) && (
          <motion.div
            key={hoveredTip ? hoveredTip.label : "toggle-sidebar"}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -4 }}
            transition={{ duration: 0.14, ease: EASE_SLEEK }}
            style={{
              top: hoveredTip ? hoveredTip.top : toggleTip!,
              left: 82,
            }}
            className="pointer-events-none fixed z-[60] hidden -translate-y-1/2 items-center gap-2 rounded-lg border border-white/[0.1] bg-[#16181C] px-2.5 py-1.5 text-xs font-medium text-[#F5F4F0] shadow-xl lg:flex"
          >
            <span className="whitespace-nowrap">
              {hoveredTip ? hoveredTip.label : "Open sidebar"}
            </span>
            {hoveredTip && !hoveredTip.ready && (
              <span className="text-[10px] font-normal text-white/45">
                Soon
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Carbon Black Slide-Over Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
              aria-hidden="true"
            />

            <motion.aside
              data-lenis-prevent
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.26, ease: EASE_SLEEK }}
              className="fixed inset-y-0 left-0 z-10 flex w-[272px] max-w-[85vw] flex-col border-r border-white/[0.08] bg-[#111214] text-[#F5F4F0] shadow-2xl"
            >
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] pl-5 pr-3.5">
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center gap-2.5"
                >
                  <span className="h-2 w-2 rounded-full bg-gold" />
                  <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#F5F4F0]">
                    IIDRC
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/[0.07] hover:text-[#F5F4F0] cursor-pointer"
                >
                  <X strokeWidth={1.5} className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-5">
                <SidebarNavContent
                  collapsed={false}
                  isMobile
                  onNavigate={() => setMobileMenuOpen(false)}
                />
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface/92 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink transition-colors hover:border-ink/25 lg:hidden cursor-pointer"
            >
              <Menu strokeWidth={1.5} className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-[13px]">
              <span className="hidden text-ink-muted sm:inline">Workspace</span>
              <span className="hidden text-ink-muted/35 sm:inline">/</span>
              <h1 className="truncate font-medium tracking-[-0.015em] text-ink">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="group inline-flex h-9 items-center gap-2 rounded-full border border-border bg-canvas px-3 text-xs text-ink-muted transition-colors duration-150 hover:border-gold/55 hover:bg-surface hover:text-ink cursor-pointer"
            >
              <Search
                strokeWidth={1.5}
                className="h-3.5 w-3.5 transition-colors group-hover:text-gold-hover"
              />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded border border-border bg-surface px-1.5 py-[1px] font-mono text-[10px] text-ink-muted transition-colors group-hover:border-gold/35 group-hover:text-ink md:inline">
                {shortcutLabel}
              </kbd>
            </button>

            <JobsPopover />
            <AccountMenu />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EASE_SLEEK }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      <CommandPalette />
    </div>
  );
}