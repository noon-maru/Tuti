"use client";

import { useQueryClient } from "@tanstack/react-query";
import { showToast } from "@/lib/feedback";
import { getSessionSnapshot, isSessionCurrent } from "@/lib/auth/session";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { requestLoginNudge } from "@/features/tuti/auth/loginNudge";
import { DepartureReturnSheet } from "@/features/tuti/components/DepartureReturnSheet";
import { useTutiRecommendations } from "@/features/tuti/hooks/useTutiRecommendations";
import { usePlaceFamiliarity } from "@/features/tuti/hooks/usePlaceFamiliarity";
import { useTravelTime } from "@/features/tuti/hooks/useTravelTime";
import { useSession } from "@/features/tuti/hooks/useSession";
import { useTutiJournalEntries } from "@/features/tuti/hooks/useTutiJournalEntries";
import { useLocationAccess } from "@/features/tuti/location/LocationAccessProvider";
import { getRecommendationErrorKind } from "@/lib/api/recommendationError";
import { isValidRecommendationSnapshot } from "@/features/tuti/recommendationSnapshot";
import { getPlaceDisplayPhrase } from "@/features/tuti/lib/placeDisplayCopy";
import { refreshRecommendationFromCurrentLocation } from "@/features/tuti/lib/manualRecommendationRefresh";
import { getRecommendationTravelTimeSummary, getSideCardTravelTimeLabel } from "@/features/tuti/lib/recommendationTravelTime";
import { findSimilarVisitedPlaces } from "@/features/tuti/lib/similarVisitedPlaces";
import {
  formatLongDistanceTravelTimeLabel,
  formatTravelTimeLabel,
} from "@/features/tuti/lib/travelTimeLabel";
import { DailyCheckInScreen } from "@/features/tuti/screens/intake/DailyCheckInScreen";
import {
  DeparturePlanScreen,
  type DeparturePlace,
} from "@/features/tuti/screens/departure/DeparturePlanScreen";
import { SavedDeparturePlacesSheet } from "@/features/tuti/screens/departure/SavedDeparturePlacesSheet";
import { RecommendationsScreen } from "@/features/tuti/screens/recommendations/RecommendationsScreen";
import {
  RecommendationRequestError,
  recordRecommendationAction,
} from "@/lib/tutiApi";
import {
  getKoreanDateKey,
  isKoreanDateBefore,
} from "@/lib/date/koreanDate";
import { isIntakePreferenceCurrent, withDefaultIntakeAnswers } from "@/lib/intakePreferences";
import { getLocationTermsVersion } from "@/shared/location/terms";
import type { DepartureRoute } from "@/shared/api/departurePlan";
import type { RecommendationActionInput } from "@/shared/api/recommendationActions";
import type { IntakeAnswers } from "@/shared/tuti/types";
import { placeMadiPath, savedDepartureDestination } from "@/shared/tuti/placeMadiPath";
import { pendingMadiPath } from "@/shared/tuti/pendingMadi";
import { handleDepartureReturn } from "@/lib/departureReturn";
import type { DogOuting } from "@/shared/pets/dogAccess";
import {
  type SavedDeparturePlace,
  useTutiStore,
} from "@/store/tuti";

export function RecommendationsFlow({ interactive, dogOuting, onDogOutingChange }: { interactive: boolean; dogOuting?: DogOuting; onDogOutingChange?: (value?: DogOuting) => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { requestLocation, refreshDeviceLocation } = useLocationAccess();
  const [refreshingRecommendations, setRefreshingRecommendations] = useState(false);
  const manualRecommendationPending = useRef<AbortController | null>(null);
  useEffect(() => () => { manualRecommendationPending.current?.abort(); }, []);
  const session = useSession();
  const context = useSearchParams();
  // Navigation context is account-bound, never a grant of book write access.
  const destinationId = context.get("ownerId") === session?.userId ? context.get("harumadiId") : null;
  const automaticLocationRequest = useRef(false);
  const recordedRecommendationIds = useRef(new Set<string>());
  const [currentDate, setCurrentDate] = useState(getKoreanDateKey);
  const [returnCheckInNow, setReturnCheckInNow] = useState(Date.now);
  const [savedPlacesOpen, setSavedPlacesOpen] = useState(false);
  const [selectedSavedPlace, setSelectedSavedPlace] =
    useState<SavedDeparturePlace | null>(null);
  const journalQuery = useTutiJournalEntries(savedPlacesOpen);
  const storedAnswers = useTutiStore((state) => state.answers);
  const userLocation = useTutiStore((state) => state.userLocation);
  const preferredRegion = useTutiStore((state) => state.preferredRegion);
  const locationPermissionStatus = useTutiStore(
    (state) => state.locationPermissionStatus,
  );
  const locationConsent = useTutiStore((state) => state.locationConsent);
  const savedRecommendation = useTutiStore(state => state.dailyRecommendation);
  const hasSavedRecommendation = isValidRecommendationSnapshot(savedRecommendation) && savedRecommendation.ownerId === session?.userId;
  const entryRecord = useTutiStore((state) => state.entryRecord);
  const dailyCheckInRequested = useTutiStore(
    (state) => state.dailyCheckInRequested,
  );
  const dailyCheckInSnoozedUntil = useTutiStore(
    (state) => state.dailyCheckInSnoozedUntil,
  );
  const pendingDeparture = useTutiStore((state) => state.pendingDeparture);
  const setPendingDeparture = useTutiStore(
    (state) => state.setPendingDeparture,
  );
  const postponePendingDeparture = useTutiStore(
    (state) => state.postponePendingDeparture,
  );
  const completePendingDeparture = useTutiStore(
    (state) => state.completePendingDeparture,
  );
  const confirmPendingDepartureReturn = useTutiStore(state => state.confirmPendingDepartureReturn);
  const deferPendingDeparture = useTutiStore(
    (state) => state.deferPendingDeparture,
  );
  const savedDeparturePlaces = useTutiStore(
    (state) => state.savedDeparturePlaces,
  );
  const addSavedDeparturePlace = useTutiStore(
    (state) => state.addSavedDeparturePlace,
  );
  const removeSavedDeparturePlace = useTutiStore(
    (state) => state.removeSavedDeparturePlace,
  );
  const requestDailyCheckIn = useTutiStore(
    (state) => state.requestDailyCheckIn,
  );
  const cancelDailyCheckIn = useTutiStore(
    (state) => state.cancelDailyCheckIn,
  );
  const completeDailyCheckIn = useTutiStore(
    (state) => state.completeDailyCheckIn,
  );
  const snoozeDailyCheckIn = useTutiStore(
    (state) => state.snoozeDailyCheckIn,
  );
  const dailyRecordCurrent = isIntakePreferenceCurrent(entryRecord, currentDate);
  const dailyCheckInSnoozed = isKoreanDateBefore(
    currentDate,
    dailyCheckInSnoozedUntil,
  );
  const returnCheckInVisible = Boolean(
    interactive && !pendingDeparture?.returnConfirmed &&
      session?.userId && pendingMadiPath(pendingDeparture, session.userId, returnCheckInNow),
  );
  const dailyCheckInVisible =
    interactive && !returnCheckInVisible &&
    (dailyCheckInRequested || (!dailyRecordCurrent && !dailyCheckInSnoozed));
  const waitingForLocationRestore = Boolean(
    !userLocation &&
      !preferredRegion?.sigunguName &&
      locationConsent?.status === "accepted" &&
      locationConsent.termsVersion === getLocationTermsVersion() &&
      (locationPermissionStatus === "unknown" ||
        locationPermissionStatus === "prompt" ||
        locationPermissionStatus === "granted"),
  );
  const {
    places,
    recommendationId,
    travelTimeOrigin,
    isSuccess,
    isLoading,
    isError,
    error,
    refetch,
  } = useTutiRecommendations({
    dogOuting,
    enabled:
      (hasSavedRecommendation || dailyRecordCurrent || dailyCheckInSnoozed) &&
      !waitingForLocationRestore,
  });
  const similarVisitedPlaces = findSimilarVisitedPlaces({
    journalEntries: journalQuery.entries,
    recommendationPlaces: places,
    savedPlaceIds: savedDeparturePlaces.map((place) => place.placeId),
  });
  const activeIndex = useTutiStore((state) => state.activeIndex);
  const activePlaceId = useTutiStore((state) => state.activePlaceId);
  const detailOverlay = useTutiStore((state) => state.detailOverlay);
  const hasSeenCardHelp = useTutiStore((state) => state.hasSeenCardHelp);
  const hasSeenSwipeHelp = useTutiStore((state) => state.hasSeenSwipeHelp);
  const hasSeenJournalHelp = useTutiStore((state) => state.hasSeenJournalHelp);
  const hasSeenDepartureHelp = useTutiStore(
    (state) => state.hasSeenDepartureHelp,
  );
  const setActivePlace = useTutiStore((state) => state.setActivePlace);
  const openDetailOverlay = useTutiStore((state) => state.openDetail);
  const beginDetailClose = useTutiStore((state) => state.beginDetailClose);
  const finishDetailClose = useTutiStore((state) => state.finishDetailClose);
  const markCardHelpSeen = useTutiStore((state) => state.markCardHelpSeen);
  const markSwipeHelpSeen = useTutiStore((state) => state.markSwipeHelpSeen);
  const markJournalHelpSeen = useTutiStore((state) => state.markJournalHelpSeen);
  const markDepartureHelpSeen = useTutiStore(
    (state) => state.markDepartureHelpSeen,
  );
  const skipInitialHelp = useTutiStore((state) => state.skipInitialHelp);
  const replayInitialHelp = useTutiStore((state) => state.replayInitialHelp);
  const cardDisplayPreferences = useTutiStore(
    (state) => state.cardDisplayPreferences,
  );

  const detailPlaceIndex =
    detailOverlay.placeId
      ? places.findIndex((place) => place.id === detailOverlay.placeId)
      : -1;
  const restoredActiveIndex = activePlaceId
    ? places.findIndex((place) => place.id === activePlaceId)
    : -1;
  const displayedActiveIndex =
    detailOverlay.phase === "open" && detailPlaceIndex >= 0
      ? detailPlaceIndex
      : restoredActiveIndex >= 0
        ? restoredActiveIndex
        : Math.min(activeIndex, Math.max(places.length - 1, 0));
  const activePlace = places[displayedActiveIndex] ?? places[0];
  const detailPlace = detailOverlay.placeId
    ? places.find((place) => place.id === detailOverlay.placeId)
    : undefined;
  const travelTimeQuery = useTravelTime(
    activePlace?.id,
    travelTimeOrigin,
    interactive &&
      !dailyCheckInVisible &&
      !returnCheckInVisible &&
      !activePlace?.longDistanceJourney,
    getRecommendationTravelTimeSummary(activePlace, storedAnswers.transport),
    storedAnswers.transport,
  );
  const activeTravelTimeLabel = !travelTimeOrigin
    ? preferredRegion
      ? `${preferredRegion.sigunguName}에서 추천`
      : "위치 없이 추천"
    : activePlace?.longDistanceJourney
      ? formatLongDistanceTravelTimeLabel(activePlace.longDistanceJourney)
      : travelTimeQuery.data
        ? formatTravelTimeLabel(travelTimeQuery.data)
        : travelTimeQuery.isLoading
          ? "이동 시간 계산 중"
          : "이동 시간 확인 필요";

  const recordAction = useCallback((input: RecommendationActionInput) => {
    void recordRecommendationAction(input).catch((error) => {
      console.warn("추천 행동을 기록하지 못했습니다.", error);
    });
  }, []);
  const confirmReturn = (writeNow: boolean) => {
    if (getSessionSnapshot()?.userId !== session?.userId || useTutiStore.getState().pendingDeparture !== pendingDeparture) return;
    handleDepartureReturn({ departure: pendingDeparture, ownerId: session?.userId, writeNow, now: Date.now() }, {
      record: recordAction, complete: completePendingDeparture,
      postponeWriting: confirmPendingDepartureReturn, navigate: path => router.push(path),
    });
  };
  const familiarity = usePlaceFamiliarity(session?.userId, activePlace?.id, interactive && isSuccess);

  useEffect(() => {
    const refreshCurrentState = () => {
      setCurrentDate(getKoreanDateKey());
      setReturnCheckInNow(Date.now());
    };
    const interval = window.setInterval(refreshCurrentState, 60_000);

    window.addEventListener("focus", refreshCurrentState);
    document.addEventListener("visibilitychange", refreshCurrentState);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshCurrentState);
      document.removeEventListener("visibilitychange", refreshCurrentState);
    };
  }, []);

  useEffect(() => {
    if (
      !recommendationId ||
      !isSuccess ||
      recordedRecommendationIds.current.has(recommendationId)
    ) {
      return;
    }

    recordedRecommendationIds.current.add(recommendationId);
    recordAction({
      journeyId: recommendationId,
      action: "recommendation_shown",
      placeId: activePlace?.id,
      metadata: { placeCount: places.length },
    });
  }, [
    activePlace?.id,
    isSuccess,
    places.length,
    recommendationId,
    recordAction,
  ]);

  useEffect(() => {
    if (!isSuccess) return;

    const timer = window.setTimeout(() => {
      router.prefetch("/madi/new");
      router.prefetch("/settings");
      router.prefetch("/location");
      if (process.env.NEXT_PUBLIC_TUTI_TARGET === "web") {
        router.prefetch("/download");
      }
    }, 3_000);

    return () => window.clearTimeout(timer);
  }, [isSuccess, router]);

  useEffect(() => {
    const shouldRestoreLocation =
      interactive &&
      !hasSavedRecommendation &&
      !userLocation &&
      !preferredRegion?.sigunguName &&
      locationConsent?.status === "accepted" &&
      locationConsent.termsVersion === getLocationTermsVersion();

    if (!shouldRestoreLocation) {
      automaticLocationRequest.current = false;
      return;
    }

    if (automaticLocationRequest.current) return;
    automaticLocationRequest.current = true;

    void requestLocation().finally(() => {
      automaticLocationRequest.current = false;
    });
  }, [
    interactive,
    hasSavedRecommendation,
    locationConsent,
    preferredRegion,
    requestLocation,
    userLocation,
  ]);

  useEffect(() => {
    if (!isSuccess) {
      return;
    }

    let targetPlaceId = activePlaceId;
    let targetIndex = restoredActiveIndex;

    if (detailOverlay.phase === "open" && detailOverlay.placeId) {
      if (detailPlaceIndex >= 0) {
        targetPlaceId = detailOverlay.placeId;
        targetIndex = detailPlaceIndex;
      } else {
        finishDetailClose();
      }
    }

    if (targetPlaceId && targetIndex >= 0) {
      if (activeIndex !== targetIndex || activePlaceId !== targetPlaceId) {
        setActivePlace(targetIndex, targetPlaceId);
      }
      return;
    }

    const fallbackPlace = places[0];

    if (
      fallbackPlace &&
      (activeIndex !== 0 || activePlaceId !== fallbackPlace.id)
    ) {
      setActivePlace(0, fallbackPlace.id);
    }
  }, [
    activeIndex,
    activePlaceId,
    detailPlaceIndex,
    detailOverlay.phase,
    detailOverlay.placeId,
    finishDetailClose,
    isSuccess,
    places,
    restoredActiveIndex,
    setActivePlace,
  ]);

  const moveCard = (direction: number) => {
    if (!places.length) {
      return;
    }

    const nextIndex =
      (displayedActiveIndex + direction + places.length) % places.length;
    const nextPlace = places[nextIndex];

    setActivePlace(nextIndex, nextPlace.id);
    if (recommendationId) {
      recordAction({
        journeyId: recommendationId,
        action: "place_selected",
        placeId: nextPlace.id,
        metadata: { method: "swipe" },
      });
    }
  };

  const selectCard = (index: number) => {
    const place = places[index];

    if (!place) {
      return;
    }

    setActivePlace(index, place.id);
    if (recommendationId) {
      recordAction({
        journeyId: recommendationId,
        action: "place_selected",
        placeId: place.id,
        metadata: { method: "direct" },
      });
    }
  };

  const startNavigation = (
    place: DeparturePlace,
    route: DepartureRoute,
    journeyId = recommendationId,
    bookId: string | null = destinationId,
  ) => {
    if (!journeyId) return;

    const now = Date.now();
    const routeDuration = Math.max(0, route.durationSeconds ?? 0) * 1_000;
    const promptDelay = Math.max(
      30 * 60 * 1_000,
      Math.min(routeDuration + 30 * 60 * 1_000, 4 * 60 * 60 * 1_000),
    );

    setPendingDeparture({
      ownerId: session?.userId,
      harumadiId: bookId ?? undefined,
      journeyId,
      placeId: place.id,
      placeName: place.name,
      placeImage: place.image,
      placePhrase: getPlaceDisplayPhrase(place),
      routeMode: route.mode,
      startedAt: new Date(now).toISOString(),
      promptAfter: new Date(now + promptDelay).toISOString(),
    });
    recordAction({
      journeyId,
      action: "navigation_started",
      placeId: place.id,
      routeMode: route.mode,
      metadata: {
        durationSeconds: route.durationSeconds,
        distanceMeters: route.distanceMeters,
      },
    });
  };

  const openDetail = () => {
    if (!activePlace || detailOverlay.phase !== "closed") {
      return;
    }

    openDetailOverlay(activePlace.id);
  };

  const replaceDailyRecommendation = (
    status: "answered" | "reused" | "skipped",
    answers?: IntakeAnswers,
  ) => {
    completeDailyCheckIn(status, answers);
    // 같은 답변 재사용·질문 건너뛰기는 재추천 요청이 아니다.
  };

  const recommendFromCurrentLocation = async () => {
    if (manualRecommendationPending.current || !session?.userId) return;
    const controller = new AbortController();
    manualRecommendationPending.current = controller;
    setRefreshingRecommendations(true);
    try {
      const result = await refreshRecommendationFromCurrentLocation({
        ownerId: session.userId,
        isCurrentSession: () => isSessionCurrent(session),
        readLocation: () => refreshDeviceLocation({ updateStore: false }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (result === "location-unavailable") showToast("현재 위치를 확인하지 못했어요. 위치 설정을 확인해주세요.");
      if (result === "region-unavailable") showToast("다시 추천받으려면 지역을 먼저 선택해주세요.");
      if (result === "empty") showToast("새로 추천할 장소를 찾지 못했어요.");
      if (result === "failed") showToast("다시 추천하지 못했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      manualRecommendationPending.current = null;
      if (!controller.signal.aborted) setRefreshingRecommendations(false);
    }
  };

  return (
    <>
      <RecommendationsScreen
        ownerId={session?.userId}
        onPets={() => router.push("/pets")}
        onRefreshFromCurrentLocation={() => void recommendFromCurrentLocation()}
        refreshingRecommendations={refreshingRecommendations}
        places={places}
        answers={withDefaultIntakeAnswers(storedAnswers)}
        loading={isLoading && !dailyCheckInVisible}
        recommendationError={isError}
        recommendationErrorKind={getRecommendationErrorKind(error)}
        recommendationErrorCode={
          error instanceof RecommendationRequestError ? error.code : undefined
        }
        hideRecommendationStatus={dailyCheckInVisible}
        onRetryRecommendations={() => void refetch()}
        familiarity={familiarity}
        activeIndex={displayedActiveIndex}
        activePlace={activePlace}
        onSelect={selectCard}
        onMove={moveCard}
        detailPhase={detailOverlay.phase}
        detailPlace={detailPlace}
        onDetail={openDetail}
        onDetailExitStart={beginDetailClose}
        onDetailClose={finishDetailClose}
        onCreateMadi={() => {
          const search = new URLSearchParams({ from: "explore" });
          if (destinationId) search.set("harumadiId", destinationId);
          if (recommendationId) {
            search.set("journeyId", recommendationId);
            recordAction({ journeyId: recommendationId, action: "journal_started" });
          }
          router.push(`/madi/new?${search.toString()}`);
        }}
        onCreatePlaceMadi={place => {
          const sourceRecommendationId = places.some(candidate => candidate.id === place.id) ? recommendationId : undefined;
          if (sourceRecommendationId) recordAction({ journeyId: sourceRecommendationId, action: "journal_started", placeId: place.id });
          router.push(placeMadiPath(place, sourceRecommendationId, destinationId));
        }}
        onAdmin={() => router.push("/admin")}
        onDownload={() => router.push("/download")}
        onSettings={() => router.push("/settings")}
        onLocationSettings={() => router.push("/location")}
        onSavedPlaces={() => setSavedPlacesOpen(true)}
        savedPlaceIds={savedDeparturePlaces.map((place) => place.placeId)}
        onToggleSavedPlace={(place) => {
          const saved = savedDeparturePlaces.some(
            (savedPlace) => savedPlace.placeId === place.id,
          );

          if (saved) {
            removeSavedDeparturePlace(place.id);
            return;
          }

          addSavedDeparturePlace({
            ownerId: session?.userId,
            harumadiId: destinationId ?? undefined,
            journeyId: recommendationId ?? crypto.randomUUID(),
            placeId: place.id,
            placeName: place.name,
            placeImage: place.image,
            placePhrase: getPlaceDisplayPhrase(place),
          });
          requestLoginNudge("place_saved");
        }}
        onDepartureOpen={(place, variant) => {
          if (!recommendationId) return;
          recordAction({
            journeyId: recommendationId,
            action: "departure_plan_expanded",
            placeId: place.id,
            metadata: { source: "recommendation_card", variant },
          });
        }}
        onNavigationStart={startNavigation}
        onRestartIntake={requestDailyCheckIn}
        onReplayInitialHelp={replayInitialHelp}
        onSkipInitialHelp={skipInitialHelp}
        accountConnected={Boolean(session?.account)}
        adminAccess={
          process.env.NEXT_PUBLIC_TUTI_TARGET !== "app" &&
          session?.account?.role === "admin"
        }
        locationAvailable={Boolean(userLocation)}
        locationPermissionStatus={locationPermissionStatus}
        activeTravelTimeLabel={activeTravelTimeLabel}
        sideCardTravelTimeLabel={place => getSideCardTravelTimeLabel(queryClient, place, travelTimeOrigin, storedAnswers.transport)}
        showPlaceName={cardDisplayPreferences.showPlaceName}
        showPublicTransitTime={
          cardDisplayPreferences.showPublicTransitTime
        }
        interactive={
          interactive &&
          !dailyCheckInVisible &&
          !returnCheckInVisible &&
          !savedPlacesOpen &&
          !selectedSavedPlace
        }
        initialHelp={
          interactive && detailOverlay.phase === "closed"
            ? !hasSeenCardHelp
              ? "cards"
              : !hasSeenSwipeHelp
                ? "detail"
                : !hasSeenJournalHelp
                  ? "journal"
                  : !hasSeenDepartureHelp
                    ? "departure"
                    : null
            : null
        }
        onInitialHelpShown={(kind) => {
          if (kind === "cards") {
            markCardHelpSeen();
            return;
          }

          if (kind === "detail") {
            markSwipeHelpSeen();
            return;
          }

          if (kind === "journal") {
            markJournalHelpSeen();
            return;
          }

          markDepartureHelpSeen();
        }}
      />
      {dailyCheckInVisible && (
        <DailyCheckInScreen
          dogOuting={dogOuting}
          previousAnswers={withDefaultIntakeAnswers(storedAnswers)}
          initialMode={dailyCheckInRequested ? "questions" : "summary"}
          dismissible={dailyCheckInRequested || dailyRecordCurrent}
          onReuse={() => replaceDailyRecommendation("reused")}
          onSkip={() => replaceDailyRecommendation("skipped")}
          onSnooze={snoozeDailyCheckIn}
          onSubmit={(answers, outing) => {
            onDogOutingChange?.(answers.petCompanion === "dog" ? outing : undefined);
            replaceDailyRecommendation("answered", answers);
          }}
          onDismiss={cancelDailyCheckIn}
        />
      )}
      {returnCheckInVisible && pendingDeparture && (
        <DepartureReturnSheet
          placeName={pendingDeparture.placeName}
          onVisited={() => confirmReturn(true)}
          onVisitedLater={() => confirmReturn(false)}
          onNotYet={() => {
            recordAction({
              journeyId: pendingDeparture.journeyId,
              action: "return_dismissed",
              placeId: pendingDeparture.placeId,
            });
            postponePendingDeparture();
          }}
          onLater={() => {
            recordAction({
              journeyId: pendingDeparture.journeyId,
              action: "return_deferred",
              placeId: pendingDeparture.placeId,
            });
            deferPendingDeparture();
          }}
        />
      )}
      {savedPlacesOpen && (
        <SavedDeparturePlacesSheet
          places={savedDeparturePlaces}
          similarPlaces={similarVisitedPlaces}
          similarPlacesLoading={journalQuery.isPending}
          similarPlacesError={journalQuery.isError}
          hasJournalEntries={journalQuery.entries.length > 0}
          onOpen={(place) => {
            const journeyId =
              place.journeyId || recommendationId || crypto.randomUUID();
            recordAction({
              journeyId,
              action: "departure_plan_expanded",
              placeId: place.placeId,
              metadata: { source: "saved_places" },
            });
            setSavedPlacesOpen(false);
            setSelectedSavedPlace({ ...place, journeyId });
          }}
          onOpenSimilar={(place) => {
            const journeyId = recommendationId ?? crypto.randomUUID();
            recordAction({
              journeyId,
              action: "departure_plan_expanded",
              placeId: place.id,
              metadata: { source: "visited_similarity" },
            });
            setSavedPlacesOpen(false);
            setSelectedSavedPlace({
              ownerId: session?.userId,
              harumadiId: destinationId ?? undefined,
              journeyId,
              placeId: place.id,
              placeName: place.name,
              placeImage: place.image,
              placePhrase: getPlaceDisplayPhrase(place),
              savedAt: new Date().toISOString(),
            });
          }}
          onRetrySimilar={() => void journalQuery.refetch()}
          onRemove={removeSavedDeparturePlace}
          onClose={() => setSavedPlacesOpen(false)}
        />
      )}
      {selectedSavedPlace && (
        <DeparturePlanScreen
          place={{
            id: selectedSavedPlace.placeId,
            name: selectedSavedPlace.placeName,
            image: selectedSavedPlace.placeImage || "",
            phrase:
              selectedSavedPlace.placePhrase ||
              "다음에 가볍게 만나보려고 남겨둔 공간",
          }}
          onNavigationStart={(route) =>
            startNavigation(
              {
                id: selectedSavedPlace.placeId,
                name: selectedSavedPlace.placeName,
                image: selectedSavedPlace.placeImage || "",
                phrase:
                  selectedSavedPlace.placePhrase ||
                  "다음에 가볍게 만나보려고 남겨둔 공간",
              },
              route,
              selectedSavedPlace.journeyId,
              savedDepartureDestination(selectedSavedPlace, session?.userId),
            )
          }
          onClose={() => setSelectedSavedPlace(null)}
        />
      )}
    </>
  );
}
