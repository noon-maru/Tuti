import { isValidRecommendationSnapshot, recommendationConditionsKey, recommendationRegionKey } from "@/features/tuti/recommendationSnapshot";
import type { LocationRequestResult } from "@/features/tuti/location/locationAccess";
import { withDefaultIntakeAnswers } from "@/lib/intakePreferences";
import { fetchRecommendations } from "@/lib/tutiApi";
import { getLocationTermsVersion } from "@/shared/location/terms";
import type { UserLocation } from "@/shared/tuti/types";
import { useTutiStore } from "@/store/tuti";

export async function refreshRecommendationFromCurrentLocation({
  ownerId, isCurrentSession, readLocation, signal, requestRecommendations = fetchRecommendations,
}: {
  ownerId: string;
  isCurrentSession: () => boolean;
  readLocation: () => Promise<LocationRequestResult | undefined>;
  signal: AbortSignal;
  requestRecommendations?: typeof fetchRecommendations;
}) {
  const readContext = () => {
    const state = useTutiStore.getState();
    const answers = withDefaultIntakeAnswers(state.answers);
    const dogOuting = state.recommendationDogOuting?.ownerId === ownerId ? state.recommendationDogOuting.value : undefined;
    return { state, answers, dogOuting, conditionsKey: recommendationConditionsKey(answers, dogOuting), regionKey: recommendationRegionKey(state.preferredRegion) };
  };
  const initial = readContext();
  const { state, regionKey, conditionsKey, answers, dogOuting } = initial;
  const consent = state.locationConsent;
  const regionMode = state.recommendationLocationSource === "region" || consent?.status !== "accepted" || consent.termsVersion !== getLocationTermsVersion();
  const sameContext = () => {
    if (signal.aborted || !isCurrentSession()) return false;
    const current = readContext();
    const currentConsent = current.state.locationConsent;
    return current.state.recommendationCycle === state.recommendationCycle &&
      current.state.recommendationLocationSource === state.recommendationLocationSource &&
      current.regionKey === regionKey && current.conditionsKey === conditionsKey &&
      currentConsent?.status === consent?.status && currentConsent?.termsVersion === consent?.termsVersion &&
      currentConsent?.updatedAt === consent?.updatedAt;
  };
  if (!sameContext()) return "discarded";

  try {
    let origin: UserLocation | undefined;
    if (regionMode) {
      if (!state.preferredRegion?.sigunguName) return "region-unavailable";
    } else {
      const result = await readLocation();
      if (!sameContext()) return "discarded";
      if (result?.status !== "ready") return "location-unavailable";
      origin = result.location;
    }

    const previous = state.dailyRecommendation;
    const previousPlaces = isValidRecommendationSnapshot(previous) && previous.ownerId === ownerId ? previous.places : [];
    const response = await requestRecommendations(
      answers, origin, state.entryRecord?.status, state.preferredRegion,
      previousPlaces.map(place => place.id), state.savedDeparturePlaces.map(place => place.placeId), signal, dogOuting,
    );
    if (!sameContext()) return "discarded";
    if (!response.places.length) return "empty";
    // Publish the new origin, snapshot and selected-card reset together, after success only.
    useTutiStore.getState().commitManualRecommendation({
      recommendationId: response.recommendationId, algorithmVersion: response.algorithmVersion, places: response.places,
      inputFingerprint: conditionsKey, ownerId, regionKey, locationAnchor: origin,
    });
    return "updated";
  } catch {
    return sameContext() ? "failed" : "discarded";
  }
}
