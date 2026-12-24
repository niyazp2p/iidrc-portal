"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { casesApi } from "@/lib/api/cases";
import type { CaseListParams } from "@/types/cases";

export const caseKeys = {
  all: ["cases"] as const,
  lists: () => [...caseKeys.all, "list"] as const,
  list: (params: CaseListParams) => [...caseKeys.lists(), params] as const,
  reviewQueues: () => [...caseKeys.all, "review-queue"] as const,
  reviewQueue: (params: { limit: number; offset: number }) =>
    [...caseKeys.reviewQueues(), params] as const,
  details: () => [...caseKeys.all, "detail"] as const,
  detail: (caseId: string) => [...caseKeys.details(), caseId] as const,
  assignmentHistory: (caseId: string) =>
    [...caseKeys.detail(caseId), "assignment-history"] as const,
};

export function useCasesList(params: CaseListParams, enabled = true) {
  return useQuery({
    queryKey: caseKeys.list(params),
    queryFn: () => casesApi.listCases(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useReviewQueue(
  params: { limit: number; offset: number },
  enabled = true
) {
  return useQuery({
    queryKey: caseKeys.reviewQueue(params),
    queryFn: () => casesApi.listReviewQueue(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useCaseDetail(caseId: string, enabled = true) {
  return useQuery({
    queryKey: caseKeys.detail(caseId),
    queryFn: () => casesApi.getCase(caseId),
    enabled: Boolean(enabled && caseId),
  });
}

export function useAssignmentHistory(caseId: string, enabled = true) {
  return useQuery({
    queryKey: caseKeys.assignmentHistory(caseId),
    queryFn: () => casesApi.getAssignmentHistory(caseId),
    enabled: Boolean(enabled && caseId),
  });
}

export function useInvalidateCases() {
  const qc = useQueryClient();
  return (caseId?: string) => {
    void qc.invalidateQueries({ queryKey: caseKeys.lists() });
    void qc.invalidateQueries({ queryKey: caseKeys.reviewQueues() });
    if (caseId) {
      void qc.invalidateQueries({ queryKey: caseKeys.detail(caseId) });
      void qc.invalidateQueries({
        queryKey: caseKeys.assignmentHistory(caseId),
      });
    }
  };
}