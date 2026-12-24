"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { parseApiError } from "@/lib/api/errors";
import { workflowApi } from "@/lib/api/workflow";
import { caseKeys } from "./useCases";
import type { WorkflowOverviewResponse } from "@/types/workflow";

export const workflowKeys = {
  all: ["workflow"] as const,
  case: (caseId: string) => [...workflowKeys.all, caseId] as const,
};

export function useWorkflow(caseId: string, enabled = true) {
  return useQuery<WorkflowOverviewResponse | null>({
    queryKey: workflowKeys.case(caseId),
    enabled: Boolean(enabled && caseId),
    queryFn: async () => {
      try {
        return await workflowApi.getOverview(caseId);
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

export function useInvalidateWorkflow() {
  const qc = useQueryClient();
  return (caseId: string) => {
    void qc.invalidateQueries({ queryKey: workflowKeys.case(caseId) });
    void qc.invalidateQueries({ queryKey: caseKeys.detail(caseId) });
    void qc.invalidateQueries({ queryKey: caseKeys.lists() });
  };
}