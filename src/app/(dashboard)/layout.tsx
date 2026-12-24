"use client";

import type { ReactNode } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard allowedRoles={["SUPER_ADMIN", "ADMIN", "CASE_MANAGER"]}>
      <WorkspaceShell>{children}</WorkspaceShell>
    </AuthGuard>
  );
}