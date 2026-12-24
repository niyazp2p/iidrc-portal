"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Building2,
  ChevronDown,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Checkbox, Input, Skeleton } from "@/components/ui";
import { OrgTypeBadge } from "@/components/platform-users/OrgTypeBadge";
import { useClaimantOrgsList } from "@/hooks/usePlatformUsers";
import {
  createEmptyParty,
  DISPUTE_CATEGORY_OPTIONS,
  PARTY_ROLE_OPTIONS,
  type CaseFormParty,
  type CaseFormState,
} from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { PartyRole } from "@/types/cases";
import type { ClientOrgItem } from "@/types/platformUsers";

const SELECT_CLASS =
  "h-11 w-full rounded-xl border border-border bg-canvas px-3.5 text-sm text-ink outline-none transition-all duration-200 hover:border-ink/25 focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:cursor-not-allowed disabled:opacity-60";

function ClientOrgPicker({
  value,
  onChange,
  error,
  lockImmutable = false,
  disabled = false,
}: {
  value: string;
  onChange: (nextOrgId: string) => void;
  error?: string;
  lockImmutable?: boolean;
  disabled?: boolean;
}) {
  const canManageOrgs = useAuthStore((s) =>
    s.hasPermission("users:claimants:manage")
  );

  const [manualMode, setManualMode] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedOrg, setSelectedOrg] = useState<ClientOrgItem | null>(null);

  useEffect(() => {
    if (!canManageOrgs || !pickerOpen || manualMode) return;
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput, canManageOrgs, pickerOpen, manualMode]);

  // Cached lookup used to display real org names for pre-filled / locked UUIDs
  const { data: cachedOrgs } = useClaimantOrgsList(
    { limit: 100, offset: 0 },
    canManageOrgs && Boolean(value),
    5 * 60_000
  );

  const {
    data: searchData,
    isLoading: searchLoading,
    isFetching: searchFetching,
    error: searchError,
  } = useClaimantOrgsList(
    {
      is_active: true,
      search: debouncedSearch || undefined,
      limit: 50,
      offset: 0,
    },
    canManageOrgs && !lockImmutable && !manualMode && pickerOpen,
    60_000
  );

  const resolvedOrg = useMemo<ClientOrgItem | null>(() => {
    if (!value) return null;
    if (selectedOrg && selectedOrg.id === value) return selectedOrg;
    return cachedOrgs?.items.find((o) => o.id === value) ?? null;
  }, [value, selectedOrg, cachedOrgs]);

  // Roles without org-directory permission keep the clean UUID input
  if (!canManageOrgs) {
    return (
      <Input
        label="Claimant organization ID (optional)"
        placeholder="Paste organization UUID if applicable"
        value={value}
        error={error}
        disabled={disabled || lockImmutable}
        hint={
          lockImmutable
            ? "Locked after case registration."
            : "Leave blank if filed directly without an org link."
        }
        className="font-mono text-xs"
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  // Locked post-registration view shows the org name/code instead of a raw UUID
  if (lockImmutable) {
    return (
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-ink">
          Claimant organization
        </span>
        <div className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-border bg-canvas/70 px-3.5 py-2.5 text-xs opacity-80">
          {resolvedOrg ? (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Building2
                strokeWidth={1.5}
                className="h-4 w-4 shrink-0 text-ink-muted"
              />
              <span className="truncate font-medium text-ink">
                {resolvedOrg.name}
              </span>
              <span className="rounded border border-border bg-surface px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                {resolvedOrg.code}
              </span>
            </div>
          ) : value ? (
            <span className="truncate font-mono text-[11px] text-ink-muted">
              {value}
            </span>
          ) : (
            <span className="text-ink-muted">None linked</span>
          )}
        </div>
        <p className="text-[11px] text-ink-muted">
          Locked after case registration.
        </p>
      </div>
    );
  }

  // Optional manual UUID fallback
  if (manualMode) {
    return (
      <div className="space-y-1.5">
        <div className="flex justify-end">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setManualMode(false)}
            className="text-[11px] font-medium text-gold-hover underline decoration-gold/60 underline-offset-4 cursor-pointer"
          >
            Browse organizations
          </button>
        </div>
        <Input
          label="Claimant organization ID (optional)"
          placeholder="Paste organization UUID if applicable"
          value={value}
          error={error}
          disabled={disabled}
          hint="Leave blank if filed directly without an org link."
          className="font-mono text-xs"
          onChange={(e) => {
            setSelectedOrg(null);
            onChange(e.target.value);
          }}
        />
      </div>
    );
  }

  const orgOptions = searchData?.items ?? [];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-ink">
          Claimant organization (optional)
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setPickerOpen(false);
            setManualMode(true);
          }}
          className="text-[11px] font-medium text-ink-muted underline decoration-border underline-offset-4 transition-colors hover:text-ink cursor-pointer"
        >
          Enter UUID manually
        </button>
      </div>

      {/* Selected organization summary or picker trigger */}
      {value && !pickerOpen ? (
        <div className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-gold/40 bg-gold-soft/45 px-3.5 py-2.5 text-xs">
          <div className="flex min-w-0 items-center gap-2.5">
            <Building2
              strokeWidth={1.5}
              className="h-4 w-4 shrink-0 text-gold-hover"
            />
            {resolvedOrg ? (
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-medium text-ink">
                    {resolvedOrg.name}
                  </span>
                  <span className="rounded border border-gold/25 bg-surface px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                    {resolvedOrg.code}
                  </span>
                  <OrgTypeBadge orgType={resolvedOrg.org_type} />
                </div>
                {(resolvedOrg.city || resolvedOrg.state) && (
                  <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                    {[resolvedOrg.city, resolvedOrg.state]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                )}
              </div>
            ) : (
              <span className="truncate font-mono text-[11px] text-ink">
                {value}
              </span>
            )}
          </div>

          {!disabled && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:border-gold/50 hover:text-ink cursor-pointer"
              >
                Change
              </button>
              <button
                type="button"
                aria-label="Clear organization"
                onClick={() => {
                  setSelectedOrg(null);
                  onChange("");
                }}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
              >
                <X strokeWidth={1.6} className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          aria-expanded={pickerOpen}
          onClick={() => setPickerOpen((prev) => !prev)}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-xl border bg-canvas px-3.5 text-left text-sm outline-none transition-all duration-200 hover:border-ink/25 focus-visible:border-gold focus-visible:ring-3 focus-visible:ring-gold/15 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer",
            error
              ? "border-red-400"
              : pickerOpen
                ? "border-gold bg-surface ring-3 ring-gold/15"
                : "border-border"
          )}
        >
          <span className="flex min-w-0 items-center gap-2.5 text-xs text-ink-muted">
            <Building2 strokeWidth={1.5} className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {resolvedOrg
                ? `${resolvedOrg.name} (${resolvedOrg.code})`
                : value
                  ? value
                  : "Select an active claimant organization..."}
            </span>
          </span>
          <ChevronDown
            strokeWidth={1.5}
            className={cn(
              "h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200",
              pickerOpen && "rotate-180 text-ink"
            )}
          />
        </button>
      )}

      {/* Animated Searchable Dropdown Panel */}
      <AnimatePresence initial={false}>
        {pickerOpen && !disabled && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: EASE_SLEEK }}
            className="overflow-hidden"
          >
            <div className="mt-1 space-y-2 rounded-2xl border border-border bg-surface p-3 shadow-soft">
              <div className="relative">
                <Search
                  strokeWidth={1.5}
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                />
                <input
                  type="search"
                  autoFocus
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by organization name, code, or GSTIN"
                  className="h-9 w-full rounded-lg border border-border bg-canvas pl-8.5 pr-3 text-xs text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-gold focus:bg-surface"
                />
              </div>

              <div
                data-lenis-prevent
                className={cn(
                  "max-h-[210px] divide-y divide-border/80 overflow-y-auto rounded-xl border border-border bg-canvas/40 transition-opacity",
                  searchFetching && "opacity-75"
                )}
              >
                {searchLoading ? (
                  <div className="space-y-2 p-2.5">
                    <Skeleton className="h-11 w-full rounded-lg" />
                    <Skeleton className="h-11 w-full rounded-lg" />
                  </div>
                ) : searchError ? (
                  <div className="p-4 text-center text-xs text-ink-muted">
                    Could not load organizations. Switch to manual UUID entry.
                  </div>
                ) : orgOptions.length === 0 ? (
                  <div className="p-4 text-center text-xs text-ink-muted">
                    {debouncedSearch
                      ? `No active organizations match "${debouncedSearch}".`
                      : "No active claimant organizations found."}
                  </div>
                ) : (
                  orgOptions.map((org) => {
                    const selected = value === org.id;
                    return (
                      <button
                        key={org.id}
                        type="button"
                        onClick={() => {
                          setSelectedOrg(org);
                          onChange(org.id);
                          setPickerOpen(false);
                          setSearchInput("");
                          setDebouncedSearch("");
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer",
                          selected ? "bg-gold-soft/75" : "hover:bg-surface"
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-medium text-ink">
                              {org.name}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                              {org.code}
                            </span>
                          </div>
                          {(org.city || org.state) && (
                            <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                              {[org.city, org.state].filter(Boolean).join(", ")}
                            </p>
                          )}
                        </div>
                        <OrgTypeBadge orgType={org.org_type} />
                      </button>
                    );
                  })
                )}
              </div>

              {searchData && searchData.total > orgOptions.length && (
                <p className="text-[10px] text-ink-muted">
                  Showing first {orgOptions.length} of {searchData.total} active
                  organizations — type to narrow results.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {error ? (
        <p role="alert" className="text-[11px] font-medium text-red-600">
          {error}
        </p>
      ) : (
        <p className="text-[11px] text-ink-muted">
          Leave blank if filed directly without an org link.
        </p>
      )}
    </div>
  );
}

export function CaseCoreFields({
  form,
  onChange,
  errors,
  lockImmutable = false,
  disabled = false,
}: {
  form: CaseFormState;
  onChange: (patch: Partial<CaseFormState>) => void;
  errors: Record<string, string>;
  lockImmutable?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-4">
      <Input
        label="Case title"
        required
        placeholder="e.g., Personal loan default — LN-2026-00491"
        value={form.title}
        error={errors.title}
        disabled={disabled}
        onChange={(e) => onChange({ title: e.target.value })}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="case-category"
            className="mb-1.5 block text-xs font-medium text-ink"
          >
            Dispute category <span className="text-gold">*</span>
          </label>
          <select
            id="case-category"
            value={form.dispute_category}
            disabled={disabled}
            onChange={(e) => onChange({ dispute_category: e.target.value })}
            className={SELECT_CLASS}
          >
            {DISPUTE_CATEGORY_OPTIONS.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
            {!DISPUTE_CATEGORY_OPTIONS.includes(
              form.dispute_category as (typeof DISPUTE_CATEGORY_OPTIONS)[number]
            ) && (
              <option value={form.dispute_category}>
                {form.dispute_category}
              </option>
            )}
          </select>
          {errors.dispute_category && (
            <p className="pt-1.5 text-[11px] font-medium text-red-600">
              {errors.dispute_category}
            </p>
          )}
        </div>

        <Input
          label="Loan ID (optional)"
          placeholder="LN-2026-00491"
          value={form.loan_id}
          error={errors.loan_id}
          disabled={disabled || lockImmutable}
          hint={
            lockImmutable
              ? "Locked after case registration."
              : "Links borrower portal OTP access automatically."
          }
          className="uppercase tracking-[0.02em]"
          onChange={(e) => onChange({ loan_id: e.target.value.toUpperCase() })}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input
          label="Claim amount"
          type="number"
          min="0"
          step="0.01"
          placeholder="250000"
          value={form.claim_amount}
          error={errors.claim_amount}
          disabled={disabled}
          onChange={(e) => onChange({ claim_amount: e.target.value })}
        />

        <Input
          label="Interest rate (%)"
          type="number"
          min="0"
          max="100"
          step="0.01"
          placeholder="14.5"
          value={form.interest_rate}
          error={errors.interest_rate}
          disabled={disabled}
          onChange={(e) => onChange({ interest_rate: e.target.value })}
        />

        <Input
          label="Currency"
          maxLength={3}
          value={form.currency}
          disabled={disabled || lockImmutable}
          className="uppercase"
          onChange={(e) =>
            onChange({ currency: e.target.value.toUpperCase().slice(0, 3) })
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Agreement date"
          type="date"
          value={form.agreement_date}
          disabled={disabled}
          onChange={(e) => onChange({ agreement_date: e.target.value })}
        />

        <Input
          label="Default date"
          type="date"
          value={form.default_date}
          disabled={disabled}
          onChange={(e) => onChange({ default_date: e.target.value })}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Seat of arbitration"
          required
          value={form.seat_of_arbitration}
          error={errors.seat_of_arbitration}
          disabled={disabled}
          onChange={(e) => onChange({ seat_of_arbitration: e.target.value })}
        />

        <Input
          label="Language"
          required
          value={form.language}
          error={errors.language}
          disabled={disabled}
          onChange={(e) => onChange({ language: e.target.value })}
        />
      </div>

      <ClientOrgPicker
        value={form.claimant_org_id}
        error={errors.claimant_org_id}
        lockImmutable={lockImmutable}
        disabled={disabled}
        onChange={(nextOrgId) => onChange({ claimant_org_id: nextOrgId })}
      />

      <div>
        <label
          htmlFor="case-description"
          className="mb-1.5 block text-xs font-medium text-ink"
        >
          Brief summary (optional)
        </label>
        <textarea
          id="case-description"
          rows={3}
          maxLength={5000}
          value={form.description}
          disabled={disabled}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="Outline the dispute context, agreement details, and relief sought..."
          className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/55 outline-none transition-all duration-200 hover:border-ink/25 focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
        />
      </div>
    </div>
  );
}

export function CasePartiesEditor({
  parties,
  onChange,
  errors,
  disabled = false,
}: {
  parties: CaseFormParty[];
  onChange: (next: CaseFormParty[]) => void;
  errors: Record<string, string>;
  disabled?: boolean;
}) {
  function updateParty(index: number, patch: Partial<CaseFormParty>) {
    const next = parties.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item
    );
    onChange(next);
  }

  function removeParty(index: number) {
    if (parties.length <= 1) return;
    onChange(parties.filter((_, idx) => idx !== index));
  }

  return (
    <div className="space-y-4">
      {errors.parties && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50/80 px-3.5 py-2.5 text-xs font-medium text-red-700"
        >
          {errors.parties}
        </p>
      )}

      <div className="space-y-3">
        {parties.map((party, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-border bg-canvas/55 p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Party {idx + 1}
              </span>
              {parties.length > 1 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => removeParty(idx)}
                  aria-label={`Remove party ${idx + 1}`}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:bg-red-50 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 strokeWidth={1.5} className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  Role <span className="text-gold">*</span>
                </label>
                <select
                  value={party.party_role}
                  disabled={disabled}
                  onChange={(e) =>
                    updateParty(idx, {
                      party_role: e.target.value as PartyRole,
                    })
                  }
                  className={SELECT_CLASS}
                >
                  {PARTY_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <Input
                label="Full name"
                required
                placeholder="Individual or entity name"
                value={party.full_name}
                error={errors[`party_${idx}_full_name`]}
                disabled={disabled}
                onChange={(e) =>
                  updateParty(idx, { full_name: e.target.value })
                }
              />

              <Input
                label="Email (optional)"
                type="email"
                placeholder="contact@example.com"
                value={party.email}
                error={errors[`party_${idx}_email`]}
                disabled={disabled}
                onChange={(e) => updateParty(idx, { email: e.target.value })}
              />

              <Input
                label="Phone (optional)"
                type="tel"
                placeholder="+91 98765 43210"
                value={party.phone}
                error={errors[`party_${idx}_phone`]}
                disabled={disabled}
                onChange={(e) => updateParty(idx, { phone: e.target.value })}
              />
            </div>

            <div className="mt-3 space-y-3">
              <Input
                label="Address (optional)"
                placeholder="Street, city, state, PIN"
                value={party.address}
                disabled={disabled}
                onChange={(e) => updateParty(idx, { address: e.target.value })}
              />

              <Checkbox
                checked={party.is_primary}
                disabled={disabled}
                onChange={(e) =>
                  updateParty(idx, { is_primary: e.target.checked })
                }
                label="Primary contact for this role"
              />
            </div>
          </div>
        ))}
      </div>

      {parties.length < 25 && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange([...parties, createEmptyParty("CO_BORROWER")])}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-dashed border-border bg-surface px-4 text-xs font-medium text-ink transition-colors hover:border-gold/60 hover:bg-gold-soft/40 cursor-pointer"
        >
          <Plus strokeWidth={1.5} className="h-3.5 w-3.5 text-gold-hover" />
          <span>Add another party</span>
        </button>
      )}
    </div>
  );
}