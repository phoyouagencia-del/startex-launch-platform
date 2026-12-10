import { useQuery } from "@tanstack/react-query";
import { fetchMuralOffers, muralOffersKey } from "@/lib/mural-ofertas";

export function useMuralOffers() {
  return useQuery({
    queryKey: muralOffersKey,
    queryFn: fetchMuralOffers,
    staleTime: 30_000,
  });
}
