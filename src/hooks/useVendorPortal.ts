"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  vendorPortalApi,
  type VendorDispatchListParams,
} from "@/lib/api/vendorPortal";

export const vendorPortalKeys = {
  all: ["vendor-portal"] as const,
  lists: () => [...vendorPortalKeys.all, "dispatches"] as const,
  list: (params: VendorDispatchListParams) =>
    [...vendorPortalKeys.lists(), params] as const,
  detail: (dispatchId: string) =>
    [...vendorPortalKeys.all, "dispatch", dispatchId] as const,
};

export function useVendorDispatches(
  params: VendorDispatchListParams,
  enabled = true
) {
  return useQuery({
    queryKey: vendorPortalKeys.list(params),
    queryFn: () => vendorPortalApi.listDispatches(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useVendorDispatchDetail(dispatchId: string, enabled = true) {
  return useQuery({
    queryKey: vendorPortalKeys.detail(dispatchId),
    queryFn: () => vendorPortalApi.getDispatch(dispatchId),
    enabled: Boolean(enabled && dispatchId),
  });
}

export function useInvalidateVendorPortal() {
  const qc = useQueryClient();
  return (dispatchId?: string) => {
    void qc.invalidateQueries({ queryKey: vendorPortalKeys.lists() });
    if (dispatchId) {
      void qc.invalidateQueries({
        queryKey: vendorPortalKeys.detail(dispatchId),
      });
    }
  };
}