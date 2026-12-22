"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { travelTimeQueryKey } from "@/features/tuti/lib/recommendationTravelTime";
import { fetchTravelTime } from "@/lib/tutiApi";
import type { TravelTimeSummary } from "@/shared/api/travelTime";
import type { TransportAnswer, UserLocation } from "@/shared/tuti/types";

export function travelTimeQueryOptions(
  placeId: string | undefined,
  userLocation: UserLocation | undefined,
  enabled = true,
  initialData?: TravelTimeSummary,
  transport?: TransportAnswer,
) {
  return queryOptions({
    queryKey: travelTimeQueryKey(placeId, userLocation, transport),
    queryFn: ({ signal }) => fetchTravelTime(placeId!, userLocation!, transport, signal),
    enabled: enabled && Boolean(placeId) && Boolean(userLocation),
    initialData,
    staleTime: 5 * 60 * 1_000,
    gcTime: 60 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useTravelTime(...args: Parameters<typeof travelTimeQueryOptions>) {
  return useQuery(travelTimeQueryOptions(...args));
}
