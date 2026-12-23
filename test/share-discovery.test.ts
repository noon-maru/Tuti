import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ShareTrigger } from "@/features/tuti/components/ShareDialogFrame";
import { JournalShareCard } from "@/features/tuti/components/JournalShareDialog";
import type { TutiJournalEntry } from "@/shared/api/journal";

test("마디·장소 공유는 보이는 이름과 대화상자 열기 의미를 함께 제공한다", () => {
  for (const subject of ["마디", "장소"] as const) {
    const html = renderToStaticMarkup(createElement(ShareTrigger, { subject, onOpen() {} }));
    assert.match(html, /aria-haspopup="dialog"/);
    assert.ok(html.includes(`aria-label="${subject} 공유하기"`));
    assert.match(html, /공유<\/button>/);
  }
});

test("공유 이미지는 기록한 내용과 추적 표시만 담는다", () => {
  const entry: TutiJournalEntry = {
    id: "memo", title: "", content: "", placeName: "남긴 공간", placeId: null,
    visitedAt: "2026-12-01", image: null, publication: null, publicationStatus: "private",
  };
  const card = (content: string, imageUrl: string | null) => renderToStaticMarkup(createElement(
    JournalShareCard, { cardRef: null, entry: { ...entry, content }, imageUrl, traceCode: "ABC" },
  ));
  const photo = card("", "/photo.jpg");
  assert.match(photo, /data-share-photo/);
  assert.match(photo, /Tuti trace · ABC/);
  assert.doesNotMatch(photo, /남긴 공간|남겨둔 공간|오늘의 공기|data-share-excerpt/);
  const memo = card("콩이랑 아침 산책", null);
  assert.match(memo, /콩이랑 아침 산책/);
  assert.doesNotMatch(memo, /data-share-photo|<h3/);
});
