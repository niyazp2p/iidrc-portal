import { ArbitratorTrackerDetailClient } from "./ArbitratorTrackerDetailClient";

export const instant = false;

export default async function ArbitratorTrackerDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  return <ArbitratorTrackerDetailClient userId={userId} />;
}