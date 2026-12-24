"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Button, type ButtonStatus } from "@/components/ui";
import {
  CaseCoreFields,
  CasePartiesEditor,
} from "@/components/cases/CaseFormFields";
import { useInvalidateCases } from "@/hooks/useCases";
import { casesApi } from "@/lib/api/cases";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import {
  buildCreatePayload,
  createEmptyCaseForm,
  formatCurrency,
  PARTY_ROLE_LABELS,
  sanitizeParties,
  validateCaseForm,
  type CaseFormState,
} from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

const STEPS = [
  { num: 1, title: "Case details" },
  { num: 2, title: "Parties" },
  { num: 3, title: "Review & save" },
] as const;

export function NewCaseClient() {
  const router = useRouter();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canCreateDraft = hasPermission("cases:create");
  const canRegisterDirect = hasPermission("cases:review");
  const invalidateCases = useInvalidateCases();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState<CaseFormState>(createEmptyCaseForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [draftStatus, setDraftStatus] = useState<ButtonStatus>("idle");
  const [registerStatus, setRegisterStatus] = useState<ButtonStatus>("idle");

  if (!canCreateDraft && !canRegisterDirect) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You don’t have permission to create or register new cases.
        </p>
        <Link href="/cases" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to cases
          </Button>
        </Link>
      </div>
    );
  }

  function patchForm(patch: Partial<CaseFormState>) {
    setForm((prev) => ({ ...prev, ...patch }));
    const keys = Object.keys(patch);
    setErrors((prev) => {
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });
  }

  function goNext() {
    setApiError(null);
    if (step === 1) {
      const errs = validateCaseForm(form, "draft");
      const step1Keys = [
        "title",
        "dispute_category",
        "claim_amount",
        "interest_rate",
        "seat_of_arbitration",
        "language",
        "claimant_org_id",
      ];
      const filtered: Record<string, string> = {};
      step1Keys.forEach((k) => {
        if (errs[k]) filtered[k] = errs[k];
      });
      if (Object.keys(filtered).length > 0) {
        setErrors(filtered);
        return;
      }
      setErrors({});
      setStep(2);
    } else if (step === 2) {
      setErrors({});
      setStep(3);
    }
  }

  async function handleSave(mode: "draft" | "register") {
    const errs = validateCaseForm(form, mode);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      if (
        errs.title ||
        errs.dispute_category ||
        errs.claim_amount ||
        errs.interest_rate ||
        errs.claimant_org_id
      ) {
        setStep(1);
      } else {
        setStep(2);
      }
      return;
    }

    setErrors({});
    setApiError(null);

    const payload = buildCreatePayload(form);
    if (mode === "draft") setDraftStatus("loading");
    else setRegisterStatus("loading");

    try {
      const created =
        mode === "register"
          ? await casesApi.registerDirect({
              ...payload,
              claim_amount: payload.claim_amount ?? "0.00",
            })
          : await casesApi.createDraft(payload);

      invalidateCases(created.id);

      if (mode === "draft") setDraftStatus("success");
      else setRegisterStatus("success");

      if (created.respondent_account_warning) {
        toast.warning(created.respondent_account_warning, { duration: 7000 });
      } else {
        toast.success(
          mode === "register"
            ? `Case registered as ${created.case_no ?? "Active"}.`
            : "Draft saved."
        );
      }

      setTimeout(() => {
        router.replace(`/cases/${created.id}`);
      }, 320);
    } catch (err) {
      const parsed = parseApiError(err);
      setDraftStatus("idle");
      setRegisterStatus("idle");
      setApiError(parsed);

      if (parsed.code === "LOAN_ID_EXISTS") {
        setErrors({ loan_id: "An active case already uses this Loan ID." });
        setStep(1);
      }
    }
  }

  const busy = draftStatus !== "idle" || registerStatus !== "idle";
  const previewParties = sanitizeParties(form.parties);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/cases"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
          <span>Back to cases</span>
        </Link>
        <h2 className="text-2xl font-medium tracking-[-0.025em] text-ink sm:text-[26px]">
          New case
        </h2>
        <p className="mt-1 text-[13.5px] text-ink-muted">
          Save a draft to finish later, or register directly if intake details are complete.
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-border bg-surface p-2 shadow-soft">
        {STEPS.map((s) => {
          const active = step === s.num;
          const done = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              disabled={busy}
              onClick={() => setStep(s.num)}
              className={cn(
                "relative flex items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-xs font-medium transition-colors cursor-pointer",
                active ? "text-ink" : done ? "text-ink-muted hover:text-ink" : "text-ink-muted/70"
              )}
            >
              {active && (
                <motion.span
                  layoutId="new-case-step-bg"
                  transition={{ duration: 0.22, ease: EASE_SLEEK }}
                  className="absolute inset-0 rounded-xl border border-gold/30 bg-gold-soft"
                />
              )}
              <span
                className={cn(
                  "relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums",
                  done
                    ? "bg-emerald-600 text-white"
                    : active
                      ? "bg-gold text-white"
                      : "bg-canvas text-ink-muted border border-border"
                )}
              >
                {done ? <Check strokeWidth={2.2} className="h-3 w-3" /> : s.num}
              </span>
              <span className="relative z-10 hidden truncate sm:inline">
                {s.title}
              </span>
            </button>
          );
        })}
      </div>

      {apiError && (
        <AlertBanner
          variant="error"
          title="Could not save case"
          message={apiError.message}
          requestId={apiError.status >= 500 ? apiError.requestId : null}
        />
      )}

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="p-5 sm:p-7">
          <AnimatePresence mode="wait" initial={false}>
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2, ease: EASE_SLEEK }}
              >
                <CaseCoreFields
                  form={form}
                  onChange={patchForm}
                  errors={errors}
                  disabled={busy}
                />
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2, ease: EASE_SLEEK }}
              >
                <CasePartiesEditor
                  parties={form.parties}
                  onChange={(parties) => {
                    setForm((prev) => ({ ...prev, parties }));
                    setErrors({});
                  }}
                  errors={errors}
                  disabled={busy}
                />
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2, ease: EASE_SLEEK }}
                className="space-y-6"
              >
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                      Case title
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-ink">
                      {form.title || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                      Category
                    </dt>
                    <dd className="mt-1 text-sm text-ink">
                      {form.dispute_category}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                      Loan ID
                    </dt>
                    <dd className="mt-1 font-mono text-sm text-ink">
                      {form.loan_id || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                      Claim amount
                    </dt>
                    <dd className="mt-1 text-sm font-medium tabular-nums text-ink">
                      {formatCurrency(form.claim_amount, form.currency)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                      Seat &amp; language
                    </dt>
                    <dd className="mt-1 text-sm text-ink">
                      {form.seat_of_arbitration} · {form.language}
                    </dd>
                  </div>
                </dl>

                <div className="border-t border-border pt-5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-muted">
                    Parties ({previewParties.length})
                  </h3>
                  {previewParties.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-muted">
                      No parties added yet. You can save as a draft and add them later.
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-border/80 rounded-xl border border-border bg-canvas/50">
                      {previewParties.map((p, i) => (
                        <div
                          key={i}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-medium text-ink">{p.full_name}</p>
                            {p.email && (
                              <p className="text-[11px] text-ink-muted">{p.email}</p>
                            )}
                          </div>
                          <span className="text-[11px] font-medium text-ink-muted">
                            {PARTY_ROLE_LABELS[p.party_role]}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas/60 px-5 py-4 sm:px-7">
          {step > 1 ? (
            <Button
              variant="secondary"
              size="md"
              disabled={busy}
              onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
            >
              <ArrowLeft strokeWidth={1.5} className="h-4 w-4" />
              <span>Back</span>
            </Button>
          ) : (
            <Link href="/cases">
              <Button variant="ghost" size="md" disabled={busy}>
                Cancel
              </Button>
            </Link>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {step < 3 ? (
              <Button size="md" onClick={goNext}>
                <span>Continue</span>
                <ArrowRight strokeWidth={1.6} className="h-4 w-4" />
              </Button>
            ) : (
              <>
                {canCreateDraft && (
                  <Button
                    variant="secondary"
                    size="md"
                    status={draftStatus}
                    loadingText="Saving draft..."
                    successText="Saved"
                    disabled={registerStatus !== "idle"}
                    onClick={() => void handleSave("draft")}
                  >
                    Save draft
                  </Button>
                )}
                {canRegisterDirect && (
                  <Button
                    size="md"
                    status={registerStatus}
                    loadingText="Registering..."
                    successText="Registered"
                    disabled={draftStatus !== "idle"}
                    onClick={() => void handleSave("register")}
                  >
                    <span>Register case</span>
                    <ArrowRight strokeWidth={1.6} className="h-4 w-4" />
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}