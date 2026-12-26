"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { vendorsApi } from "@/lib/api/vendors";
import type { VendorListParams } from "@/types/vendors";

export const vendorKeys = {
  all: ["vendors"] as const,
  lists: () => [...vendorKeys.all, "list"] as const,
  list: (params: VendorListParams) => [...vendorKeys.lists(), params] as const,
  details: () => [...vendorKeys.all, "detail"] as const,
  detail: (vendorId: string) => [...vendorKeys.details(), vendorId] as const,
  caseDispatches: (caseId: string) =>
    ["cases", caseId, "courier-dispatches"] as const,
  caseNotices: (caseId: string) => ["cases", caseId, "notices"] as const,
};

export function useVendorsList(params: VendorListParams, enabled = true) {
  return useQuery({
    queryKey: vendorKeys.list(params),
    queryFn: () => vendorsApi.list(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useVendorDetail(vendorId: string, enabled = true) {
  return useQuery({
    queryKey: vendorKeys.detail(vendorId),
    queryFn: () => vendorsApi.get(vendorId),
    enabled: Boolean(enabled && vendorId),
  });
}

export function useCaseCourierDispatches(caseId: string, enabled = true) {
  return useQuery({
    queryKey: vendorKeys.caseDispatches(caseId),
    queryFn: () => vendorsApi.listCaseDispatches(caseId),
    enabled: Boolean(enabled && caseId),
  });
}

export function useCaseNotices(caseId: string, enabled = true) {
  return useQuery({
    queryKey: vendorKeys.caseNotices(caseId),
    queryFn: () => vendorsApi.listCaseNotices(caseId),
    enabled: Boolean(enabled && caseId),
  });
}

export function useInvalidateVendors() {
  const qc = useQueryClient();
  return (vendorId?: string) => {
    void qc.invalidateQueries({ queryKey: vendorKeys.lists() });
    if (vendorId) {
      void qc.invalidateQueries({ queryKey: vendorKeys.detail(vendorId) });
    }
  };
}