import { useQuery } from "@tanstack/react-query";
import { useMember } from "@/hooks/use-member";
import {
  fetchPurchasedTrackIds,
  hasProgramAccess,
  programAdminBypass,
  purchasesQueryKey,
} from "@/lib/programs";

export function usePurchasedTrackIds() {
  const member = useMember();
  const userId = member.data?.userId ?? "";
  const query = useQuery({
    queryKey: purchasesQueryKey(userId),
    enabled: Boolean(userId),
    queryFn: () => fetchPurchasedTrackIds(userId),
    staleTime: 30_000,
  });
  const purchased = new Set(query.data ?? []);
  return {
    member,
    userId,
    isAdmin: member.data?.isAdmin ?? false,
    purchased,
    isLoading: member.isLoading || (Boolean(userId) && query.isLoading),
    refetch: query.refetch,
  };
}

export function useProgramAccess(trackId: string | null | undefined) {
  const state = usePurchasedTrackIds();
  const hasAccess = hasProgramAccess({
    isAdmin: programAdminBypass(state.isAdmin),
    purchasedTrackIds: state.purchased,
    trackId,
  });
  return { ...state, hasAccess };
}
