"use client";

import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { caseManagersApi } from "@/lib/api/caseManagers";
import type {
  CaseManagerCasesParams,
  CaseManagerListParams,
} from "@/types/caseManagers";

export const caseManagerKeys = {
  all: ["case-managers"] as const,
  lists: () => [...caseManagerKeys.all, "list"] as const,
  list: (params: CaseManagerListParams) =>
    [...caseManagerKeys.lists(), params] as const,
  monitoring: () => [...caseManagerKeys.all, "team-monitoring"] as const,
  details: () => [...caseManagerKeys.all, "detail"] as const,
  detail: (userId: string) => [...caseManagerKeys.details(), userId] as const,
  cases: (userId: string, params: CaseManagerCasesParams) =>
    [...caseManagerKeys.detail(userId), "cases", params] as const,
  myDashboard: () => [...caseManagerKeys.all, "me-dashboard"] as const,
};

export function useCaseManagersList(
  params: CaseManagerListParams,
  enabled = true
) {
  return useQuery({
    queryKey: caseManagerKeys.list(params),
    queryFn: () => caseManagersApi.list(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useTeamMonitoring(enabled = true) {
  return useQuery({
    queryKey: caseManagerKeys.monitoring(),
    queryFn: () => caseManagersApi.getTeamMonitoring(),
    enabled,
  });
}

export function useCaseManagerDetail(userId: string, enabled = true) {
  return useQuery({
    queryKey: caseManagerKeys.detail(userId),
    queryFn: () => caseManagersApi.getDetail(userId),
    enabled: Boolean(enabled && userId),
  });
}

export function useCaseManagerCases(
  userId: string,
  params: CaseManagerCasesParams,
  enabled = true
) {
  return useQuery({
    queryKey: caseManagerKeys.cases(userId, params),
    queryFn: () => caseManagersApi.listCases(userId, params),
    enabled: Boolean(enabled && userId),
    placeholderData: keepPreviousData,
  });
}

export function useMyCaseManagerDashboard(enabled = true) {
  return useQuery({
    queryKey: caseManagerKeys.myDashboard(),
    queryFn: () => caseManagersApi.getMyDashboard(),
    enabled,
  });
}

export function useInvalidateCaseManagers() {
  const qc = useQueryClient();
  return (userId?: string) => {
    void qc.invalidateQueries({ queryKey: caseManagerKeys.lists() });
    void qc.invalidateQueries({ queryKey: caseManagerKeys.monitoring() });
    void qc.invalidateQueries({ queryKey: caseManagerKeys.myDashboard() });
    if (userId) {
      void qc.invalidateQueries({ queryKey: caseManagerKeys.detail(userId) });
    }
  };
}