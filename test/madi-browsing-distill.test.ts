import assert from "node:assert/strict";
import test from "node:test";
import styled from "@emotion/styled";
import { css } from "@emotion/react";
import { readFileSync } from "node:fs";
import { clientFlowHarness } from "./fixtures/clientFlowHarness";
import { findMadiControl } from "./fixtures/madiCreateHarness";
import { harumadiContent } from "./fixtures/harumadiContent";
import { filterJournalEntries } from "../src/shared/tuti/journalSearch";
import { journalCardPreview } from "../src/shared/tuti/journalCard";
import { unfiledMadi } from "../src/shared/tuti/unfiledMadi";
import { visibleCards } from "../src/features/tuti/components/MadiCardStack";

test("헤더는 뒤로가기·제목을 왼쪽에 묶고 검색·추가의 조작 크기를 유지한다", () => {
  const source = readFileSync("src/features/tuti/screens/journal/JournalScreen.tsx", "utf8");
  const header = source.slice(source.indexOf("const ListHeader ="), source.indexOf("const AddButton ="));
  assert.match(header, /grid-template-columns: 44px minmax\(0, 1fr\) auto/);
  assert.match(header, /gap: 0/);
  assert.match(header, /text-align: left;\s*font-size: 18px/);
  assert.match(header, /max-width: 360px[\s\S]*font-size: 17px/);
  const menu = source.slice(source.indexOf("const ViewMenu ="), source.indexOf("const SearchReveal ="));
  assert.match(menu, /justify-content: flex-start/);
  assert.match(menu, /width: 44px; height: 44px/);
});

function fixture() {
  const content = harumadiContent();
  const entries = Array.from({ length: 8 }, (_, i) => ({ ...content.entries[0], id: `entry-${i}`, title: i === 1 ? "찾고싶은 순간" : `마디 ${i}`, image: i === 1 ? "/photo.webp" : null }));
  let activeId = entries[0].id, onlyUnfiled = false, view = "cards", opened = "";
  const listeners = new Map<string, (event: Event) => void>();
  const window = { requestAnimationFrame(fn: () => void) { fn(); return 1; }, cancelAnimationFrame() {}, setTimeout(fn: () => void) { fn(); return 1; },
    addEventListener(name: string, fn: (event: Event) => void) { listeners.set(name, fn); }, removeEventListener(name: string) { listeners.delete(name); } };
  const deps: Record<string, unknown> = {
    "@/shared/ui/typography": { screenTitleStyles: "" }, "@emotion/styled": styled, "@emotion/react": { css }, "lucide-react": { ChevronDown: "svg", Plus: "svg", Search: "svg", X: "svg" },
    "@/features/tuti/components/MadiCardStack": { MadiCardStack: "stack" },
    "@/features/tuti/components/MadiCard": { MadiCard: styled.button({}), MadiCardCaption: "span" },
    "@/features/tuti/hooks/useSession": { useSession: () => ({ userId: "owner" }) },
    "@/features/tuti/hooks/useHarumadiLibrary": { useHarumadiLibrary: () => ({ isSuccess: true, isFetching: false, data: { pages: [{ harumadis: [{ ...content.harumadi, entryIds: [entries[0].id] }] }] } }) },
    "@/features/tuti/hooks/useTutiJournalEntries": { useTutiJournalEntries: () => ({ entries, isPending: false, isError: false }) },
    "@/features/tuti/hooks/useJournalShareActions": { useJournalShareActions: () => ({}) },
    "@/features/tuti/components/JournalEntryTransition": { useJournalEntryTransitionTarget() {} },
    "@/features/tuti/navigation/androidBack": { ANDROID_BACK_EVENT: "android-back" },
    "@/features/tuti/components/TutiPlaceIcon": { TutiPlaceIcon: "place-icon" },
    "@/store/tuti": { useTutiStore: (select: (state: unknown) => unknown) => select({ activeJournalEntryId: activeId, setActiveJournalEntry(id: string) { activeId = id; } }) },
    "@/shared/tuti/unfiledMadi": { unfiledMadi }, "@/shared/tuti/journalSearch": { filterJournalEntries }, "@/shared/tuti/journalCard": { journalCardPreview },
    "@/lib/feedback": { confirmAction: async () => false, showErrorToast() {} }, "@/shared/tuti/deletionCopy": { madiDeletionMessage() {} },
    "@/features/tuti/components/buttons": { BackButton: "button", BaseButton: styled.button({}), TextButton: "button" },
    "@/features/tuti/components/ScreenFrame": { ScreenFrame: styled.div({}) },
    ...Object.fromEntries(["MadiLoadNotice", "MadiSearchField", "MadiSearchResults", "MadiCollectionDialog", "ContextMenu", "LoadingIndicator", "JournalShareDialog"].map(name => [`@/features/tuti/components/${name}`, { [name]: name }])),
  };
  const harness = clientFlowHarness("src/features/tuti/screens/journal/JournalScreen.tsx", "JournalScreen", deps, { window });
  const render = () => harness.render({ onlyUnfiled, view, onBack() {}, onCreateEntry() {}, onChangeFilter(value: boolean) { onlyUnfiled = value; }, onChangeView(value: string) { view = value; }, onOpenEntry(id: string) { opened = id; } });
  const find = (match: (props: Record<string, unknown>) => boolean) => { const node = findMadiControl(render(), match); assert.ok(node); return node; };
  const click = (label: string) => (find(p => p["aria-label"] === label).onClick as () => void)();
  return { ...harness, entries, render, find, click, listeners, active: () => activeId, opened: () => opened, view: () => view };
}
test("사진 마디는 날짜와 제목 또는 본문만 표시하고 책 안내와 임의 제목을 넣지 않는다", () => {
  const f = fixture();
  const card = () => (f.find(p => p.label === "남겨둔 마디").children as (index: number, active: boolean) => unknown)(1, true);
  const story = () => findMadiControl(card(), p => "data-card-story" in p)?.children;
  assert.match(String(findMadiControl(card(), p => "data-card-date" in p)?.children), /월 \d+일/);
  assert.equal(story(), "찾고싶은 순간");
  assert.equal(findMadiControl(card(), p => "data-book-hint" in p), undefined);
  Object.assign(f.entries[1], { title: "", content: "산책 가는 길" });
  assert.equal(story(), "산책 가는 길");
  f.entries[1].content = "";
  assert.equal(story(), undefined);
  assert.ok(findMadiControl(card(), p => "data-photo" in p));
  f.dispose();
});
test("검색은 처음에는 공간·포커스를 차지하지 않고 열기·닫기·Escape·IME·Android 뒤로가기를 처리한다", () => {
  const f = fixture();
  assert.equal(f.find(p => p.id !== undefined && p.$open !== undefined).inert, true);
  f.click("마디 검색 열기"); f.render(); f.effects();
  assert.equal(f.find(p => p.id !== undefined && p.$open !== undefined).inert, false);
  const input = f.find(p => p.inputRef !== undefined);
  (input.onChange as (value: string) => void)("찾고싶은");
  assert.equal((f.find(p => p.label === "마디 검색 결과").entries as unknown[]).length, 1);
  const key = f.find(p => p.id !== undefined && p.$open !== undefined).onKeyDown as (event: unknown) => void;
  key({ key: "Escape", nativeEvent: { isComposing: true } });
  assert.equal(f.find(p => p.inputRef !== undefined).value, "찾고싶은");
  key({ key: "Escape", nativeEvent: { isComposing: false }, preventDefault() {}, stopPropagation() {} });
  assert.equal(f.find(p => p.inputRef !== undefined).value, "");
  assert.equal(f.find(p => p.id !== undefined && p.$open !== undefined).inert, true);
  f.effects(); f.click("마디 검색 열기"); f.render(); f.effects();
  let prevented = false;
  f.listeners.get("android-back")!({ defaultPrevented: false, preventDefault() { prevented = true; } } as Event);
  assert.equal(prevented, true);
  assert.equal(f.find(p => p.id !== undefined && p.$open !== undefined).inert, true);
  f.dispose(); assert.equal(f.listeners.size, 0);
});
test("필터와 보기 선택을 펼침 메뉴로 모으되 선택한 필터와 원래 마디를 보존한다", () => {
  const f = fixture();
  const choose = (label: string) => {
    const menu = f.find(p => p.label === "마디 필터와 보기 방식");
    const item = (menu.items as { label: string; onSelect: () => void }[]).find(item => item.label === label); assert.ok(item); item.onSelect();
  };
  choose("아직 담지 않은 마디");
  assert.ok(f.find(p => p["aria-label"] === "아직 담지 않은 마디 필터 해제"));
  assert.equal(f.find(p => p.label === "남겨둔 마디").count, 7);
  choose("목록으로 보기"); assert.equal(f.view(), "list");
  assert.equal((f.find(p => p.label === "마디 목록").entries as unknown[]).length, 7);
  choose("전체 마디");
  assert.equal((f.find(p => p.label === "마디 목록").entries as unknown[]).length, 8);
  assert.equal(f.active(), "entry-0"); f.dispose();
});
test("하단 상시 조작 없이도 휠·스와이프·방향키와 상세 열기를 유지한다", () => {
  const f = fixture();
  const stack = clientFlowHarness("src/features/tuti/components/MadiCardStack.tsx", "MadiCardStack", { "@emotion/styled": styled }, { performance });
  const render = () => stack.render(f.find(p => p.label === "남겨둔 마디"));
  const find = (key: string) => findMadiControl(render(), p => !!p[key])![key] as (e: unknown) => void;
  const target = { closest: () => ({ setPointerCapture() {} }) };
  const currentTarget = { contains: () => true, clientHeight: 350, style: { removeProperty() {} }, dataset: {} };
  const pointer = { target, currentTarget, isPrimary: true, button: 0, pointerId: 1, clientX: 50, clientY: 100 };
  find("onWheel")({ ...pointer, deltaX: 0, deltaY: 80 });
  assert.equal(f.active(), "entry-1");
  find("onPointerDown")(pointer);
  find("onPointerUp")({ ...pointer, clientY: 115 });
  assert.equal(f.active(), "entry-2");
  find("onKeyDown")({ key: "ArrowUp", currentTarget, preventDefault() {} });
  assert.equal(f.active(), "entry-3");
  const card = findMadiControl(render(), p => p["aria-pressed"] === true)!;
  (card.onClick as (event: unknown) => void)({ currentTarget: {} });
  assert.equal(f.opened(), "entry-3");
  stack.dispose();
  const source = readFileSync("src/features/tuti/screens/journal/JournalScreen.tsx", "utf8");
  assert.doesNotMatch(source, /StackNavigation|FilterBar|PhotoCaption/);
  assert.match(source, /:focus-within/); assert.match(source, /<TextCardContent>/);
  assert.match(source, /preview.place && <TextCardPlace>/);
  assert.match(source, /\$tone === 1 \? "var\(--color-brand-100\)" : "var\(--color-secondary-100\)"/);
  f.dispose();
});
test("검색 결과가 없을 때 한 번의 전체 보기로 검색과 필터를 함께 해제한다", () => {
  const f = fixture();
  const menu = f.find(p => p.label === "마디 필터와 보기 방식");
  (menu.items as { label: string; onSelect: () => void }[]).find(item => item.label === "아직 담지 않은 마디")!.onSelect();
  f.click("마디 검색 열기");
  (f.find(p => p.inputRef !== undefined).onChange as (value: string) => void)("없는검색어");
  (f.find(p => p.children === "전체 마디 보기").onClick as () => void)();
  assert.equal(f.find(p => p.inputRef !== undefined).value, "");
  assert.equal(f.find(p => p.id !== undefined && p.$open !== undefined).inert, true);
  const items = f.find(p => p.label === "마디 필터와 보기 방식").items as { label: string; selected: boolean }[];
  assert.equal(items.find(item => item.label === "전체 마디")?.selected, true);
  f.dispose();
});

test("위아래로 넘길 때 남아 있는 카드의 DOM 순서를 유지해 전환이 끊기지 않는다", () => {
  for (const count of [2, 5, 7, 8, 12]) {
    for (let index = 0; index < count; index++) {
      const before = visibleCards(index, count).map(card => card.position);
      for (const direction of [-1, 1]) {
        const next = (index + direction + count) % count;
        const after = visibleCards(next, count).map(card => card.position);
        assert.deepEqual(after.filter(id => before.includes(id)), before.filter(id => after.includes(id)));
      }
    }
  }
});

test("카드 스택은 양끝에서 순환하고 기록이 적어도 같은 카드를 중복 표시하지 않는다", () => {
  for (const count of [1, 2, 3, 4, 5, 6, 7, 1000]) {
    for (const index of [0, count - 1]) {
      const cards = visibleCards(index, count);
      assert.equal(cards.length, Math.min(count, 7));
      assert.equal(new Set(cards.map(card => card.position)).size, cards.length);
      assert.equal(cards.find(card => card.depth === 0)?.position, index);
      if (count > 1) assert.equal(cards.find(card => card.depth === 1)?.position, (index + 1) % count);
      if (count > 2) assert.equal(cards.find(card => card.depth === -1)?.position, (index + count - 1) % count);
    }
  }
});
