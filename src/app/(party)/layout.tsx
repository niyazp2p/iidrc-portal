"use client";

import type { ReactNode } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { PortalShell } from "@/components/layout/PortalShell";

export default function PartyLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard allowedRoles={["CLAIMANT", "RESPONDENT"]}>
      <PortalShell homeHref="/portal" portalLabel="Case Portal">
        {children}
      </PortalShell>
    </AuthGuard>
  );
}