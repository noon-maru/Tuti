import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { travelTimeQueryOptions } from "@/features/tuti/hooks/useTravelTime";
import * as travelTime from "@/features/tuti/lib/recommendationTravelTime";
import type { TutiPlace } from "@/lib/recommendations";
import type { TravelTimeSummary } from "@/shared/api/travelTime";

const origin = { latitude: 37.5665, longitude: 126.978, accuracy: 25 };
const summary: TravelTimeSummary = {
  mode: "publicTransit", durationSeconds: 1680, distanceMeters: null, transfers: null, walkingDistanceMeters: null,
};
const place = {
  id: "park", name: "공원", image: "", phrase: "", note: "", travelTime: "", crowd: "",
  today: "", fatigue: 0, movementLevel: "near", moodTags: [],
} satisfies TutiPlace;

test("옆 카드는 자신의 캐시나 이미 받은 요약만 보여주고 미확인 문구와 새 요청은 만들지 않는다", t => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  t.after(() => client.clear());
  const { getSideCardTravelTimeLabel, travelTimeQueryKey } = travelTime;

  assert.equal(getSideCardTravelTimeLabel(client, place, origin, "transit"), undefined);
  assert.equal(client.getQueryCache().getAll().length, 0);

  client.setQueryData(travelTimeQueryKey(place.id, origin, "transit"), summary);
  assert.equal(getSideCardTravelTimeLabel(client, place, origin, "transit"), "대중교통 약 28분");
  assert.equal(getSideCardTravelTimeLabel(client, { ...place, id: "other" }, origin, "transit"), undefined);
  assert.equal(getSideCardTravelTimeLabel(client, place, { ...origin, latitude: 37.6 }, "transit"), undefined);
  assert.equal(getSideCardTravelTimeLabel(client, place, undefined, "transit"), undefined);
  assert.equal(getSideCardTravelTimeLabel(client, { ...place, travelTimeSummary: summary }, origin, "car"), undefined);
  assert.equal(getSideCardTravelTimeLabel(client, { ...place, id: "other", travelTimeSummary: summary }, origin, "transit"), "대중교통 약 28분");
});

test("캐시된 이동시간은 5분이 지나도 창 포커스 복귀만으로 다시 조회하지 않는다", async t => {
  const client = new QueryClient();
  t.after(() => client.clear());
  const key = travelTime.travelTimeQueryKey(place.id, origin, "transit");
  const request = t.mock.fn(async () => summary);
  const options = travelTimeQueryOptions(place.id, origin, true, undefined, "transit");
  client.setQueryData(key, summary);
  const observer = new QueryObserver(client, { ...options, queryFn: request, gcTime: 0 });
  const stop = observer.subscribe(() => {});
  t.after(stop);
  client.setQueryData(key, summary, { updatedAt: Date.now() - 6 * 60_000 });
  client.getQueryCache().onFocus();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(request.mock.callCount(), 0);
  assert.deepEqual(observer.getCurrentResult().data, summary);
});
