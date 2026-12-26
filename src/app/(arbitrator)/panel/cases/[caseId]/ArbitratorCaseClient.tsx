"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  FolderLock,
  ListChecks,
  Mail,
  Phone,
  Scale,
  ShieldCheck,
  Upload,
  Users,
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
import { CaseStageRail } from "@/components/cases/CaseStageRail";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { Modal } from "@/components/cases/Modal";
import { CaseVaultBoard } from "@/components/vault/CaseVaultBoard";
import { VaultUploadModal } from "@/components/vault/VaultUploadModal";
import { WorkflowBoard } from "@/components/workflow/WorkflowBoard";
import {
  useDeclaration,
  useInvalidateArbitrators,
} from "@/hooks/useArbitrators";
import { useCaseDetail, useInvalidateCases } from "@/hooks/useCases";
import { useInvalidateVault, useVaultOverview } from "@/hooks/useVault";
import { useInvalidateWorkflow, useWorkflow } from "@/hooks/useWorkflow";
import { arbitratorsApi } from "@/lib/api/arbitrators";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import {
  formatCurrency,
  isValidUuid,
  PARTY_ROLE_LABELS,
} from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { cn, formatIST, formatISTDate } from "@/lib/utils";
import { STAGE_CATALOG_META } from "@/lib/workflow";
import { useAuthStore } from "@/stores/authStore";
import type {
  ArbitratorAssignmentResponse,
  ArbitratorDecision,
  NeutralityDeclarationResponse,
} from "@/types/arbitrators";

type UnlockedView = "workflow" | "vault";

export function ArbitratorCaseClient({ caseId }: { caseId: string }) {
  const validId = isValidUuid(caseId);
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canUploadDoc = hasPermission("vault:docs:upload");

  const invalidateArbitrators = useInvalidateArbitrators();
  const invalidateCases = useInvalidateCases();
  const invalidateVault = useInvalidateVault();
  const invalidateWorkflow = useInvalidateWorkflow();
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [copiedId, setCopiedId] = useState(false);
  const [view, setView] = useState<UnlockedView>("workflow");
  const [declModalOpen, setDeclModalOpen] = useState(false);

  // In-place upload modal (never forces a tab jump)
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadStageNo, setUploadStageNo] = useState(1);
  const [uploadDocType, setUploadDocType] = useState("EVIDENCE");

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

  const activeDeclaration = uploadedDecl ?? fetchedDeclaration ?? null;
  const isUnlocked = Boolean(activeDeclaration);

  // Fetch full case details, workflow, and vault counts only once Section 12(1) is signed
  const caseQuery = useCaseDetail(caseId, validId && isUnlocked);
  const workflowQuery = useWorkflow(caseId, validId && isUnlocked);
  const vaultQuery = useVaultOverview(caseId, validId && isUnlocked);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function handleCopyRef() {
    if (typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(caseId);
      setCopiedId(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast.error("Could not copy reference.");
    }
  }

  function openUploadModal(stageNo: number, docType: string) {
    setUploadStageNo(Math.min(11, Math.max(1, stageNo)));
    setUploadDocType(docType);
    setUploadOpen(true);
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
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
          <span>Back to panel</span>
        </Link>
        <AlertBanner
          variant="error"
          title="Invalid case reference"
          message="The case reference in this link is invalid. Return to your panel and open a case from your list or invitation email."
        />
      </div>
    );
  }

  const c = caseQuery.data;
  const effectiveStage = workflowQuery.data?.current_stage ?? c?.current_stage ?? 0;
  const isVaultLocked = Boolean(vaultQuery.data?.is_locked);
  const vaultDocCount = vaultQuery.data?.total_documents ?? 0;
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
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
          <span>Back to panel</span>
        </Link>

        <section className="overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {c?.case_no && (
                  <span className="font-mono text-xs font-semibold text-ink">
                    {c.case_no}
                  </span>
                )}
                {c && (
                  <CaseStatusBadge
                    status={c.status}
                    isPaused={c.is_sla_paused}
                  />
                )}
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
                {c?.loan_id && (
                  <Badge variant="neutral" size="sm">
                    <span className="font-mono">Loan: {c.loan_id}</span>
                  </Badge>
                )}
              </div>

              <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink sm:text-[24px]">
                {c ? c.title : isUnlocked ? "Arbitration proceeding" : "Arbitrator onboarding"}
              </h1>

              {c ? (
                <p className="text-xs text-ink-muted">
                  {c.dispute_category} · {c.seat_of_arbitration} · {c.language}
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <span className="font-mono text-[11px]">
                    Ref: {caseId.slice(0, 8)}…{caseId.slice(-4)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyRef()}
                    aria-label="Copy full case reference"
                    className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-canvas px-1.5 text-[10px] font-medium text-ink-muted transition-colors hover:border-gold/55 hover:text-ink cursor-pointer"
                  >
                    {copiedId ? (
                      <Check
                        strokeWidth={1.9}
                        className="h-2.5 w-2.5 text-emerald-600"
                      />
                    ) : (
                      <Copy strokeWidth={1.55} className="h-2.5 w-2.5" />
                    )}
                    <span>{copiedId ? "Copied" : "Copy ID"}</span>
                  </button>
                </div>
              )}
            </div>

            {isUnlocked ? (
              <div className="flex shrink-0 flex-col items-start gap-3 lg:items-end">
                {c && (
                  <div className="text-left lg:text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                      Claim amount
                    </p>
                    <p className="text-xl font-semibold tracking-[-0.02em] tabular-nums text-ink sm:text-2xl">
                      {formatCurrency(c.claim_amount, c.currency)}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setDeclModalOpen(true)}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Sec 12(1) receipt</span>
                  </Button>
                  {canUploadDoc && !isVaultLocked && !c?.is_archived && (
                    <Button
                      size="sm"
                      onClick={() =>
                        openUploadModal(
                          effectiveStage || 1,
                          STAGE_CATALOG_META[effectiveStage]?.requiredDocType ??
                            "ORDER"
                        )
                      }
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload document</span>
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-2 rounded-xl border border-border bg-canvas/70 px-3.5 py-2.5 text-[11px] font-medium text-ink-muted">
                <Scale strokeWidth={1.6} className="h-4 w-4 text-gold-hover" />
                <span>Case files locked until signed</span>
              </div>
            )}
          </div>

          {isUnlocked && c && (
            <div className="mt-5 border-t border-border/80 pt-4">
              <CaseStageRail
                currentStage={effectiveStage}
                isPaused={c.is_sla_paused}
                isArchived={c.is_archived}
              />
            </div>
          )}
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
              className="font-semibold underline decoration-gold underline-offset-4 cursor-pointer"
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
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: EASE_SLEEK }}
              className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
            >
              {/* Left: Workflow & Vault (8 cols) */}
              <div className="space-y-4 lg:col-span-8">
                <div className="inline-flex rounded-full border border-border bg-surface p-1 text-xs font-semibold shadow-soft">
                  {(
                    [
                      { id: "workflow", label: "Workflow (11)", icon: ListChecks },
                      {
                        id: "vault",
                        label: `Case Vault (${vaultDocCount})`,
                        icon: FolderLock,
                      },
                    ] as const
                  ).map((item) => {
                    const active = view === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setView(item.id)}
                        className={cn(
                          "relative inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition-colors cursor-pointer",
                          active ? "text-ink" : "text-ink-muted hover:text-ink"
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="arb-unlocked-tab-pill"
                            transition={{ duration: 0.2, ease: EASE_SLEEK }}
                            className="absolute inset-0 rounded-full border border-gold/40 bg-gold-soft"
                          />
                        )}
                        <Icon className="relative z-10 h-3.5 w-3.5 text-gold-hover" />
                        <span className="relative z-10 tabular-nums">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <section className="overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6">
                  <AnimatePresence mode="wait" initial={false}>
                    {view === "workflow" ? (
                      <motion.div
                        key="arb-tab-workflow"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: EASE_SLEEK }}
                      >
                        <WorkflowBoard
                          caseId={caseId}
                          caseStatus={c?.status}
                          isCasePaused={c?.is_sla_paused}
                          isCaseArchived={c?.is_archived}
                          onUploadDoc={openUploadModal}
                        />
                      </motion.div>
                    ) : (
                      <motion.div
                        key="arb-tab-vault"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: EASE_SLEEK }}
                      >
                        <CaseVaultBoard caseId={caseId} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </section>
              </div>

              {/* Right: Persistent Context Sidebar (4 cols) */}
              <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
                {/* Neutrality Status Card */}
                <section className="rounded-2xl border border-emerald-200 bg-surface p-4 shadow-soft sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" />
                      <div className="text-xs">
                        <p className="font-semibold text-ink">
                          Section 12(1) signed
                        </p>
                        <p className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
                          {formatISTDate(activeDeclaration.signed_at)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeclModalOpen(true)}
                      className="text-[11px] font-semibold text-gold-hover hover:text-ink cursor-pointer"
                    >
                      View
                    </button>
                  </div>
                </section>

                {/* Parties */}
                {c && (
                  <section className="rounded-2xl border border-border bg-surface p-4 shadow-soft sm:p-5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                        Parties ({c.parties.length})
                      </h2>
                      <Users className="h-3.5 w-3.5 text-ink-muted" />
                    </div>
                    {c.parties.length === 0 ? (
                      <p className="mt-3 text-xs text-ink-muted">
                        No parties listed.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2.5">
                        {c.parties.map((p) => (
                          <div
                            key={p.id}
                            className="rounded-xl border border-border bg-canvas/50 p-3 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="truncate font-semibold text-ink">
                                {p.full_name}
                              </p>
                              <Badge
                                variant={p.is_primary ? "gold" : "neutral"}
                                size="sm"
                              >
                                {PARTY_ROLE_LABELS[p.party_role]}
                              </Badge>
                            </div>
                            <div className="mt-1.5 space-y-0.5 text-[11px] text-ink-muted">
                              {p.email && (
                                <a
                                  href={`mailto:${p.email}`}
                                  className="flex items-center gap-1.5 truncate hover:text-ink"
                                >
                                  <Mail className="h-3 w-3 shrink-0" />
                                  <span className="truncate">{p.email}</span>
                                </a>
                              )}
                              {p.phone && (
                                <a
                                  href={`tel:${p.phone}`}
                                  className="flex items-center gap-1.5 tabular-nums hover:text-ink"
                                >
                                  <Phone className="h-3 w-3 shrink-0" />
                                  <span>{p.phone}</span>
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* Key Details */}
                {c && (
                  <section className="rounded-2xl border border-border bg-surface p-4 shadow-soft sm:p-5">
                    <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                      Key details
                    </h2>
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                      <div>
                        <dt className="text-[10.5px] text-ink-muted">
                          Agreement
                        </dt>
                        <dd className="mt-0.5 font-medium tabular-nums text-ink">
                          {formatISTDate(c.agreement_date)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10.5px] text-ink-muted">
                          Default
                        </dt>
                        <dd className="mt-0.5 font-medium tabular-nums text-ink">
                          {formatISTDate(c.default_date)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10.5px] text-ink-muted">
                          Registered
                        </dt>
                        <dd className="mt-0.5 font-medium tabular-nums text-ink">
                          {formatISTDate(c.registered_at)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10.5px] text-ink-muted">
                          Interest
                        </dt>
                        <dd className="mt-0.5 font-medium tabular-nums text-ink">
                          {c.interest_rate !== null ? `${c.interest_rate}%` : "—"}
                        </dd>
                      </div>
                    </dl>
                    {c.description && (
                      <div className="mt-4 border-t border-border/80 pt-3">
                        <p className="text-[10.5px] font-medium text-ink-muted">
                          Summary
                        </p>
                        <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-ink">
                          {c.description}
                        </p>
                      </div>
                    )}
                  </section>
                )}
              </aside>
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
                        "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                        isAccepted
                          ? "bg-emerald-600 text-white"
                          : isDeclined
                            ? "bg-ink text-white"
                            : "bg-gold text-white"
                      )}
                    >
                      {isAccepted ? (
                        <Check strokeWidth={2.3} className="h-3.5 w-3.5" />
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
                        strokeWidth={1.7}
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
                          strokeWidth={1.7}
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
                        already accepted earlier, proceed directly to Step 2.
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
                          className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <Button
                          size="md"
                          status={acceptStatus}
                          disabled={declineStatus === "loading"}
                          loadingText="Accepting…"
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
                          loadingText="Declining…"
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
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold text-[11px] font-semibold tabular-nums text-white">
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
                      invalidateCases(caseId);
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

      {/* In-Place Vault Upload Modal */}
      {isUnlocked && (
        <VaultUploadModal
          open={uploadOpen}
          caseId={caseId}
          defaultStageNo={uploadStageNo}
          defaultDocType={uploadDocType}
          onClose={() => setUploadOpen(false)}
          onUploaded={() => {
            invalidateVault(caseId);
            invalidateWorkflow(caseId);
            invalidateCases(caseId);
          }}
        />
      )}

      {/* Section 12(1) Declaration Receipt Modal */}
      {activeDeclaration && (
        <Modal
          open={declModalOpen}
          onClose={() => setDeclModalOpen(false)}
          title="Section 12(1) Declaration"
          size="lg"
        >
          <NeutralityDeclarationCard
            declaration={activeDeclaration}
            clientSha256={localSha256}
            showStorageRef={false}
          />
        </Modal>
      )}
    </div>
  );
}