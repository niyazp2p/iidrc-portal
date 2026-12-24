"use client";

import type { ReactNode } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { PortalShell } from "@/components/layout/PortalShell";

export default function ArbitratorLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AuthGuard allowedRoles={["ARBITRATOR"]}>
      <PortalShell homeHref="/panel" portalLabel="Neutral Panel">
        {children}
      </PortalShell>
    </AuthGuard>
  );
}