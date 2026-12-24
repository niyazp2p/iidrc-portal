"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CheckCircle2, Copy, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui";
import { formatIST } from "@/lib/utils";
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
      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-2 text-[10px] font-medium text-ink-muted transition-colors hover:border-gold/55 hover:text-ink cursor-pointer"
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
  const hashMatches = Boolean(
    clientSha256 &&
      clientSha256.trim().toLowerCase() ===
        declaration.sha256_hash.trim().toLowerCase()
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-surface shadow-soft">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-emerald-50/45 px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <ShieldCheck
            strokeWidth={1.5}
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
          />
          <div>
            <h3 className="text-sm font-semibold tracking-[-0.01em] text-ink">
              Section 12(1) Declaration signed
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              Immutable independence and impartiality record on file.
            </p>
          </div>
        </div>

        <Badge variant="success" size="sm" dot>
          Vault unlocked
        </Badge>
      </div>

      {/* Disclosure Timestamps */}
      <dl className="grid grid-cols-1 divide-y divide-border/80 border-b border-border/80 text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4 sm:px-6">
          <dt className="text-[11px] font-medium text-ink-muted">Signed on</dt>
          <dd className="mt-1 font-medium tabular-nums text-ink">
            {formatIST(declaration.signed_at)}
          </dd>
        </div>

        <div className="px-5 py-4 sm:px-6">
          <dt className="text-[11px] font-medium text-ink-muted">
            Shared with claimant
          </dt>
          <dd className="mt-1 font-medium tabular-nums text-ink">
            {declaration.disclosed_to_claimant_at
              ? formatIST(declaration.disclosed_to_claimant_at)
              : "Pending"}
          </dd>
        </div>

        <div className="px-5 py-4 sm:px-6">
          <dt className="text-[11px] font-medium text-ink-muted">
            Shared with borrower
          </dt>
          <dd className="mt-1 font-medium tabular-nums text-ink">
            {declaration.disclosed_to_respondent_at
              ? formatIST(declaration.disclosed_to_respondent_at)
              : "Pending"}
          </dd>
        </div>
      </dl>

      {/* SHA-256 Digest & Disclosure Notes */}
      <div className="space-y-4 p-5 sm:p-6">
        <div className="rounded-xl border border-border bg-canvas/70 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-ink-muted">
                SHA-256 file fingerprint
              </span>
              {hashMatches && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                  <CheckCircle2 strokeWidth={1.7} className="h-3 w-3" />
                  Matches uploaded file
                </span>
              )}
            </div>
            <CopyTextButton
              value={declaration.sha256_hash}
              label="Copy SHA-256 fingerprint"
            />
          </div>
          <p className="mt-2 break-all font-mono text-[11px] leading-relaxed text-ink">
            {declaration.sha256_hash}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-ink-muted">
            Disclosure notes
          </p>
          <p className="mt-1.5 whitespace-pre-line rounded-xl border border-border bg-canvas/50 px-4 py-3 text-xs leading-relaxed text-ink">
            {declaration.disclosure_notes?.trim()
              ? declaration.disclosure_notes
              : "No relationships or potential conflicts disclosed."}
          </p>
        </div>

        {showStorageRef && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-[11px] text-ink-muted">
            <span className="min-w-0 truncate font-mono">
              Ref: {declaration.cloudinary_public_id}
            </span>
            <CopyTextButton
              value={declaration.cloudinary_public_id}
              label="Copy storage reference"
            />
          </div>
        )}
      </div>
    </div>
  );
}