import assert from "node:assert/strict";
import { welcomeEntries, welcomeBook, welcomePageForSheet } from "../src/shared/tuti/welcomeBook";
import { buildHarumadiReaderPages } from "../src/shared/harumadi/readerPages";
import test from "node:test";
import { readFileSync } from "node:fs";
import { WELCOME_EXAMPLES, WELCOME_STORIES, parseWelcomeHarumadiPage, welcomeHarumadiPath, welcomeHarumadiTurn, welcomeHarumadiNeighbor, WELCOME_HARUMADI_LAST_PAGE, WELCOME_HARUMADI_PAGE_COUNT } from "../src/shared/tuti/welcomeHarumadi";
import { getWelcomeHarumadiOrigin, setWelcomeHarumadiOrigin, takeWelcomeHarumadiOrigin } from "../src/lib/welcomeHarumadiNavigation";

test("2.0 예시는 반려견 외출·반려묘 실내·나 자신의 하루를 함께 보여준다", () => {
  const source = readFileSync("src/features/tuti/components/HarumadiSheet.tsx", "utf8");
  assert.deepEqual(WELCOME_EXAMPLES.map(item => item.page), [1, 2, 3, 4, 5]);
  assert.equal(WELCOME_EXAMPLES.length + 2, WELCOME_HARUMADI_PAGE_COUNT);
  assert.equal(WELCOME_EXAMPLES[0].story, WELCOME_STORIES.walk);
  assert.equal(WELCOME_EXAMPLES[1].story, null);
  assert.equal(WELCOME_EXAMPLES[2].story, WELCOME_STORIES.solo);
  assert.equal(WELCOME_EXAMPLES[2].photo, "/welcome/bakery-tray.webp");
  assert.equal(WELCOME_EXAMPLES[4].photo, "/welcome/bus-ride.webp");
  assert.equal(WELCOME_EXAMPLES[4].story, null);
  for (const item of WELCOME_EXAMPLES) {
    if (item.story) assert.doesNotMatch(item.story, /\n/);
    assert.ok(readFileSync("public" + item.photo).length > 0);
  }
  assert.match(source, /WELCOME_EXAMPLES\[page - 1\]/);
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /라이프로그 서비스/);
  assert.doesNotMatch(layout, /친구와의 하루도/);
});

test("예시 화면의 DOM 속성과 클릭·레이어 선택자는 소문자 data 속성을 공유한다", () => {
  const read = (file: string) => readFileSync(`src/features/tuti/screens/onboarding/${file}.tsx`, "utf8");
  const sample = readFileSync("src/features/tuti/components/HarumadiSheet.tsx", "utf8");
  const screen = read("WelcomeScreen");
  const preview = read("WelcomeHarumadiPreview");
  for (const source of [sample, screen, preview]) assert.doesNotMatch(source, /data-[a-z-]*[A-Z]/);
  assert.match(sample, /data-harumadi-pdf-sample=/);
  assert.match(screen, /event.currentTarget.getBoundingClientRect\(\)/);
  assert.match(screen, /current.page\);/);
  assert.match(preview, /<HarumadiPageViewer book=\{welcomeBook\}/);
  assert.match(preview, /components\/HarumadiReaderLayout/);
  assert.doesNotMatch(preview, /ownerId=|onEditEntry=|<PageEdge/);
});

test("엔트리는 짧은 소개·예시·첫 마디 행동에 집중하고 이용 방법은 예시 끝에 둔다", () => {
  const source = readFileSync("src/features/tuti/screens/onboarding/WelcomeScreen.tsx", "utf8");
  const actions = source.slice(source.indexOf("<Entry "), source.indexOf("</Entry>"));
  assert.doesNotMatch(source, /GuideButton|SamplePulse/);
  assert.match(actions, /<Moments onOpen=\{onBookOpen\}/);
  assert.match(readFileSync("src/features/tuti/screens/onboarding/WelcomeHarumadiPreview.tsx", "utf8"), /welcomeGuidePath\(0\)/);
  assert.doesNotMatch(actions, /onGuideOpen/);
  assert.match(actions, /onClick=\{onRecord\}>시작하기/);
  assert.doesNotMatch(actions, /onExplore|다른 날도 보기|<p>|<WelcomeHarumadiSample/);
  assert.doesNotMatch(source, /마디는 어떻게 남기나요/);
  assert.match(source, /active && <BookHint data-book-hint/);
  assert.match(source, /delay: stackReady \+ 200/);
  assert.match(source, /prefers-reduced-motion: no-preference\) \{\s*svg:last-child \{ animation: \$\{chevronNudge\} 860ms ease-in-out infinite;/);
  assert.equal(source.match(/infinite/g)?.length, 1);
  assert.match(source, /prefers-reduced-motion: reduce/);
});

test("하루마디 예시는 별도 화면이며 기본 진입은 눌렀던 본문 페이지다", () => {
  assert.equal(WELCOME_HARUMADI_PAGE_COUNT, 7);
  assert.equal(WELCOME_HARUMADI_LAST_PAGE, 6);
  for (const value of [null, "invalid", "-1", "7", "05"]) assert.equal(parseWelcomeHarumadiPage(value), 1);
  for (const page of [0, 1, 2, 3, 4, 5, 6] as const) {
    assert.equal(parseWelcomeHarumadiPage(String(page)), page);
    assert.equal(welcomeHarumadiPath(page), `/harumadi/example?page=${page}`);
    assert.equal(welcomeHarumadiPath(page, "library"), `/harumadi/example?page=${page}&from=library`);
  }
});

test("사진 전용 예시는 실제 PDF처럼 날짜·장소·쪽번호와 고정 높이 사진을 보여준다", () => {
  const sample = readFileSync("src/features/tuti/components/HarumadiSheet.tsx", "utf8");
  const photo = sample.slice(sample.indexOf("if (!item.story)"), sample.indexOf('return <Sheet data-harumadi-pdf-sample="page"'));
  assert.match(photo, /data-harumadi-pdf-sample="photo"/);
  assert.equal((photo.match(/<Image /g) ?? []).length, 1);
  assert.match(photo, /<PhotoHeader date=\{date\} place=\{item.place\}/);
  assert.match(photo, /<Folio number=\{item.page\}/);
  assert.match(sample, /height: \$\{pt\(layout.photo.imageHeight\)\}/);
  assert.match(sample, /img \{ object-fit: cover; \}/);
  assert.doesNotMatch(photo, /<Story|<Title|<Body/);
  const preview = readFileSync("src/features/tuti/screens/onboarding/WelcomeHarumadiPreview.tsx", "utf8");
  assert.doesNotMatch(preview, /WelcomeHarumadiSample/);
});

test("예시는 독립 경로에서 쪽 이동은 replace, 닫기는 실제 히스토리 back을 사용한다", () => {
  const flow = readFileSync("src/features/tuti/flows/HarumadiExampleFlow.tsx", "utf8");
  const entry = readFileSync("src/features/tuti/flows/EntryFlow.tsx", "utf8");
  const home = readFileSync("src/features/tuti/flows/LibraryHomeFlow.tsx", "utf8");
  assert.match(readFileSync("src/app/(tuti)/harumadi/example/page.tsx", "utf8"), /<HarumadiExampleFlow/);
  assert.match(flow, /window.history.replaceState\(null, "", welcomeHarumadiPath/);
  assert.match(flow, /window.history.length > 1\) router.back\(\)/);
  assert.match(flow, /else router.replace\(beforeConsent \? "\/entry" : "\/"\)/);
  assert.doesNotMatch(flow, /router.replace\("\/entry"\)/);
  assert.doesNotMatch(entry, /<WelcomeHarumadiPreview/);
  assert.match(home, /welcomeHarumadiPath\(1, "library"\)/);
});

test("화면 분리 후에도 펼치기 좌표를 전달하며 읽기 재시도에는 유지하고 소비 후에는 지운다", () => {
  const origin = { left: 40, top: 200, width: 180, height: 240 };
  setWelcomeHarumadiOrigin(origin);
  assert.deepEqual(getWelcomeHarumadiOrigin(), origin);
  assert.deepEqual(getWelcomeHarumadiOrigin(), origin);
  assert.deepEqual(takeWelcomeHarumadiOrigin(), origin);
  assert.equal(getWelcomeHarumadiOrigin(), null);
  setWelcomeHarumadiOrigin(null);
  assert.equal(takeWelcomeHarumadiOrigin(), null);
});

test("좌우 영역과 버튼은 동일한 페이지 경계 규칙을 사용한다", () => {
  assert.equal(welcomeHarumadiNeighbor(0, -1), null);
  assert.equal(welcomeHarumadiNeighbor(4, 1), 5);
  assert.equal(welcomeHarumadiNeighbor(5, 1), 6);
  assert.equal(welcomeHarumadiNeighbor(6, 1), null);
  assert.equal(welcomeHarumadiNeighbor(3, 1), 4);
  assert.equal(welcomeHarumadiNeighbor(4, -1), 3);
  assert.equal(welcomeHarumadiNeighbor(0, 1), 1);
  assert.equal(welcomeHarumadiNeighbor(1, -1), 0);
  assert.equal(welcomeHarumadiNeighbor(1, 1), 2);
  assert.equal(welcomeHarumadiNeighbor(2, 1), 3);
  assert.equal(welcomeHarumadiNeighbor(3, -1), 2);
});

test("이전·다음 쪽은 같은 축·각도·시간을 쓰며 프레임과 가속 곡선까지 서로 역재생한다", () => {
  for (const [previous, next] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [0, 6]] as const) {
    const forward = welcomeHarumadiTurn(previous, next);
    const backward = welcomeHarumadiTurn(next, previous);
    assert.equal(forward.phase, "exit");
    assert.equal(backward.phase, "enter");
    assert.equal(forward.transformOrigin, "left top");
    assert.equal(backward.transformOrigin, forward.transformOrigin);
    assert.equal(forward.duration, 520);
    assert.equal(backward.duration, forward.duration);
    forward.frames.forEach((frame, index) => {
      const reverse = backward.frames.at(-1 - index)!;
      assert.equal(reverse.transform, frame.transform);
      assert.equal(reverse.opacity, frame.opacity);
      assert.ok(Math.abs(reverse.offset - (1 - frame.offset)) < 0.000001);
    });
    assert.equal(forward.easing, "cubic-bezier(0.4, 0, 0.2, 1)");
    assert.equal(backward.easing, "cubic-bezier(0.8, 0, 0.6, 1)");
  }
});

test("작은 화면에서 지면이 나뉘어도 카드와 예시 주소가 같은 마디를 가리킨다", () => {
  for (const width of [180, 220, 264, 318, 420]) {
    const pages = buildHarumadiReaderPages(welcomeBook, welcomeEntries, width);
    assert.equal(welcomePageForSheet(pages[0]), 0);
    assert.equal(welcomePageForSheet(pages.at(-1)!), WELCOME_HARUMADI_LAST_PAGE);
    assert.equal(pages[0].kind, "cover");
    assert.equal(pages.at(-1)?.kind, "back");
    for (const item of WELCOME_EXAMPLES) {
      const parts = pages.filter(sheet => welcomePageForSheet(sheet) === item.page);
      const page = parts[0];
      assert.equal(page.kind, item.story ? "photo" : "photo-only");
      assert.equal(parts.map(part => part.content).join(""), item.story ?? "");
      assert.equal(page.image, item.photo);
      assert.equal(page.place, item.place);
      assert.equal(page.date, "2026-06-" + item.day);
    }
  }
});
