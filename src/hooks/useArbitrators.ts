"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { arbitratorsApi } from "@/lib/api/arbitrators";
import { parseApiError } from "@/lib/api/errors";
import type {
  ArbitratorWorkloadParams,
  NeutralityDeclarationResponse,
} from "@/types/arbitrators";

export const arbitratorKeys = {
  all: ["arbitrators"] as const,
  caseScope: (caseId: string) =>
    [...arbitratorKeys.all, "case", caseId] as const,
  declaration: (caseId: string) =>
    [...arbitratorKeys.caseScope(caseId), "declaration"] as const,
  workloads: () => [...arbitratorKeys.all, "workload"] as const,
  workload: (params: ArbitratorWorkloadParams) =>
    [...arbitratorKeys.workloads(), params] as const,
  assignments: (userId: string) =>
    [...arbitratorKeys.all, "assignments", userId] as const,
};

export function useDeclaration(caseId: string, enabled = true) {
  return useQuery<NeutralityDeclarationResponse | null>({
    queryKey: arbitratorKeys.declaration(caseId),
    enabled: Boolean(enabled && caseId),
    queryFn: async () => {
      try {
        return await arbitratorsApi.getDeclaration(caseId);
      } catch (err) {
        const apiErr = parseApiError(err);
        if (apiErr.status === 404) {
          return null;
        }
        throw apiErr;
      }
    },
    retry: (failureCount, error) => {
      const apiErr = parseApiError(error);
      if (apiErr.status >= 400 && apiErr.status < 500) return false;
      return failureCount < 1;
    },
  });
}

export function useArbitratorWorkload(
  params: ArbitratorWorkloadParams,
  enabled = true
) {
  return useQuery({
    queryKey: arbitratorKeys.workload(params),
    queryFn: () => arbitratorsApi.getWorkload(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useArbitratorAssignments(userId: string, enabled = true) {
  return useQuery({
    queryKey: arbitratorKeys.assignments(userId),
    queryFn: () => arbitratorsApi.listAssignments(userId),
    enabled: Boolean(enabled && userId),
  });
}

export function useInvalidateArbitrators() {
  const qc = useQueryClient();
  return (caseId?: string) => {
    void qc.invalidateQueries({ queryKey: arbitratorKeys.workloads() });
    if (caseId) {
      void qc.invalidateQueries({ queryKey: arbitratorKeys.caseScope(caseId) });
    } else {
      void qc.invalidateQueries({ queryKey: arbitratorKeys.all });
    }
  };
}