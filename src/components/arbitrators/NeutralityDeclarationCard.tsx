"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui";
import { cn, formatIST } from "@/lib/utils";
import type { NeutralityDeclarationResponse } from "@/types/arbitrators";

export interface NeutralityDeclarationCardProps {
  declaration: NeutralityDeclarationResponse;
  /** Optional browser-computed SHA-256 from the just-uploaded file to confirm integrity inline. */
  clientSha256?: string | null;
  /** Show internal Cloudinary storage public_id (staff audit view only). */
  showStorageRef?: boolean;
}

function CopyTextButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    if (typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={label}
      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-2 text-[10.5px] font-medium text-ink-muted transition-colors hover:border-gold/55 hover:text-ink cursor-pointer"
    >
      {copied ? (
        <Check strokeWidth={1.8} className="h-3 w-3 text-emerald-600" />
      ) : (
        <Copy strokeWidth={1.5} className="h-3 w-3" />
      )}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

export function NeutralityDeclarationCard({
  declaration,
  clientSha256 = null,
  showStorageRef = false,
}: NeutralityDeclarationCardProps) {
  const [showTechDetails, setShowTechDetails] = useState(false);

  const hashMatches = Boolean(
    clientSha256 &&
      clientSha256.trim().toLowerCase() ===
        declaration.sha256_hash.trim().toLowerCase()
  );

  const shortHash =
    declaration.sha256_hash.length > 16
      ? `${declaration.sha256_hash.slice(0, 8)}…${declaration.sha256_hash.slice(-6)}`
      : declaration.sha256_hash;

  return (
    <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-surface shadow-soft">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-emerald-50/55 px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <ShieldCheck strokeWidth={1.75} className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold tracking-[-0.01em] text-ink">
              Section 12(1) Declaration signed
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              Independence and impartiality record is locked on file.
            </p>
          </div>
        </div>

        <Badge variant="success" size="sm" dot>
          Vault unlocked
        </Badge>
      </div>

      {/* Disclosure Timestamps */}
      <dl className="grid grid-cols-1 divide-y divide-border border-b border-border text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5 sm:px-6">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Signed on
          </dt>
          <dd className="mt-1 flex items-center gap-1.5 font-medium tabular-nums text-ink">
            <CheckCircle2 strokeWidth={1.7} className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>{formatIST(declaration.signed_at)}</span>
          </dd>
        </div>

        <div className="px-5 py-3.5 sm:px-6">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Shared with claimant
          </dt>
          <dd className="mt-1 flex items-center gap-1.5 font-medium tabular-nums text-ink">
            {declaration.disclosed_to_claimant_at ? (
              <>
                <CheckCircle2 strokeWidth={1.7} className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{formatIST(declaration.disclosed_to_claimant_at)}</span>
              </>
            ) : (
              <>
                <Clock strokeWidth={1.6} className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span className="text-ink-muted">Pending delivery</span>
              </>
            )}
          </dd>
        </div>

        <div className="px-5 py-3.5 sm:px-6">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Shared with borrower
          </dt>
          <dd className="mt-1 flex items-center gap-1.5 font-medium tabular-nums text-ink">
            {declaration.disclosed_to_respondent_at ? (
              <>
                <CheckCircle2 strokeWidth={1.7} className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{formatIST(declaration.disclosed_to_respondent_at)}</span>
              </>
            ) : (
              <>
                <Clock strokeWidth={1.6} className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span className="text-ink-muted">Pending delivery</span>
              </>
            )}
          </dd>
        </div>
      </dl>

      {/* Disclosure Notes & Collapsible Integrity Proof */}
      <div className="space-y-4 p-5 sm:p-6">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Disclosure notes
          </p>
          <p className="mt-1.5 whitespace-pre-line rounded-xl border border-border bg-canvas/60 px-4 py-3 text-xs leading-relaxed text-ink">
            {declaration.disclosure_notes?.trim()
              ? declaration.disclosure_notes
              : "No relationships or potential conflicts disclosed."}
          </p>
        </div>

        {/* Collapsible SHA-256 / Audit Reference */}
        <div className="rounded-xl border border-border bg-canvas/50">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <button
              type="button"
              onClick={() => setShowTechDetails((v) => !v)}
              aria-expanded={showTechDetails}
              className="inline-flex items-center gap-2 text-xs font-medium text-ink transition-colors hover:text-gold-hover cursor-pointer"
            >
              <CheckCircle2 strokeWidth={1.7} className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                {hashMatches
                  ? "File integrity verified (matches upload)"
                  : "Tamper-proof fingerprint recorded"}
              </span>
              <span className="hidden font-mono text-[10.5px] text-ink-muted sm:inline">
                ({shortHash})
              </span>
              <ChevronDown
                strokeWidth={1.7}
                className={cn(
                  "h-3.5 w-3.5 text-ink-muted transition-transform duration-200",
                  showTechDetails && "rotate-180"
                )}
              />
            </button>

            <CopyTextButton
              value={declaration.sha256_hash}
              label="Copy SHA-256 fingerprint"
            />
          </div>

          {showTechDetails && (
            <div className="space-y-2.5 border-t border-border/80 px-4 py-3 text-[11px]">
              <div>
                <span className="font-medium text-ink-muted">SHA-256 digest:</span>
                <p className="mt-1 break-all font-mono leading-relaxed text-ink">
                  {declaration.sha256_hash}
                </p>
              </div>
              {showStorageRef && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-ink-muted">
                  <span className="min-w-0 truncate font-mono">
                    Storage ref: {declaration.cloudinary_public_id}
                  </span>
                  <CopyTextButton
                    value={declaration.cloudinary_public_id}
                    label="Copy storage reference"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}