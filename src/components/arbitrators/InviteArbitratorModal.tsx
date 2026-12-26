"use client";

import { useEffect, useState } from "react";
import {
  Check,
  MapPin,
  RotateCcw,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Input,
  Skeleton,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { EmpanelmentBadge } from "@/components/platform-users/EmpanelmentBadge";
import { useInvalidateArbitrators } from "@/hooks/useArbitrators";
import { useArbitratorsList } from "@/hooks/usePlatformUsers";
import { arbitratorsApi } from "@/lib/api/arbitrators";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/cases";
import { getInitials } from "@/lib/navigation";
import { ARBITRATOR_EXPERTISE_PRESETS } from "@/lib/platformUsers";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { ArbitratorAssignmentResponse } from "@/types/arbitrators";
import type { ArbitratorItem } from "@/types/platformUsers";

export interface InviteArbitratorModalProps {
  open: boolean;
  caseId: string;
  /** Optional case category used to pre-fill expertise_matched if no tag matches directly. */
  defaultExpertise?: string | null;
  onClose: () => void;
  onInvited?: (assignment: ArbitratorAssignmentResponse) => void;
}

function getShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return fullName.trim();
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

export function InviteArbitratorModal({
  open,
  caseId,
  defaultExpertise = null,
  onClose,
  onInvited,
}: InviteArbitratorModalProps) {
  const canBrowseArbitrators = useAuthStore((s) =>
    s.hasPermission("users:arbitrators:manage")
  );
  const invalidateArbitrators = useInvalidateArbitrators();

  const [manualMode, setManualMode] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [expertiseFilter, setExpertiseFilter] = useState("");

  const [arbitratorId, setArbitratorId] = useState("");
  const [selectedArbitrator, setSelectedArbitrator] =
    useState<ArbitratorItem | null>(null);
  const [expertiseMatched, setExpertiseMatched] = useState("");
  const [reason, setReason] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [status, setStatus] = useState<ButtonStatus>("idle");

  useEffect(() => {
    if (!open) return;

    const exactPresetMatch = defaultExpertise
      ? ARBITRATOR_EXPERTISE_PRESETS.find(
          (p) => p.toLowerCase() === defaultExpertise.toLowerCase()
        ) ?? ""
      : "";

    setManualMode(!canBrowseArbitrators);
    setSearchInput("");
    setDebouncedSearch("");
    setExpertiseFilter(exactPresetMatch);
    setArbitratorId("");
    setSelectedArbitrator(null);
    setExpertiseMatched(defaultExpertise ? defaultExpertise.slice(0, 100) : "");
    setReason("");
    setFieldErrors({});
    setApiError(null);
    setStatus("idle");
  }, [open, canBrowseArbitrators, defaultExpertise]);

  useEffect(() => {
    if (!open || manualMode || !canBrowseArbitrators) return;
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput, open, manualMode, canBrowseArbitrators]);

  const {
    data: arbList,
    isLoading: arbLoading,
    isFetching: arbFetching,
    error: arbError,
    refetch: refetchArbs,
  } = useArbitratorsList(
    {
      search: debouncedSearch || undefined,
      expertise_tag: expertiseFilter || undefined,
      empanelment_status: "ACTIVE",
      is_active: true,
      limit: 50,
      offset: 0,
    },
    open && canBrowseArbitrators && !manualMode
  );

  const arbitrators = arbList?.items ?? [];
  const totalArbs = arbList?.total ?? arbitrators.length;
  const hasFilters = Boolean(searchInput.trim() || expertiseFilter);

  function handleSelectArbitrator(arb: ArbitratorItem) {
    setArbitratorId(arb.user_id);
    setSelectedArbitrator(arb);
    if (fieldErrors.arbitratorId) {
      setFieldErrors((prev) => ({ ...prev, arbitratorId: "" }));
    }

    const preferredTag =
      (expertiseFilter && arb.expertise_tags.includes(expertiseFilter)
        ? expertiseFilter
        : arb.expertise_tags[0]) ??
      defaultExpertise ??
      "";
    setExpertiseMatched(preferredTag.slice(0, 100));
  }

  function handleClearSelection() {
    setSelectedArbitrator(null);
    setArbitratorId("");
    setFieldErrors((prev) => ({ ...prev, arbitratorId: "" }));
  }

  function handleResetFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setExpertiseFilter("");
  }

  async function handleSubmit() {
    const errs: Record<string, string> = {};
    if (!isValidUuid(arbitratorId)) {
      errs.arbitratorId = manualMode
        ? "Please enter a valid arbitrator account ID."
        : "Please choose an arbitrator from the panel directory.";
    }
    if (expertiseMatched.trim().length > 100) {
      errs.expertiseMatched = "Keep expertise matched within 100 characters.";
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setApiError(null);
    setStatus("loading");

    try {
      const assignment = await arbitratorsApi.invite(caseId, {
        arbitrator_user_id: arbitratorId.trim(),
        expertise_matched: expertiseMatched.trim() || null,
        reason: reason.trim() || null,
      });
      invalidateArbitrators(caseId);
      setStatus("success");
      onInvited?.(assignment);
      setTimeout(onClose, 280);
    } catch (err) {
      setStatus("idle");
      setApiError(parseApiError(err));
    }
  }

  const suggestedTags = selectedArbitrator?.expertise_tags.length
    ? selectedArbitrator.expertise_tags
    : [];

  const submitLabel = selectedArbitrator
    ? `Invite ${getShortName(selectedArbitrator.full_name)}`
    : "Send invitation";

  return (
    <Modal
      open={open}
      onClose={status === "loading" ? () => {} : onClose}
      title="Invite arbitrator"
      subtitle="Choose an empanelled neutral for this case. Full Case Vault access stays locked until they sign their Section 12(1) declaration."
      size="lg"
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            disabled={status === "loading"}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            status={status}
            disabled={!arbitratorId.trim()}
            loadingText="Sending invite…"
            successText="Invitation sent"
            onClick={() => void handleSubmit()}
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {apiError && (
          <AlertBanner
            variant={apiError.status === 409 ? "warning" : "error"}
            title={
              apiError.status === 409
                ? "Active assignment exists"
                : "Could not send invitation"
            }
            message={apiError.message}
            requestId={apiError.status >= 500 ? apiError.requestId : null}
          />
        )}

        {/* 1. Arbitrator Selection */}
        {selectedArbitrator && !manualMode ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">
                Selected arbitrator
              </span>
              <button
                type="button"
                disabled={status !== "idle"}
                onClick={handleClearSelection}
                className="text-xs font-medium text-gold-hover underline decoration-gold/50 underline-offset-4 transition-colors hover:text-ink disabled:opacity-50 cursor-pointer"
              >
                Change arbitrator
              </button>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-gold/45 bg-gold-soft/45 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#111214] text-xs font-semibold text-white">
                {getInitials(selectedArbitrator.full_name)}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-ink">
                    {selectedArbitrator.full_name}
                  </p>
                  {selectedArbitrator.staff_code && (
                    <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted">
                      {selectedArbitrator.staff_code}
                    </span>
                  )}
                  <EmpanelmentBadge status={selectedArbitrator.empanelment_status} />
                </div>

                <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-ink-muted">
                  {(selectedArbitrator.city || selectedArbitrator.state) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin strokeWidth={1.6} className="h-3 w-3" />
                      {[selectedArbitrator.city, selectedArbitrator.state]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  )}
                  {selectedArbitrator.years_experience !== null &&
                    selectedArbitrator.years_experience !== undefined && (
                      <span>{selectedArbitrator.years_experience} yrs exp</span>
                    )}
                  <span>Max {selectedArbitrator.max_active_cases} active cases</span>
                </p>
              </div>

              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold text-white">
                <UserCheck strokeWidth={2} className="h-3.5 w-3.5" />
              </span>
            </div>

            {selectedArbitrator.user_status !== "ACTIVE" && (
              <AlertBanner
                variant="warning"
                message={`${selectedArbitrator.full_name}'s login account is currently ${selectedArbitrator.user_status}. Confirm their account status before expecting a response.`}
              />
            )}
          </div>
        ) : !manualMode && canBrowseArbitrators ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">
                Choose from active panel <span className="text-gold">*</span>
              </span>
              {!arbLoading && !arbError && (
                <span className="tabular-nums text-[11px] text-ink-muted">
                  {totalArbs} {totalArbs === 1 ? "arbitrator" : "arbitrators"}
                </span>
              )}
            </div>

            {/* Search input */}
            <div className="relative">
              <Search
                strokeWidth={1.6}
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="text"
                value={searchInput}
                disabled={status !== "idle"}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, panel code (e.g. IIDRC-ARB), or city…"
                className="h-10.5 w-full rounded-xl border border-border bg-canvas pl-10 pr-9 text-xs font-medium text-ink placeholder:font-normal placeholder:text-ink-muted/65 outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setDebouncedSearch("");
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-border/60 hover:text-ink cursor-pointer"
                >
                  <X strokeWidth={1.75} className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Expertise tag filter pills */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setExpertiseFilter("")}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer",
                  expertiseFilter === ""
                    ? "border-gold/50 bg-gold-soft text-ink"
                    : "border-border bg-surface text-ink-muted hover:border-ink/25 hover:text-ink"
                )}
              >
                All expertise
              </button>
              {ARBITRATOR_EXPERTISE_PRESETS.map((tag) => {
                const active = expertiseFilter === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setExpertiseFilter(active ? "" : tag)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer",
                      active
                        ? "border-gold/50 bg-gold-soft text-ink"
                        : "border-border bg-surface text-ink-muted hover:border-ink/25 hover:text-ink"
                    )}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            {/* Results list */}
            <div
              data-lenis-prevent
              className={cn(
                "max-h-[250px] divide-y divide-border/80 overflow-y-auto rounded-xl border bg-canvas/40 transition-opacity",
                fieldErrors.arbitratorId ? "border-red-300" : "border-border",
                arbFetching && "opacity-75"
              )}
            >
              {arbLoading ? (
                <div className="space-y-2 p-3">
                  <Skeleton className="h-14 w-full rounded-lg" />
                  <Skeleton className="h-14 w-full rounded-lg" />
                  <Skeleton className="h-14 w-full rounded-lg" />
                </div>
              ) : arbError ? (
                <div className="space-y-2.5 p-5 text-center text-xs text-ink-muted">
                  <p>Could not load the panel directory right now.</p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => void refetchArbs()}
                      className="inline-flex items-center gap-1 font-semibold text-ink underline underline-offset-4 hover:text-gold-hover cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualMode(true)}
                      className="font-medium text-ink-muted underline underline-offset-4 hover:text-ink cursor-pointer"
                    >
                      Enter ID manually
                    </button>
                  </div>
                </div>
              ) : arbitrators.length === 0 ? (
                <div className="space-y-2 p-6 text-center text-xs text-ink-muted">
                  <p>
                    {hasFilters
                      ? "No active arbitrators match your search or filter."
                      : "No active empanelled arbitrators found yet."}
                  </p>
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="inline-flex items-center gap-1 font-semibold text-gold-hover underline underline-offset-4 hover:text-ink cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset filters
                    </button>
                  )}
                </div>
              ) : (
                arbitrators.map((arb) => {
                  const selected = arbitratorId === arb.user_id;
                  const metaParts = [
                    [arb.city, arb.state].filter(Boolean).join(", "),
                    arb.years_experience !== null &&
                    arb.years_experience !== undefined
                      ? `${arb.years_experience} yrs exp`
                      : null,
                    `Max ${arb.max_active_cases}`,
                  ].filter(Boolean);

                  return (
                    <button
                      key={arb.user_id}
                      type="button"
                      disabled={status !== "idle"}
                      onClick={() => handleSelectArbitrator(arb)}
                      className={cn(
                        "flex w-full items-start justify-between gap-3 px-3.5 py-3 text-left text-xs transition-colors cursor-pointer",
                        selected ? "bg-gold-soft/75" : "hover:bg-surface"
                      )}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className="mt-0.5 flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full bg-[#111214] text-[10.5px] font-semibold text-white">
                          {getInitials(arb.full_name)}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-semibold text-ink">
                              {arb.full_name}
                            </span>
                            {arb.staff_code && (
                              <span className="font-mono text-[10px] text-ink-muted">
                                {arb.staff_code}
                              </span>
                            )}
                            <EmpanelmentBadge status={arb.empanelment_status} />
                          </div>

                          {metaParts.length > 0 && (
                            <p className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
                              {metaParts.join(" · ")}
                            </p>
                          )}

                          {arb.expertise_tags.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {arb.expertise_tags.slice(0, 4).map((tag) => (
                                <Badge key={tag} variant="neutral" size="sm">
                                  {tag}
                                </Badge>
                              ))}
                              {arb.expertise_tags.length > 4 && (
                                <Badge variant="neutral" size="sm">
                                  +{arb.expertise_tags.length - 4}
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <span
                        className={cn(
                          "mt-1.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-colors",
                          selected
                            ? "border-gold bg-gold text-white"
                            : "border-border bg-surface text-transparent"
                        )}
                      >
                        <Check strokeWidth={2.4} className="h-2.5 w-2.5" />
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {fieldErrors.arbitratorId && (
              <p role="alert" className="text-[11px] font-medium text-red-600">
                {fieldErrors.arbitratorId}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {!canBrowseArbitrators && (
              <AlertBanner
                variant="info"
                message="Your role cannot browse the arbitrator directory. Paste the arbitrator's account ID below, or ask an Admin to grant directory access."
              />
            )}
            {canBrowseArbitrators && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setManualMode(false)}
                  className="text-xs font-medium text-gold-hover underline decoration-gold/60 underline-offset-4 cursor-pointer"
                >
                  Back to panel directory
                </button>
              </div>
            )}
            <Input
              label="Arbitrator account ID"
              required
              placeholder="Paste the arbitrator's account ID"
              value={arbitratorId}
              error={fieldErrors.arbitratorId}
              disabled={status !== "idle"}
              className="font-mono text-xs"
              onChange={(e) => {
                setArbitratorId(e.target.value);
                if (fieldErrors.arbitratorId) {
                  setFieldErrors((prev) => ({ ...prev, arbitratorId: "" }));
                }
              }}
            />
          </div>
        )}

        {/* 2. Expertise Matched */}
        <div className="space-y-2">
          <Input
            label="Primary expertise matched (optional)"
            maxLength={100}
            placeholder="e.g., NBFC Loans"
            value={expertiseMatched}
            error={fieldErrors.expertiseMatched}
            disabled={status !== "idle"}
            onChange={(e) => setExpertiseMatched(e.target.value)}
          />
          {suggestedTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10.5px] font-medium text-ink-muted">
                Quick pick:
              </span>
              {suggestedTags.map((tag) => {
                const active = expertiseMatched === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    disabled={status !== "idle"}
                    onClick={() => setExpertiseMatched(tag.slice(0, 100))}
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors cursor-pointer",
                      active
                        ? "border-gold/50 bg-gold-soft text-ink"
                        : "border-border bg-canvas text-ink-muted hover:text-ink"
                    )}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 3. Invitation Note */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <label htmlFor="invite-arb-reason" className="font-medium text-ink">
              Invitation note (optional)
            </label>
            <span className="tabular-nums text-[10px] text-ink-muted">
              {reason.length} / 1000
            </span>
          </div>
          <textarea
            id="invite-arb-reason"
            rows={3}
            maxLength={1000}
            value={reason}
            disabled={status !== "idle"}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Brief note explaining selection rationale or conflict check reminder…"
            className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
          />
        </div>
      </div>
    </Modal>
  );
}