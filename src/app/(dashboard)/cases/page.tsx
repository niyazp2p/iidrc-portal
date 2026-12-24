import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { CasesListClient } from "./CasesListClient";

export const instant = false;

export default function CasesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-4 w-64 max-w-full" />
          </div>
          <Skeleton className="h-96 w-full rounded-2xl border border-border" />
        </div>
      }
    >
      <CasesListClient />
    </Suspense>
  );
}