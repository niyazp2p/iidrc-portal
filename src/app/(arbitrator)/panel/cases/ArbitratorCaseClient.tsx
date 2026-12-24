"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Scale,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Badge,
  Button,
  Skeleton,
  type ButtonStatus,
} from "@/components/ui";
import { ArbitratorAssignmentBadge } from "@/components/arbitrators/ArbitratorAssignmentBadge";
import { NeutralityDeclarationCard } from "@/components/arbitrators/NeutralityDeclarationCard";
import { Section12DeclarationUpload } from "@/components/arbitrators/Section12DeclarationUpload";
import { CaseVaultBoard } from "@/components/vault/CaseVaultBoard";
import { WorkflowBoard } from "@/components/workflow/WorkflowBoard";
import {
  useDeclaration,
  useInvalidateArbitrators,
} from "@/hooks/useArbitrators";
import { arbitratorsApi } from "@/lib/api/arbitrators";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { cn, formatIST } from "@/lib/utils";
import type {
  ArbitratorAssignmentResponse,
  ArbitratorDecision,
  NeutralityDeclarationResponse,
} from "@/types/arbitrators";

type UnlockedTab = "workflow" | "vault";

export function ArbitratorCaseClient({ caseId }: { caseId: string }) {
  const validId = isValidUuid(caseId);
  const invalidateArbitrators = useInvalidateArbitrators();
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [copiedId, setCopiedId] = useState(false);
  const [unlockedTab, setUnlockedTab] = useState<UnlockedTab>("workflow");
  const [vaultUploadIntent, setVaultUploadIntent] = useState<{
    stageNo: number;
    docType: string;
    nonce: number;
  } | null>(null);

  const [sessionAssignment, setSessionAssignment] =
    useState<ArbitratorAssignmentResponse | null>(null);
  const [localSha256, setLocalSha256] = useState<string | null>(null);
  const [uploadedDecl, setUploadedDecl] =
    useState<NeutralityDeclarationResponse | null>(null);

  // Invitation response state
  const [reason, setReason] = useState("");
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [acceptStatus, setAcceptStatus] = useState<ButtonStatus>("idle");
  const [declineStatus, setDeclineStatus] = useState<ButtonStatus>("idle");
  const [respondError, setRespondError] = useState<ApiError | null>(null);

  const {
    data: fetchedDeclaration,
    isLoading,
    error,
    refetch,
  } = useDeclaration(caseId, validId);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function handleCopyCaseId() {
    if (typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(caseId);
      setCopiedId(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast.error("Could not copy case ID.");
    }
  }

  async function handleRespond(decision: ArbitratorDecision) {
    if (decision === "DECLINED" && !confirmDecline) {
      setConfirmDecline(true);
      return;
    }

    setRespondError(null);
    if (decision === "ACCEPTED") {
      setAcceptStatus("loading");
      setConfirmDecline(false);
    } else {
      setDeclineStatus("loading");
    }

    try {
      const updated = await arbitratorsApi.respond(caseId, {
        decision,
        reason: reason.trim() || null,
      });
      setSessionAssignment(updated);
      invalidateArbitrators(caseId);

      if (decision === "ACCEPTED") {
        setAcceptStatus("success");
        toast.success(
          "Invitation accepted. You can now upload your Section 12(1) declaration."
        );
      } else {
        setDeclineStatus("success");
        toast.success("Invitation declined.");
      }
    } catch (err) {
      setAcceptStatus("idle");
      setDeclineStatus("idle");
      setConfirmDecline(false);
      setRespondError(parseApiError(err));
    }
  }

  if (!validId) {
    return (
      <div className="space-y-4">
        <Link
          href="/panel"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
          <span>Back to panel</span>
        </Link>
        <AlertBanner
          variant="error"
          title="Invalid case ID"
          message="The case reference in this link is not a valid UUID. Return to your panel and paste the case ID from your invitation email."
        />
      </div>
    );
  }

  const activeDeclaration = uploadedDecl ?? fetchedDeclaration ?? null;
  const isAccepted =
    Boolean(activeDeclaration) || sessionAssignment?.status === "ACCEPTED";
  const isDeclined =
    !activeDeclaration && sessionAssignment?.status === "DECLINED";
  const busyResponding =
    acceptStatus === "loading" || declineStatus === "loading";

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      <div className="space-y-4">
        <Link
          href="/panel"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
          <span>Back to panel</span>
        </Link>

        <section className="overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {activeDeclaration ? (
                  <Badge variant="success" size="sm" dot>
                    Vault unlocked
                  </Badge>
                ) : sessionAssignment ? (
                  <ArbitratorAssignmentBadge status={sessionAssignment.status} />
                ) : (
                  <Badge variant="gold" size="sm" dot>
                    Awaiting declaration
                  </Badge>
                )}
                <Badge variant="neutral" size="sm">
                  Section 12(1)
                </Badge>
              </div>

              <h1 className="text-xl font-medium tracking-[-0.02em] text-ink sm:text-[24px]">
                Arbitrator onboarding
              </h1>

              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                <span className="truncate font-mono text-[11px] text-ink">
                  {caseId}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyCaseId()}
                  aria-label="Copy case ID"
                  className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-canvas px-1.5 text-[10px] font-medium text-ink-muted transition-colors hover:border-gold/50 hover:text-ink cursor-pointer"
                >
                  {copiedId ? (
                    <Check
                      strokeWidth={1.8}
                      className="h-3 w-3 text-emerald-600"
                    />
                  ) : (
                    <Copy strokeWidth={1.5} className="h-3 w-3" />
                  )}
                  <span>{copiedId ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 rounded-xl border border-border bg-canvas/70 px-3.5 py-2.5 text-[11px] text-ink-muted">
              <Scale strokeWidth={1.5} className="h-4 w-4 text-gold-hover" />
              <span>
                {activeDeclaration
                  ? "Cleared for proceedings"
                  : "Case files locked until signed"}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Non-404 Declaration Fetch Error */}
      {error && (
        <AlertBanner
          variant="error"
          title="Could not check declaration status"
          message={parseApiError(error).message}
          requestId={
            parseApiError(error).status >= 500
              ? parseApiError(error).requestId
              : null
          }
          action={
            <button
              type="button"
              onClick={() => void refetch()}
              className="font-medium underline decoration-gold underline-offset-4 cursor-pointer"
            >
              Retry
            </button>
          }
        />
      )}

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-2xl border border-border" />
          <Skeleton className="h-56 w-full rounded-2xl border border-border" />
        </div>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          {activeDeclaration ? (
            <motion.div
              key="decl-signed"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_SLEEK }}
              className="space-y-5"
            >
              <NeutralityDeclarationCard
                declaration={activeDeclaration}
                clientSha256={localSha256}
                showStorageRef={false}
              />

              <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 sm:px-6">
                  <div
                    role="tablist"
                    aria-label="Unlocked case workspaces"
                    className="flex items-center gap-1"
                  >
                    {(
                      [
                        { id: "workflow", label: "Workflow (11)" },
                        { id: "vault", label: "Case Vault" },
                      ] as const
                    ).map((item) => {
                      const active = unlockedTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setUnlockedTab(item.id)}
                          className={cn(
                            "relative px-3.5 py-3.5 text-xs font-medium transition-colors cursor-pointer",
                            active
                              ? "text-ink"
                              : "text-ink-muted hover:text-ink"
                          )}
                        >
                          <span>{item.label}</span>
                          {active && (
                            <motion.span
                              layoutId="arb-unlocked-tab-bar"
                              transition={{ duration: 0.22, ease: EASE_SLEEK }}
                              className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-gold"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  <AnimatePresence mode="wait" initial={false}>
                    {unlockedTab === "workflow" ? (
                      <motion.div
                        key="arb-tab-workflow"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: EASE_SLEEK }}
                      >
                        <WorkflowBoard
                          caseId={caseId}
                          onUploadDoc={(stageNo, docType) => {
                            setVaultUploadIntent({
                              stageNo,
                              docType,
                              nonce: Date.now(),
                            });
                            setUnlockedTab("vault");
                          }}
                        />
                      </motion.div>
                    ) : (
                      <motion.div
                        key="arb-tab-vault"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: EASE_SLEEK }}
                      >
                        <CaseVaultBoard
                          caseId={caseId}
                          uploadIntent={vaultUploadIntent}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </section>
            </motion.div>
          ) : (
            <motion.div
              key="decl-pending"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_SLEEK }}
              className="space-y-6"
            >
              {/* Step 1: Respond to Invitation */}
              <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums",
                        isAccepted
                          ? "bg-emerald-600 text-white"
                          : isDeclined
                            ? "bg-ink text-white"
                            : "bg-gold text-white"
                      )}
                    >
                      {isAccepted ? (
                        <Check strokeWidth={2.2} className="h-3 w-3" />
                      ) : (
                        "1"
                      )}
                    </span>
                    <h2 className="text-sm font-semibold text-ink">
                      Respond to invitation
                    </h2>
                  </div>

                  {sessionAssignment && (
                    <ArbitratorAssignmentBadge status={sessionAssignment.status} />
                  )}
                </div>

                <div className="p-5 sm:p-6">
                  {isAccepted && sessionAssignment ? (
                    <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
                      <CheckCircle2
                        strokeWidth={1.6}
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                      />
                      <div>
                        <p className="font-semibold">Invitation accepted</p>
                        <p className="mt-0.5 opacity-85">
                          {sessionAssignment.responded_at
                            ? `Recorded ${formatIST(sessionAssignment.responded_at)}. `
                            : ""}
                          Complete Step 2 below to unlock the Case Vault.
                        </p>
                      </div>
                    </div>
                  ) : isDeclined && sessionAssignment ? (
                    <div className="space-y-4">
                      <div className="flex items-start gap-3 rounded-xl border border-border bg-canvas/80 p-4 text-xs text-ink">
                        <XCircle
                          strokeWidth={1.6}
                          className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
                        />
                        <div>
                          <p className="font-semibold">Invitation declined</p>
                          <p className="mt-0.5 text-ink-muted">
                            {sessionAssignment.reason
                              ? `Note recorded: ${sessionAssignment.reason}`
                              : "Your response has been logged and the case team can invite another panelist."}
                          </p>
                        </div>
                      </div>
                      <Link href="/panel" className="inline-block">
                        <Button variant="secondary" size="sm">
                          Return to panel
                        </Button>
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-xs leading-relaxed text-ink-muted">
                        Confirm whether you are available and have no
                        disqualifying conflict to act as sole arbitrator. If you
                        already accepted this invitation earlier, continue
                        directly to Step 2.
                      </p>

                      {respondError && (
                        <AlertBanner
                          variant={
                            respondError.status === 404 ? "warning" : "error"
                          }
                          title="Could not record response"
                          message={respondError.message}
                          requestId={
                            respondError.status >= 500
                              ? respondError.requestId
                              : null
                          }
                        />
                      )}

                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <label
                            htmlFor="arb-respond-reason"
                            className="font-medium text-ink"
                          >
                            Note or conflict remark (optional)
                          </label>
                          <span className="tabular-nums text-[10px] text-ink-muted">
                            {reason.length} / 1000
                          </span>
                        </div>
                        <textarea
                          id="arb-respond-reason"
                          rows={2}
                          maxLength={1000}
                          value={reason}
                          disabled={busyResponding}
                          onChange={(e) => {
                            setReason(e.target.value);
                            if (confirmDecline) setConfirmDecline(false);
                          }}
                          placeholder="e.g., Available to accept / Conflict noted with borrower group"
                          className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/55 outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <Button
                          size="md"
                          status={acceptStatus}
                          disabled={declineStatus === "loading"}
                          loadingText="Accepting..."
                          successText="Accepted"
                          onClick={() => void handleRespond("ACCEPTED")}
                        >
                          Accept invitation
                        </Button>

                        <Button
                          variant={confirmDecline ? "danger" : "secondary"}
                          size="md"
                          status={declineStatus}
                          disabled={acceptStatus === "loading"}
                          loadingText="Declining..."
                          successText="Declined"
                          onClick={() => void handleRespond("DECLINED")}
                        >
                          {confirmDecline
                            ? "Click again to confirm decline"
                            : "Decline"}
                        </Button>

                        {confirmDecline && !busyResponding && (
                          <button
                            type="button"
                            onClick={() => setConfirmDecline(false)}
                            className="text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Step 2: Upload Section 12(1) Declaration */}
              <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[10px] font-semibold tabular-nums text-white">
                      2
                    </span>
                    <h2 className="text-sm font-semibold text-ink">
                      Upload Section 12(1) declaration
                    </h2>
                  </div>

                  <Badge variant="neutral" size="sm">
                    PDF · Max 15 MB
                  </Badge>
                </div>

                <div className="p-5 sm:p-6">
                  <Section12DeclarationUpload
                    caseId={caseId}
                    disabled={isDeclined}
                    disabledReason={
                      isDeclined
                        ? "You declined this invitation, so a Section 12(1) declaration is not required."
                        : undefined
                    }
                    onUploaded={(assignment, clientHash) => {
                      setSessionAssignment(assignment);
                      setLocalSha256(clientHash);
                      if (assignment.declaration) {
                        setUploadedDecl(assignment.declaration);
                      }
                      toast.success(
                        "Section 12(1) declaration signed. Case Vault unlocked."
                      );
                    }}
                  />
                </div>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}