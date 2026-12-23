import assert from "node:assert/strict";
import test from "node:test";
import { joinMadiStory, parseMadiStory } from "../src/shared/tuti/madiStory";
import { prepareFirstJournalDraft } from "../src/shared/api/firstJournal";

test("한 줄과 긴 첫 줄은 구두점과 무관하게 본문으로 저장한다", () => {
  for (const content of ["", "콩이랑 산책! 집 앞 1.5km", "메모\n  ", "\n이야기", "가".repeat(41) + "\n다음 줄"]) {
    assert.deepEqual(parseMadiStory(content), { title: "", content });
  }
  const date = "2026-12-23";
  assert.equal(prepareFirstJournalDraft({ ...parseMadiStory("한 줄"), image: null, date, place: "" }, date)?.content, "한 줄");
});

test("직접 줄을 나누면 짧은 첫 줄만 분리하고 입력 도중 공백과 줄바꿈을 보존한다", () => {
  const title = "🐶".repeat(40);
  assert.deepEqual(parseMadiStory(title + "\r\n아침\r\n산책"), { title, content: "아침\n산책" });
  for (const text of ["ㅎ", "한\n", "  첫 줄 \n\n두 번째 줄\n", "제목\n" + "가".repeat(4000)]) {
    assert.equal(joinMadiStory(parseMadiStory(text)), text);
  }
});

test("기존 제목 없는 여러 줄·제목만 있는 기록·긴 제목은 편집 전 구분을 보존한다", () => {
  for (const story of [{ title: "", content: "첫 줄\n둘째 줄" }, { title: "제목", content: "" },
    { title: "가".repeat(80), content: "내용" }]) {
    assert.deepEqual(parseMadiStory(joinMadiStory(story), story), story);
  }
  const title = "가".repeat(80);
  assert.deepEqual(parseMadiStory(title + "\n수정", { title, content: "내용" }), { title, content: "수정" });
});
