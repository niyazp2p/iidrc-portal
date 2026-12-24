"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Calendar,
  FileCheck2,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { Badge, Button, Input } from "@/components/ui";
import { isValidUuid } from "@/lib/cases";
import { useAuthStore } from "@/stores/authStore";

export function PanelClient() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [caseIdInput, setCaseIdInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);

  if (!user) return null;

  const firstName = user.full_name.trim().split(/\s+/)[0] ?? user.full_name;

  function handleOpenCase(e: FormEvent) {
    e.preventDefault();
    const cleaned = caseIdInput.trim();
    if (!isValidUuid(cleaned)) {
      setInputError("Enter a valid case ID (UUID) from your invitation email.");
      return;
    }
    setInputError(null);
    router.push(`/panel/cases/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.025em] text-ink sm:text-[28px]">
            Welcome, {firstName}.
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Review invitations, sign impartiality declarations, and manage hearings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="gold" dot>
            Arbitrator
          </Badge>
          {user.staff_code && (
            <Badge variant="neutral">
              <span className="font-mono">{user.staff_code}</span>
            </Badge>
          )}
        </div>
      </section>

      {/* Direct Case Access Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <h2 className="text-sm font-semibold tracking-[-0.01em] text-ink">
            Open an assigned case
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Paste the case ID from your invitation email to respond and upload your
            Section 12(1) declaration.
          </p>
        </div>

        <form
          onSubmit={handleOpenCase}
          noValidate
          className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:p-6"
        >
          <div className="flex-1">
            <Input
              aria-label="Case ID"
              placeholder="e.g., 550e8400-e29b-41d4-a716-446655440000"
              value={caseIdInput}
              error={inputError}
              className="font-mono text-xs"
              onChange={(e) => {
                setCaseIdInput(e.target.value);
                if (inputError) setInputError(null);
              }}
            />
          </div>
          <Button type="submit" size="md" className="shrink-0 sm:h-11">
            <span>Open case</span>
            <ArrowRight strokeWidth={1.6} className="h-4 w-4" />
          </Button>
        </form>
      </section>

      {/* Neutrality First 3-Step Strip */}
      <section className="overflow-hidden rounded-2xl border border-gold/30 bg-gold-soft/70">
        <div className="flex items-start gap-3.5 border-b border-gold/20 px-5 py-4 sm:px-6">
          <Scale
            strokeWidth={1.5}
            className="mt-0.5 h-5 w-5 shrink-0 text-gold-hover"
          />
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Independence comes first
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
              Complete your Section 12(1) disclosure before accessing pleadings or
              evidence. A copy is shared with both parties automatically.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-gold/20 text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="flex items-start gap-3 px-5 py-4 sm:px-6">
            <span className="font-mono text-[11px] font-semibold text-gold-hover">
              01
            </span>
            <div>
              <p className="font-medium text-ink">Respond to invite</p>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                Accept or decline after reviewing conflict details.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 px-5 py-4 sm:px-6">
            <span className="font-mono text-[11px] font-semibold text-gold-hover">
              02
            </span>
            <div>
              <p className="font-medium text-ink">Upload declaration</p>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                Submit your signed PDF to unlock the Case Vault.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 px-5 py-4 sm:px-6">
            <span className="font-mono text-[11px] font-semibold text-gold-hover">
              03
            </span>
            <div>
              <p className="font-medium text-ink">Proceed online</p>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                Review filings, host hearings, and issue orders.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Portal Overview Strip */}
      <section className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-6 transition-colors hover:bg-canvas/55">
          <Briefcase
            strokeWidth={1.5}
            className="h-[18px] w-[18px] text-gold-hover"
          />
          <h2 className="mt-4 text-sm font-semibold text-ink">Assigned cases</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Your case list will populate automatically once the panel inbox sync
            is enabled. Use the lookup above to open an active case directly.
          </p>
        </div>

        <div className="p-6 transition-colors hover:bg-canvas/55">
          <FileCheck2
            strokeWidth={1.5}
            className="h-[18px] w-[18px] text-gold-hover"
          />
          <h2 className="mt-4 text-sm font-semibold text-ink">
            Neutrality records
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Signed Section 12(1) declarations are fingerprinted and locked with
            disclosure timestamps.
          </p>
        </div>

        <div className="p-6 transition-colors hover:bg-canvas/55">
          <Calendar
            strokeWidth={1.5}
            className="h-[18px] w-[18px] text-gold-hover"
          />
          <h2 className="mt-4 text-sm font-semibold text-ink">
            Upcoming hearings
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Scheduled online hearings and room host controls will appear here
            once hearings are enabled.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck strokeWidth={1.5} className="h-3.5 w-3.5 text-gold-hover" />
          Protected by IIDRC impartiality safeguards
        </span>

        <Link
          href="/change-password"
          className="group inline-flex items-center gap-1 font-medium text-ink transition-colors hover:text-gold-hover"
        >
          <span>Change password</span>
          <ArrowRight
            strokeWidth={1.6}
            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </Link>
      </div>
    </div>
  );
}