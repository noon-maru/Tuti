import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const flow = readFileSync("src/features/tuti/flows/HarumadiFlow.tsx", "utf8");
const readerLayout = readFileSync("src/features/tuti/components/HarumadiReaderLayout.tsx", "utf8");

test("기존 하루마디 꾸미기는 준비·오류·편집 상태에 공통 헤더 여백을 쓰고 읽기·생성은 별도로 유지한다", () => {
  assert.match(flow, /const editingAppearance = initialMode === "settings"/);
  assert.equal(flow.match(/<Header \$reading=\{!editingAppearance\} \$standard=\{editingAppearance\}/g)?.length, 2);
  assert.match(flow, /<Header \$reading=\{mode === "pages"\} \$standard=\{mode === "together" \|\| mode === "pdf" \|\| \(mode === "settings" && Boolean\(harumadi\)\)\}[^>]*\$creating=\{!harumadi && mode === "settings"\}/);
  assert.match(readerLayout, /\$standard && `padding-top: var\(--screen-padding-top\);`/);
});

test("새 하루마디는 넉넉한 세로 배치를 기본으로 하고 낮은 화면에서만 병렬로 압축한다", () => {
  assert.match(flow, /<SettingsPanel \$creating=\{!harumadi\}>/);
  assert.match(flow, /<CoverSetup \$creating=\{!harumadi\}>/);
  assert.match(flow, /<NameField \$creating=\{!harumadi\}>/);
  assert.match(flow, /--create-cover-width: clamp\(76px, 14cqh, 112px\)/);
  assert.match(flow, /--create-cover-width: clamp\(104px, calc\(20cqh - 40px\), 132px\)/);
  assert.match(flow, /gap: 18px; min-height: 100%; justify-content: space-between/);
  assert.match(flow, /grid-template-columns: minmax\(0, 1fr\); gap: 18px/);
  assert.match(flow, /@container app-viewport \(max-height: 719px\) \{\s*grid-template-columns: var\(--create-cover-width\)/);
  assert.match(flow, /grid-template-columns: var\(--create-cover-width\) minmax\(0, 1fr\)/);
  assert.match(flow, /@container app-viewport \(max-height: 620px\)/);
  assert.match(flow, /@container app-viewport \(max-height: 719px\) and \(max-width: 340px\)/);
  assert.match(flow, /display: \$\{\(\{ \$creating \}\) => \$creating \? "grid" : "contents"\}/);
});

test("작은 화면에서도 입력·표지 선택·확인·만들기 버튼을 숨기지 않고 예외적인 넘침만 스크롤한다", () => {
  assert.match(flow, /<Footer \$creating=\{!harumadi && mode === "settings"\}>/);
  assert.match(flow, /const Footer = styled.footer[\s\S]*?flex: none/);
  assert.match(readerLayout, /const Body = styled\.div[\s\S]*?overflow-y: auto/);
  assert.match(flow, /const TitleInput = styled.input`\$\{inputControlStyles\}/);
  const globals = readFileSync("src/app/GlobalStyles.tsx", "utf8");
  assert.match(globals, /--ui-input-size: max\(1rem, var\(--font-size-200\)\)/);
  const appearance = readFileSync("src/features/tuti/components/HarumadiAppearanceFields.tsx", "utf8");
  assert.match(flow, /<HarumadiAppearanceFields value=\{settings\}/);
  assert.match(appearance, /min-height: 44px; padding: 8px/);
  assert.match(appearance, /repeat\(6, minmax\(44px, 1fr\)\)/);
  assert.match(appearance, /max-width: 273px/);
  assert.match(flow, /titleNeedsConfirmation && <Confirmation/);
  assert.match(flow, /빈 하루마디 만들기/);
  assert.match(flow, /harumadi && <BackCoverField>/);
});
