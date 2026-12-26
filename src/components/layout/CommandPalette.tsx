"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, KeyRound, LogOut, Search } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api/auth";
import { EASE_SLEEK } from "@/lib/motion";
import { getNavGroupsForUser } from "@/lib/navigation";
import { useAuthStore } from "@/stores/authStore";
import { useUIStore } from "@/stores/uiStore";

const HIDE_UPCOMING = process.env.NEXT_PUBLIC_HIDE_UPCOMING === "true";

export function CommandPalette() {
  const router = useRouter();
  const commandOpen = useUIStore((s) => s.commandOpen);
  const setCommandOpen = useUIStore((s) => s.setCommandOpen);

  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(!useUIStore.getState().commandOpen);
      } else if (e.key === "Escape" && useUIStore.getState().commandOpen) {
        setCommandOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [setCommandOpen]);

  if (!user) return null;

  const allGroups = getNavGroupsForUser(user, hasAnyPermission);
  const liveGroups = allGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => i.ready) }))
    .filter((g) => g.items.length > 0);
  const upcomingItems = HIDE_UPCOMING
    ? []
    : allGroups.flatMap((g) => g.items.filter((i) => !i.ready));

  async function handleLogout() {
    setCommandOpen(false);
    try {
      await authApi.logout(refreshToken);
    } finally {
      toast.success("Signed out.");
      router.replace("/login");
    }
  }

  return (
    <AnimatePresence>
      {commandOpen && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12svh] sm:pt-[14svh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setCommandOpen(false)}
            className="fixed inset-0 bg-[#111214]/50 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.div
            data-lenis-prevent
            role="dialog"
            aria-modal="true"
            aria-label="Quick navigation"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.18, ease: EASE_SLEEK }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl ring-1 ring-ink/[0.06]"
          >
            <Command label="Quick search" className="flex flex-col">
              <div className="flex items-center gap-2.5 border-b border-border px-4">
                <Search
                  strokeWidth={1.65}
                  className="h-4 w-4 shrink-0 text-ink-muted"
                />
                <Command.Input
                  autoFocus
                  placeholder="Jump to a page or action…"
                  className="h-12 w-full bg-transparent text-sm text-ink placeholder:text-ink-muted/70 outline-none"
                />
                <kbd className="hidden rounded-md border border-border bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted sm:inline">
                  ESC
                </kbd>
              </div>

              <Command.List className="max-h-[340px] overflow-y-auto p-2">
                <Command.Empty className="py-8 text-center text-xs font-medium text-ink-muted">
                  No matching pages found.
                </Command.Empty>

                {liveGroups.map((group) => (
                  <Command.Group
                    key={group.title}
                    heading={group.title}
                    className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.14em] [&_[cmdk-group-heading]]:text-ink-muted"
                  >
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Command.Item
                          key={item.id}
                          value={`${item.label} ${item.description}`}
                          onSelect={() => {
                            setCommandOpen(false);
                            router.push(item.href);
                          }}
                          className="group flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-ink outline-none transition-colors data-[selected=true]:bg-gold-soft"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <Icon
                              strokeWidth={1.6}
                              className="h-4 w-4 shrink-0 text-ink-muted transition-colors group-data-[selected=true]:text-gold-hover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-ink">
                                {item.label}
                              </p>
                              <p className="truncate text-[11px] text-ink-muted">
                                {item.description}
                              </p>
                            </div>
                          </div>
                          <ArrowUpRight
                            strokeWidth={1.6}
                            className="h-3.5 w-3.5 shrink-0 text-ink-muted/60 group-data-[selected=true]:text-gold-hover"
                          />
                        </Command.Item>
                      );
                    })}
                  </Command.Group>
                ))}

                {upcomingItems.length > 0 && (
                  <>
                    <Command.Separator className="my-1.5 h-px bg-border" />
                    <Command.Group
                      heading="Upcoming"
                      className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.14em] [&_[cmdk-group-heading]]:text-ink-muted"
                    >
                      {upcomingItems.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Command.Item
                            key={item.id}
                            value={`${item.label} ${item.description}`}
                            onSelect={() => {
                              setCommandOpen(false);
                              toast.info(
                                `${item.label} opens in the next build phase.`
                              );
                            }}
                            className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-ink-muted outline-none data-[selected=true]:bg-canvas"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <Icon strokeWidth={1.5} className="h-4 w-4 shrink-0" />
                              <span className="truncate text-xs font-medium">
                                {item.label}
                              </span>
                            </div>
                            <span className="shrink-0 rounded-md border border-border bg-canvas px-1.5 py-0.5 text-[9px] font-semibold uppercase text-ink-muted">
                              Soon
                            </span>
                          </Command.Item>
                        );
                      })}
                    </Command.Group>
                  </>
                )}

                <Command.Separator className="my-1.5 h-px bg-border" />

                <Command.Group
                  heading="Account"
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.14em] [&_[cmdk-group-heading]]:text-ink-muted"
                >
                  <Command.Item
                    value="Change password security"
                    onSelect={() => {
                      setCommandOpen(false);
                      router.push("/change-password");
                    }}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium text-ink outline-none data-[selected=true]:bg-gold-soft"
                  >
                    <KeyRound strokeWidth={1.6} className="h-4 w-4 text-ink-muted" />
                    <span>Change password</span>
                  </Command.Item>

                  <Command.Item
                    value="Sign out logout"
                    onSelect={() => void handleLogout()}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium text-red-700 outline-none data-[selected=true]:bg-red-50"
                  >
                    <LogOut strokeWidth={1.6} className="h-4 w-4" />
                    <span>Sign out</span>
                  </Command.Item>
                </Command.Group>
              </Command.List>

              <div className="flex items-center justify-between border-t border-border bg-canvas/80 px-4 py-2 text-[10.5px] font-medium text-ink-muted">
                <span>↑↓ navigate</span>
                <span>↵ open</span>
                <span>esc close</span>
              </div>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}