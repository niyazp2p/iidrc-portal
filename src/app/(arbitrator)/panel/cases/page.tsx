import { ArbitratorCaseClient } from "./ArbitratorCaseClient";

export const instant = false;

export default async function ArbitratorCasePage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = await params;
  return <ArbitratorCaseClient caseId={caseId} />;
}