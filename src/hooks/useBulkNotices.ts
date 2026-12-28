"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { bulkNoticesApi } from "@/lib/api/bulkNotices";
import {
  BULK_NOTICE_POLL_INTERVAL_MS,
  isBulkBatchInFlight,
} from "@/lib/bulkNotices";
import type {
  BulkNoticeBatchListParams,
  BulkNoticeConfirmRequest,
  BulkNoticeItemListParams,
  BulkNoticeItemPatchRequest,
  BulkNoticeUploadParams,
} from "@/types/bulknotices";

export const bulkNoticeKeys = {
  all: ["bulk-notices"] as const,
  stages: () => [...bulkNoticeKeys.all, "stages"] as const,
  batches: () => [...bulkNoticeKeys.all, "batches"] as const,
  batchList: (params: BulkNoticeBatchListParams) =>
    [...bulkNoticeKeys.batches(), "list", params] as const,
  batchDetail: (batchId: string) =>
    [...bulkNoticeKeys.batches(), "detail", batchId] as const,
  items: (batchId: string) =>
    [...bulkNoticeKeys.batchDetail(batchId), "items"] as const,
  itemList: (batchId: string, params: BulkNoticeItemListParams) =>
    [...bulkNoticeKeys.items(batchId), params] as const,
};

export function useBulkNoticeStages(enabled = true) {
  return useQuery({
    queryKey: bulkNoticeKeys.stages(),
    queryFn: () => bulkNoticesApi.listStages(),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useBulkNoticeBatches(
  params: BulkNoticeBatchListParams,
  enabled = true
) {
  return useQuery({
    queryKey: bulkNoticeKeys.batchList(params),
    queryFn: () => bulkNoticesApi.listBatches(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useBulkNoticeBatch(batchId: string, enabled = true) {
  return useQuery({
    queryKey: bulkNoticeKeys.batchDetail(batchId),
    queryFn: () => bulkNoticesApi.getBatch(batchId),
    enabled: Boolean(enabled && batchId),
    refetchInterval: (query) =>
      isBulkBatchInFlight(query.state.data?.status)
        ? BULK_NOTICE_POLL_INTERVAL_MS
        : false,
  });
}

export function useBulkNoticeItems(
  batchId: string,
  params: BulkNoticeItemListParams,
  enabled = true,
  pollWhileInFlight = false
) {
  return useQuery({
    queryKey: bulkNoticeKeys.itemList(batchId, params),
    queryFn: () => bulkNoticesApi.listItems(batchId, params),
    enabled: Boolean(enabled && batchId),
    placeholderData: keepPreviousData,
    refetchInterval: pollWhileInFlight ? BULK_NOTICE_POLL_INTERVAL_MS : false,
  });
}

export function useUploadBulkNoticePdf() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: BulkNoticeUploadParams) =>
      bulkNoticesApi.uploadMasterPdf(params),
    onSuccess: (batch) => {
      qc.setQueryData(bulkNoticeKeys.batchDetail(batch.id), batch);
      void qc.invalidateQueries({ queryKey: bulkNoticeKeys.batches() });
    },
  });
}

export function usePatchBulkNoticeItem(batchId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      itemId,
      payload,
    }: {
      itemId: string;
      payload: BulkNoticeItemPatchRequest;
    }) => bulkNoticesApi.patchItem(batchId, itemId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: bulkNoticeKeys.batchDetail(batchId),
      });
      void qc.invalidateQueries({
        queryKey: bulkNoticeKeys.items(batchId),
      });
      void qc.invalidateQueries({
        queryKey: bulkNoticeKeys.batches(),
      });
    },
  });
}

export function useConfirmBulkNoticeBatch(batchId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: BulkNoticeConfirmRequest) =>
      bulkNoticesApi.confirmBatch(batchId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: bulkNoticeKeys.batchDetail(batchId),
      });
      void qc.invalidateQueries({
        queryKey: bulkNoticeKeys.items(batchId),
      });
      void qc.invalidateQueries({
        queryKey: bulkNoticeKeys.batches(),
      });
    },
  });
}

export function useInvalidateBulkNotices() {
  const qc = useQueryClient();
  return {
    invalidateAll: () =>
      qc.invalidateQueries({ queryKey: bulkNoticeKeys.all }),
    invalidateBatches: () =>
      qc.invalidateQueries({ queryKey: bulkNoticeKeys.batches() }),
    invalidateBatch: (batchId: string) =>
      qc.invalidateQueries({ queryKey: bulkNoticeKeys.batchDetail(batchId) }),
    invalidateItems: (batchId: string) =>
      qc.invalidateQueries({ queryKey: bulkNoticeKeys.items(batchId) }),
  };
}