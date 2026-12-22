import assert from "node:assert/strict";
import test from "node:test";
import { createJSONStorage } from "zustand/middleware";
import { refreshRecommendationFromCurrentLocation } from "@/features/tuti/lib/manualRecommendationRefresh";
import { recommendationConditionsKey, recommendationRegionKey, reusableRecommendation } from "@/features/tuti/recommendationSnapshot";
import { withDefaultIntakeAnswers } from "@/lib/intakePreferences";
import type { TutiPlace } from "@/lib/recommendations";
import type { fetchRecommendations } from "@/lib/tutiApi";
import { getLocationTermsVersion } from "@/shared/location/terms";
import { useTutiStore } from "@/store/tuti";

const origin = { latitude: 37.5665, longitude: 126.978 };
const newOrigin = { ...origin, latitude: 37.59 };
const region = { areaCode: "1", name: "서울", sigunguName: "종로구" };
const answers = withDefaultIntakeAnswers();
const conditionsKey = recommendationConditionsKey(answers);
const ownerId = "owner";
const place = { id: "old-card", name: "공원", image: "", phrase: "", note: "", travelTime: "", crowd: "", today: "", fatigue: 0, movementLevel: "near", moodTags: [] } satisfies TutiPlace;
const response = { recommendationId: "new-list", algorithmVersion: "test", places: [{ ...place, id: "new-card" }] };

function setup(regional = false) {
  useTutiStore.persist.setOptions({ storage: createJSONStorage(() => ({ getItem: () => null, setItem() {}, removeItem() {} })) });
  useTutiStore.getState().resetAllData();
  useTutiStore.setState({ answers, preferredRegion: region, userLocation: regional ? undefined : origin,
    recommendationLocationSource: regional ? "region" : "device", recommendationCycle: 0,
    locationConsent: regional ? undefined : { status: "accepted", termsVersion: getLocationTermsVersion(), updatedAt: "2026-11-17T00:00:00Z" },
    activePlaceId: place.id, activeIndex: 1,
  });
  useTutiStore.getState().cacheDailyRecommendation("old-list", "test", [{ ...place, id: "first" }, place], conditionsKey,
    { ownerId, locationAnchor: regional ? undefined : origin, regionKey: recommendationRegionKey(region) });
  return useTutiStore.getState().dailyRecommendation;
}

function refresh(requestRecommendations: typeof fetchRecommendations, extra: Partial<Parameters<typeof refreshRecommendationFromCurrentLocation>[0]> = {}) {
  return refreshRecommendationFromCurrentLocation({ ownerId, signal: new AbortController().signal,
    isCurrentSession: () => true, readLocation: async () => ({ status: "ready", location: newOrigin }), requestRecommendations, ...extra });
}

test("수동 재추천은 성공 전까지 기존 카드·출발지를 유지하고 성공 시 한 번에 교체한다", async t => {
  const before = setup();
  const commit = t.mock.fn<(snapshot: string | undefined) => void>();
  const unsubscribe = useTutiStore.subscribe(state => commit(state.dailyRecommendation?.recommendationId));
  t.after(unsubscribe);
  let resolve!: (value: typeof response) => void;
  const request = t.mock.fn<typeof fetchRecommendations>(() => new Promise(settle => { resolve = settle; }));
  const pending = refresh(request);
  await Promise.resolve();
  assert.deepEqual(request.mock.calls[0].arguments.slice(1, 5), [newOrigin, undefined, region, ["first", "old-card"]]);
  assert.equal(useTutiStore.getState().dailyRecommendation, before);
  assert.equal(useTutiStore.getState().userLocation, origin);
  assert.equal(useTutiStore.getState().activePlaceId, place.id);
  assert.equal(commit.mock.callCount(), 0);
  resolve(response);
  assert.equal(await pending, "updated");
  const next = useTutiStore.getState();
  assert.equal(next.dailyRecommendation?.recommendationId, "new-list");
  assert.equal(next.userLocation, newOrigin);
  assert.equal(next.activeIndex, 0);
  assert.equal(next.activePlaceId, undefined);
  assert.equal(next.recommendationCycle, 1);
  assert.equal(reusableRecommendation(next.dailyRecommendation, { ownerId, cycle: 1, location: newOrigin, conditionsKey, region }), next.dailyRecommendation);
  assert.deepEqual(commit.mock.calls.map(call => call.arguments), [["new-list"]]);
});

test("실패·빈 결과·위치 조회 실패는 기존 목록과 선택을 그대로 둔다", async () => {
  const before = setup();
  assert.equal(await refresh(async () => { throw new Error("network"); }), "failed");
  assert.equal(await refresh(async () => ({ ...response, places: [] })), "empty");
  assert.equal(await refresh(async () => assert.fail("위치가 없으면 추천을 요청하지 않는다"), { readLocation: async () => ({ status: "timeout" }) }), "location-unavailable");
  assert.equal(useTutiStore.getState().dailyRecommendation, before);
  assert.equal(useTutiStore.getState().activePlaceId, place.id);
  assert.equal(useTutiStore.getState().recommendationCycle, 0);
});

test("선택 지역 재추천에서는 기기 위치를 확인하지 않으며 계정·동의·조건이 달라지면 응답을 적용하지 않는다", async () => {
  setup(true);
  assert.equal(await refresh(async (_answers, location) => { assert.equal(location, undefined); return response; }, {
    readLocation: async () => assert.fail("지역 모드에서는 기기 위치를 읽지 않는다"),
  }), "updated");
  assert.equal(useTutiStore.getState().dailyRecommendation?.locationAnchor, undefined);
  for (const change of ["account", "consent", "conditions", "abort"]) {
    setup();
    let current = true;
    const controller = new AbortController();
    const result = await refresh(async () => {
      if (change === "account") current = false;
      if (change === "consent") useTutiStore.getState().withdrawLocationConsent();
      if (change === "conditions") useTutiStore.getState().setAnswer("transport", "car");
      if (change === "abort") controller.abort();
      return response;
    }, { isCurrentSession: () => current, signal: controller.signal });
    assert.equal(result, "discarded", change);
    assert.notEqual(useTutiStore.getState().dailyRecommendation?.recommendationId, "new-list");
  }
});
