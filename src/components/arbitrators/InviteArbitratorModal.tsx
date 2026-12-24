"use client";

import { useEffect, useState } from "react";
import { Check, Search } from "lucide-react";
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

  function handleSelectArbitrator(arb: ArbitratorItem) {
    setArbitratorId(arb.user_id);
    setSelectedArbitrator(arb);
    if (fieldErrors.arbitratorId) {
      setFieldErrors((prev) => ({ ...prev, arbitratorId: "" }));
    }

    // Prefer the active expertise filter or panelist's first recorded tag
    const preferredTag =
      (expertiseFilter && arb.expertise_tags.includes(expertiseFilter)
        ? expertiseFilter
        : arb.expertise_tags[0]) ??
      defaultExpertise ??
      "";
    setExpertiseMatched(preferredTag.slice(0, 100));
  }

  async function handleSubmit() {
    const errs: Record<string, string> = {};
    if (!isValidUuid(arbitratorId)) {
      errs.arbitratorId = manualMode
        ? "Enter a valid arbitrator user UUID."
        : "Select an empanelled arbitrator from the list.";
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

  return (
    <Modal
      open={open}
      onClose={status === "loading" ? () => {} : onClose}
      title="Invite arbitrator"
      subtitle="Send an invitation to an empanelled neutral. They must sign a Section 12(1) declaration before the Case Vault unlocks."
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
            loadingText="Sending invite..."
            successText="Invited"
            onClick={() => void handleSubmit()}
          >
            Send invitation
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

        {!manualMode && canBrowseArbitrators ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-ink">
                Select arbitrator <span className="text-gold">*</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setManualMode(true);
                  setFieldErrors((prev) => ({ ...prev, arbitratorId: "" }));
                }}
                className="text-[11px] font-medium text-ink-muted underline decoration-border underline-offset-4 transition-colors hover:text-ink cursor-pointer"
              >
                Enter UUID manually
              </button>
            </div>

            <div className="relative">
              <Search
                strokeWidth={1.5}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="search"
                value={searchInput}
                disabled={status !== "idle"}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, panel ID, Bar No., or city"
                className="h-10 w-full rounded-xl border border-border bg-canvas pl-8.5 pr-3 text-xs text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-gold focus:bg-surface"
              />
            </div>

            {/* Expertise tag filter pills */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setExpertiseFilter("")}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors cursor-pointer",
                  expertiseFilter === ""
                    ? "border-gold/40 bg-gold-soft text-ink"
                    : "border-border bg-surface text-ink-muted hover:text-ink"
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
                      "rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors cursor-pointer",
                      active
                        ? "border-gold/40 bg-gold-soft text-ink"
                        : "border-border bg-surface text-ink-muted hover:text-ink"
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
                "max-h-[240px] divide-y divide-border/80 overflow-y-auto rounded-xl border bg-canvas/40 transition-opacity",
                fieldErrors.arbitratorId ? "border-red-300" : "border-border",
                arbFetching && "opacity-75"
              )}
            >
              {arbLoading ? (
                <div className="space-y-2 p-3">
                  <Skeleton className="h-14 w-full rounded-lg" />
                  <Skeleton className="h-14 w-full rounded-lg" />
                </div>
              ) : arbError ? (
                <div className="p-4 text-center text-xs text-ink-muted">
                  Could not load panel directory. Switch to manual UUID entry.
                </div>
              ) : arbitrators.length === 0 ? (
                <div className="p-5 text-center text-xs text-ink-muted">
                  {expertiseFilter || debouncedSearch
                    ? "No active empanelled arbitrators match this filter."
                    : "No active empanelled arbitrators found yet."}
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
                    `Cap ${arb.max_active_cases}`,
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
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111214] text-[10px] font-semibold text-[#F5F4F0]">
                          {getInitials(arb.full_name)}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-medium text-ink">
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
                              {arb.expertise_tags.slice(0, 3).map((tag) => (
                                <Badge key={tag} variant="neutral" size="sm">
                                  {tag}
                                </Badge>
                              ))}
                              {arb.expertise_tags.length > 3 && (
                                <Badge variant="neutral" size="sm">
                                  +{arb.expertise_tags.length - 3}
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <span
                        className={cn(
                          "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                          selected
                            ? "border-gold bg-gold text-white"
                            : "border-border bg-surface text-transparent"
                        )}
                      >
                        <Check strokeWidth={2.2} className="h-2.5 w-2.5" />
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

            {selectedArbitrator &&
              selectedArbitrator.user_status !== "ACTIVE" && (
                <AlertBanner
                  variant="warning"
                  message={`${selectedArbitrator.full_name}'s login account is currently ${selectedArbitrator.user_status}. Confirm account status before expecting a response.`}
                />
              )}
          </div>
        ) : (
          <div className="space-y-1.5">
            {canBrowseArbitrators && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setManualMode(false)}
                  className="text-[11px] font-medium text-gold-hover underline decoration-gold/60 underline-offset-4 cursor-pointer"
                >
                  Browse active panel
                </button>
              </div>
            )}
            <Input
              label="Arbitrator user ID"
              required
              placeholder="Paste arbitrator account UUID (users.id)"
              value={arbitratorId}
              error={fieldErrors.arbitratorId}
              disabled={status !== "idle"}
              hint="Use the arbitrator's account UUID (users.id), not profile_id."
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

        <Input
          label="Expertise matched (optional)"
          maxLength={100}
          placeholder="e.g., NBFC Loans"
          value={expertiseMatched}
          error={fieldErrors.expertiseMatched}
          disabled={status !== "idle"}
          onChange={(e) => setExpertiseMatched(e.target.value)}
        />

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
            placeholder="Brief note explaining selection rationale or conflict check reminder..."
            className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/55 outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
          />
        </div>
      </div>
    </Modal>
  );
}