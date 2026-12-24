"use client";

import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { platformUsersApi } from "@/lib/api/platformUsers";
import type {
  ArbitratorListParams,
  ClientOrgListParams,
  RespondentListParams,
} from "@/types/platformUsers";

export const platformUserKeys = {
  all: ["platform-users"] as const,
  orgs: () => [...platformUserKeys.all, "claimant-orgs"] as const,
  orgList: (params: ClientOrgListParams) =>
    [...platformUserKeys.orgs(), "list", params] as const,
  orgDetail: (orgId: string) =>
    [...platformUserKeys.orgs(), "detail", orgId] as const,
  arbitrators: () => [...platformUserKeys.all, "arbitrators"] as const,
  arbitratorList: (params: ArbitratorListParams) =>
    [...platformUserKeys.arbitrators(), "list", params] as const,
  arbitratorDetail: (userId: string) =>
    [...platformUserKeys.arbitrators(), "detail", userId] as const,
  respondents: () => [...platformUserKeys.all, "respondents"] as const,
  respondentList: (params: RespondentListParams) =>
    [...platformUserKeys.respondents(), "list", params] as const,
};

export function useClaimantOrgsList(
  params: ClientOrgListParams,
  enabled = true,
  staleTime?: number
) {
  return useQuery({
    queryKey: platformUserKeys.orgList(params),
    queryFn: () => platformUsersApi.listClaimantOrgs(params),
    enabled,
    placeholderData: keepPreviousData,
    staleTime,
  });
}

export function useClaimantOrgDetail(orgId: string, enabled = true) {
  return useQuery({
    queryKey: platformUserKeys.orgDetail(orgId),
    queryFn: () => platformUsersApi.getClaimantOrg(orgId),
    enabled: Boolean(enabled && orgId),
  });
}

export function useArbitratorsList(
  params: ArbitratorListParams,
  enabled = true
) {
  return useQuery({
    queryKey: platformUserKeys.arbitratorList(params),
    queryFn: () => platformUsersApi.listArbitrators(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useArbitratorDetail(userId: string, enabled = true) {
  return useQuery({
    queryKey: platformUserKeys.arbitratorDetail(userId),
    queryFn: () => platformUsersApi.getArbitrator(userId),
    enabled: Boolean(enabled && userId),
  });
}

export function useRespondentsList(
  params: RespondentListParams,
  enabled = true
) {
  return useQuery({
    queryKey: platformUserKeys.respondentList(params),
    queryFn: () => platformUsersApi.listRespondents(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useInvalidatePlatformUsers() {
  const qc = useQueryClient();
  return {
    invalidateOrgs: (orgId?: string) => {
      void qc.invalidateQueries({ queryKey: platformUserKeys.orgs() });
      if (orgId) {
        void qc.invalidateQueries({
          queryKey: platformUserKeys.orgDetail(orgId),
        });
      }
    },
    invalidateArbitrators: (userId?: string) => {
      void qc.invalidateQueries({ queryKey: platformUserKeys.arbitrators() });
      if (userId) {
        void qc.invalidateQueries({
          queryKey: platformUserKeys.arbitratorDetail(userId),
        });
      }
    },
    invalidateRespondents: () => {
      void qc.invalidateQueries({ queryKey: platformUserKeys.respondents() });
    },
  };
}