import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MadiHarumadiSelection } from "@/features/tuti/screens/journal/MadiHarumadiSelection";
import { addMadiToHarumadi } from "@/lib/addMadiToHarumadi";
import { ensureSession } from "@/lib/auth/session";
import { preferencesStorage } from "@/lib/storage/preferencesStorage";
import { harumadiReadCache } from "@/lib/harumadiReadCache";
import { harumadiContent } from "./fixtures/harumadiContent";
import { SavedMadiPaper } from "@/features/tuti/components/SavedMadiPaper";

test("저장한 원본은 담기 전, 담기 성공, 건너뛰기에서 서로 다른 모습으로 남는다", () => {
  const { entries: [entry], harumadi } = harumadiContent();
  const choosing = renderToStaticMarkup(createElement(SavedMadiPaper, { entry }));
  assert.match(choosing, /가볍게 걸었던 하루/);
  assert.doesNotMatch(choosing, /data-saved-motion/);
  const placed = renderToStaticMarkup(createElement(SavedMadiPaper, { entry, book: { ...harumadi, paperColor: "ivory" } }));
  assert.match(placed, /data-saved-motion="book"/);
  assert.match(placed, /함께한 하루/);
  assert.match(placed, /#FFFCF4/);
  const skipped = renderToStaticMarkup(createElement(SavedMadiPaper, { entry, book: null }));
  assert.match(skipped, /data-saved-motion="stack"/);
  assert.doesNotMatch(skipped, /함께한 하루/);
});

test("첫 마디 완료는 바로 펼쳐볼 수 있고 후속 마디는 서버의 연결 결과로 담기 화면을 연다", () => {
  const screen = readFileSync("src/features/tuti/screens/journal/MadiCreateScreen.tsx", "utf8");
  assert.match(screen, /saved && !savedAsFirstMadi && !saved.savedHarumadi && harumadiSelection && !inHarumadi/);
  assert.match(screen, /if \(saved && needsBookSelection && harumadiSelection\) return <MadiHarumadiSelection/);
  assert.match(screen, /if \(preview \|\| needsBookSelection \|\| suspended\) return/);
  const flow = readFileSync("src/features/tuti/flows/JournalCreateFlow.tsx", "utf8");
  assert.match(flow, /harumadiSelection=\{ownerId && !harumadiId \? \{ ownerId,/);
  assert.match(screen, /onNext=\{nextMadi\}/);
  // 담지 않고 마치기는 addEntryId를 붙이지 않는 복귀 경로다.
  assert.match(flow, /onDone: \(\) => \{ requestLoginNudge\("journal_created"\); returnToSource\(\); \}/);
});

test("하루마디 안에서 작성하면 선택 화면 없이 원래 하루마디에 연결한다", () => {
  const flow = readFileSync("src/features/tuti/flows/JournalCreateFlow.tsx", "utf8");
  assert.match(flow, /inHarumadi=\{Boolean\(harumadiId\)\}/);
  assert.match(flow, /harumadiSelection=\{ownerId && !harumadiId \?/);
  assert.doesNotMatch(flow, /initialBookId: harumadiId/);
  assert.match(flow, /if \(harumadiId\) router.replace\(`\$\{harumadiPath\(harumadiId\)\}/);
  assert.match(flow, /&focusEntryId=\$\{encodeURIComponent\(savedEntryId.current\)\}/);
  const screen = readFileSync("src/features/tuti/screens/journal/MadiCreateScreen.tsx", "utf8");
  // 저장 ID를 먼저 전달해야 자동 복귀 요청에 새 마디 ID가 포함된다.
  assert.match(screen, /setSaved\(entry\);\s*if \(!editingSaved\) onSaved\?\.\(entry, firstMadi && !continued\);[\s\S]*?if \(inHarumadi && !continueInHarumadi\) onCollection\(\);/);
  // 라우팅이 끝나기 전에도 별도의 완료/담기 화면은 노출하지 않는다.
  assert.match(screen, /if \(saved && inHarumadi && !continueInHarumadi\) return <AppLoadingScreen label="하루마디에 담고 있어요\."/);
  assert.ok(screen.indexOf("if (saved && inHarumadi && !continueInHarumadi)") < screen.indexOf("return <Frame"));
});

test("선택 화면은 빈 책장과 기존 책을 구분하고 마디가 많아도 담을 수 있다", () => {
  const book = harumadiContent().harumadi;
  for (const variant of ["empty", "book", "many"] as const) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const row = { ...book, entryIds: variant === "many" ? Array.from({ length: 100 }, (_, i) => `old-${i}`) : book.entryIds };
    client.setQueryData(["library-harumadis", "owner", "all"], { pages: [{ harumadis: variant === "empty" ? [] : [row], nextCursor: null }], pageParams: [undefined] });
    client.setQueryData(["recent-harumadis", "owner"], { harumadis: [] });
    const html = renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MadiHarumadiSelection, {
      ownerId: "owner", entryId: "new-entry", initialBookId: book.id, onDone() {}, onNext() {},
    })));
    assert.match(html, /담지 않고 마치기/);
    assert.match(html, /마디 저장 완료/);
    assert.match(html, /aria-label="하루마디 이름 검색"[^>]*aria-expanded="false"/);
    assert.doesNotMatch(html, /type="search"/);
    assert.doesNotMatch(html, /민감정보가 있나요/);
    assert.match(html, /새 하루마디 만들어 담기/);
    assert.match(html, /href="\/harumadi\?addEntryId=new-entry"/);
    if (variant !== "empty") assert.match(html, /type="radio"[^>]*checked/);
    if (variant === "many") {
      assert.match(html, /마디 100개/);
      assert.doesNotMatch(html, /가득 찼어요/);
      assert.doesNotMatch(html, /<(?:input|button)\b[^>]*\sdisabled(?:[\s=>])/);
    }
    client.clear();
  }
});

test("연결은 개수 제한 없이 최신 내용·리비전을 보존하고 중복·충돌·다른 계정을 검증한다", async t => {
  const session = { userId: "selection-owner", accessToken: "s".repeat(40) };
  t.mock.method(preferencesStorage, "setItem", async () => {});
  t.mock.method(preferencesStorage, "getItem", async () => JSON.stringify(session));
  await ensureSession();
  t.mock.method(harumadiReadCache, "clearBook", async () => {});
  let book = { ...harumadiContent().harumadi, revision: 7, entryIds: ["entry-a", "latest-entry"] };
  let writes = 0;
  let conflict = false;
  let loseResponse = false;
  t.mock.method(globalThis, "fetch", async (url: unknown, init?: RequestInit) => {
    assert.match(String(url), /\/harumadis\/book-a$/);
    assert.equal(new Headers(init?.headers).get("Authorization"), `Bearer ${session.accessToken}`);
    if (init?.method === "PATCH") {
      writes++;
      const input = JSON.parse(String(init.body));
      assert.equal(input.revision, book.revision);
      assert.equal(input.title, book.title);
      if (conflict) return Response.json({ error: "다른 화면에서 하루마디가 바뀌었어요." }, { status: 409 });
      book = { ...book, ...input, revision: book.revision + 1 };
      if (loseResponse) { loseResponse = false; throw new Error("응답을 받지 못했어요."); }
    }
    return Response.json({ harumadi: book });
  });
  await addMadiToHarumadi(session.userId, book.id, "new-entry");
  assert.deepEqual(book.entryIds, ["entry-a", "latest-entry", "new-entry"]);
  assert.equal(writes, 1);
  await addMadiToHarumadi(session.userId, book.id, "new-entry");
  assert.equal(writes, 1, "재시도 시 이미 담긴 마디를 중복 연결하지 않는다");
  conflict = true;
  await assert.rejects(addMadiToHarumadi(session.userId, book.id, "conflicting-entry"), /다른 화면/);
  assert.equal(book.entryIds.includes("conflicting-entry"), false);
  conflict = false;
  loseResponse = true;
  await assert.rejects(addMadiToHarumadi(session.userId, book.id, "response-lost-entry"), /응답/);
  const afterLostResponse = writes;
  await addMadiToHarumadi(session.userId, book.id, "response-lost-entry");
  assert.equal(writes, afterLostResponse);
  assert.equal(book.entryIds.filter(id => id === "response-lost-entry").length, 1);
  const before = writes;
  book.entryIds = Array.from({ length: 100 }, (_, i) => `old-${i}`);
  await addMadiToHarumadi(session.userId, book.id, "next-entry");
  assert.equal(book.entryIds.length, 101);
  assert.equal(book.entryIds.at(-1), "next-entry");
  assert.equal(writes, before + 1);
  book = { ...book, shared: true };
  await assert.rejects(addMadiToHarumadi(session.userId, book.id, "not-confirmed-for-sharing", false), /공유 범위/);
  assert.equal(writes, before + 1, "고른 뒤 공유 범위가 달라지면 원본을 새로 연결하지 않는다");
  await assert.rejects(addMadiToHarumadi("other-owner", book.id, "entry"), /계정/);
  assert.equal(writes, before + 1);
});
