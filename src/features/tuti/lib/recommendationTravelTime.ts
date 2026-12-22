import type { QueryClient } from "@tanstack/react-query";
import type { TutiPlace } from "@/lib/recommendations";
import type { TravelTimeSummary } from "@/shared/api/travelTime";
import type { TransportAnswer, UserLocation } from "@/shared/tuti/types";
import { formatLongDistanceTravelTimeLabel, formatTravelTimeLabel } from "./travelTimeLabel";

export function travelTimeQueryKey(placeId?: string, origin?: UserLocation, transport?: TransportAnswer) {
  return ["travel-time", placeId, origin?.latitude, origin?.longitude, transport] as const;
}

export function getRecommendationTravelTimeSummary(place?: TutiPlace, transport?: TransportAnswer) {
  const summary = place?.travelTimeSummary;
  return transport === "car" && summary?.mode !== "driving" ? undefined : summary;
}

// A side card can read its own result, but must never subscribe or issue a request.
export function getSideCardTravelTimeLabel(
  queryClient: Pick<QueryClient, "getQueryData">,
  place: TutiPlace,
  origin?: UserLocation,
  transport?: TransportAnswer,
) {
  if (!origin) return undefined;
  if (place.longDistanceJourney) return formatLongDistanceTravelTimeLabel(place.longDistanceJourney);
  const summary = queryClient.getQueryData<TravelTimeSummary>(travelTimeQueryKey(place.id, origin, transport)) ??
    getRecommendationTravelTimeSummary(place, transport);
  return summary ? formatTravelTimeLabel(summary) : undefined;
}
