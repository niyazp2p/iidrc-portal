import { ArbitratorDetailClient } from "./ArbitratorDetailClient";

export const instant = false;

export default async function ArbitratorDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  return <ArbitratorDetailClient userId={userId} />;
}