"use client";

import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { caseImportsApi } from "@/lib/api/caseImports";
import type {
  CaseImportBatchListParams,
  CaseImportBatchStatus,
  CaseImportRowStatus,
  RowPdfMatchStatus,
} from "@/types/caseImports";

export interface ImportRowListParams {
  validation_status?: CaseImportRowStatus;
  pdf_match_status?: RowPdfMatchStatus;
  limit: number;
  offset: number;
}

export interface MyBulkRequestListParams {
  status?: CaseImportBatchStatus;
  search?: string;
  limit?: number;
  offset?: number;
}

export const importKeys = {
  all: ["case-imports"] as const,
  batches: (params: CaseImportBatchListParams) =>
    [...importKeys.all, "batches", params] as const,
  myRequests: (params: MyBulkRequestListParams) =>
    [...importKeys.all, "my-requests", params] as const,
  archived: (params: { limit: number; offset: number }) =>
    [...importKeys.all, "archived", params] as const,
  batch: (batchId: string) => [...importKeys.all, "batch", batchId] as const,
  rows: (batchId: string, params: ImportRowListParams) =>
    [...importKeys.all, "rows", batchId, params] as const,
  zipReport: (batchId: string) =>
    [...importKeys.all, "zip-report", batchId] as const,
  messages: (batchId: string) =>
    [...importKeys.all, "messages", batchId] as const,
};

export function useImportBatches(
  params: CaseImportBatchListParams,
  enabled = true
) {
  return useQuery({
    queryKey: importKeys.batches(params),
    queryFn: () => caseImportsApi.listBatches(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useMyBulkRequests(
  params: MyBulkRequestListParams = {},
  enabled = true
) {
  return useQuery({
    queryKey: importKeys.myRequests(params),
    queryFn: () => caseImportsApi.listMyRequests(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useArchivedImportBatches(
  params: { limit: number; offset: number },
  enabled = true
) {
  return useQuery({
    queryKey: importKeys.archived(params),
    queryFn: () => caseImportsApi.listArchivedBatches(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useImportBatch(batchId: string, enabled = true) {
  return useQuery({
    queryKey: importKeys.batch(batchId),
    queryFn: () => caseImportsApi.getBatch(batchId),
    enabled: Boolean(enabled && batchId),
  });
}

export function useImportRows(
  batchId: string,
  params: ImportRowListParams,
  enabled = true
) {
  return useQuery({
    queryKey: importKeys.rows(batchId, params),
    queryFn: () => caseImportsApi.listRows(batchId, params),
    enabled: Boolean(enabled && batchId),
    placeholderData: keepPreviousData,
  });
}

export function useZipReport(batchId: string, enabled = true) {
  return useQuery({
    queryKey: importKeys.zipReport(batchId),
    queryFn: () => caseImportsApi.getZipReport(batchId),
    enabled: Boolean(enabled && batchId),
  });
}

export function useBatchMessages(batchId: string, enabled = true) {
  return useQuery({
    queryKey: importKeys.messages(batchId),
    queryFn: () => caseImportsApi.listMessages(batchId),
    enabled: Boolean(enabled && batchId),
  });
}

export function useInvalidateImports() {
  const qc = useQueryClient();
  return (batchId?: string) => {
    void qc.invalidateQueries({ queryKey: importKeys.all });
    if (batchId) {
      void qc.invalidateQueries({ queryKey: importKeys.batch(batchId) });
      void qc.invalidateQueries({ queryKey: importKeys.zipReport(batchId) });
      void qc.invalidateQueries({ queryKey: importKeys.messages(batchId) });
    }
  };
}