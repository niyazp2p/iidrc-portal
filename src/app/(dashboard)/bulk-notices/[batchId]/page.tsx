import { BulkNoticeBatchDetailClient } from "./BulkNoticeBatchDetailClient";

export const instant = false;

export default async function BulkNoticeBatchDetailPage({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  const { batchId } = await params;
  return <BulkNoticeBatchDetailClient batchId={batchId} />;
}