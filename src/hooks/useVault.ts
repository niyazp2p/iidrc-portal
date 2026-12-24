"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { parseApiError } from "@/lib/api/errors";
import { vaultApi } from "@/lib/api/vault";
import { workflowKeys } from "./useWorkflow";

export const vaultKeys = {
  all: ["vault"] as const,
  overview: (caseId: string) => [...vaultKeys.all, caseId] as const,
};

export function useVaultOverview(caseId: string, enabled = true) {
  return useQuery({
    queryKey: vaultKeys.overview(caseId),
    enabled: Boolean(enabled && caseId),
    queryFn: () => vaultApi.listVault(caseId),
    retry: (failureCount, error) => {
      const apiErr = parseApiError(error);
      if (apiErr.status >= 400 && apiErr.status < 500) return false;
      return failureCount < 1;
    },
  });
}

export function useInvalidateVault() {
  const qc = useQueryClient();
  return (caseId: string) => {
    void qc.invalidateQueries({ queryKey: vaultKeys.overview(caseId) });
    void qc.invalidateQueries({ queryKey: workflowKeys.case(caseId) });
  };
}