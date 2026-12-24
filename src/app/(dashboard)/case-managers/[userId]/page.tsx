import { CaseManagerDetailClient } from "./CaseManagerDetailClient";

export const instant = false;

export default async function CaseManagerDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  return <CaseManagerDetailClient userId={userId} />;
}