"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import styled from "@emotion/styled";
import { BaseButton } from "./buttons";
import { ContextMenu } from "./ContextMenu";
import { editableReaderEntry } from "@/shared/harumadi/readerEditing";
import { HarumadiPageSheet } from "./HarumadiSheet";
import { HarumadiByline } from "./HarumadiByline";
import { buildHarumadiReaderPages, harumadiPageAuthor, type HarumadiReaderPage } from "@/shared/harumadi/readerPages";
import { HARUMADI_READING_LAYOUT } from "@/shared/harumadi/readingTypography";
import { welcomeHarumadiTurn } from "@/shared/tuti/welcomeHarumadi";
import type { Harumadi } from "@/shared/api/harumadi";
import type { TutiJournalEntry } from "@/shared/api/journal";
import { readerGroupGeometry, type ReaderTextMeasure } from "@/shared/harumadi/readerText";
import { harumadiReadingPositions, readingIndex, readingPosition, type ReadingPosition } from "@/lib/harumadiReadingPosition";

export function HarumadiPageViewer({ book, entries, onClose, closing = false, ownerId, onEditEntry, onEndChange, focusEntryId, initialIndex = 1, onTurn, onOpenSheet, imageAlt }: {
  initialIndex?: number | "end";
  onTurn?: (page: HarumadiReaderPage) => void;
  onOpenSheet?: (paper: HTMLDivElement) => (() => void) | undefined;
  imageAlt?: (image: string | null) => string | undefined;
  book: Harumadi; entries: TutiJournalEntry[]; onClose: () => void; closing?: boolean; ownerId?: string; onEditEntry?: (entryId: string) => void; onEndChange?: (ended: boolean) => void; focusEntryId?: string | null }) {
  const paper = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const reader = useRef<HTMLDivElement>(null), navigation = useRef<HTMLElement>(null);
  const [measureText, setMeasureText] = useState<ReaderTextMeasure>();
  const captionSpace = book.shared ? HARUMADI_READING_LAYOUT.byline.gap + HARUMADI_READING_LAYOUT.byline.height : 0;
  const [geometry, setGeometry] = useState(() => readerGroupGeometry(320, 600, captionSpace));
  const { pageWidth, stageHeight, minimumHeight } = geometry;
  useLayoutEffect(() => {
    const node = reader.current, controls = navigation.current;
    if (!node || !controls) return;
    const measure = () => {
      if (!node.clientWidth || !node.clientHeight) return;
      setMeasured(true);
      const gap = parseFloat(getComputedStyle(node).rowGap) || HARUMADI_READING_LAYOUT.viewer.gap;
      const next = readerGroupGeometry(node.clientWidth, node.clientHeight, captionSpace, controls.offsetHeight, gap);
      setGeometry(value => value.pageWidth === next.pageWidth && Math.abs(value.stageHeight - next.stageHeight) < .5 && Math.abs(value.minimumHeight - next.minimumHeight) < .5 ? value : next);
    };
    measure();
    if (typeof ResizeObserver === "undefined") { window.addEventListener("resize", measure); return () => window.removeEventListener("resize", measure); }
    const observer = new ResizeObserver(measure); observer.observe(node); observer.observe(controls);
    return () => observer.disconnect();
  }, [captionSpace]);
  useLayoutEffect(() => {
    if (measured && paper.current) return onOpenSheet?.(paper.current);
  }, [measured, onOpenSheet]);
  useEffect(() => {
    const node = stage.current, context = document.createElement("canvas").getContext("2d");
    if (!node || !context) return;
    let active = true;
    const update = () => {
      if (!active) return;
      const style = getComputedStyle(node);
      const family = style.fontFamily;
      const cache = new Map<string, number>();
      setMeasureText(() => (text: string, size: number, weight = 400) => {
        const font = `${weight} ${size}px ${family}`, key = `${font}:${text}`;
        if (!cache.has(key)) { context.font = font; cache.set(key, context.measureText(text).width); }
        return cache.get(key)!;
      });
    };
    update();
    void document.fonts?.ready.then(update);
    return () => { active = false; };
  }, []);
  const pages = useMemo(() => buildHarumadiReaderPages(book, entries, pageWidth, measureText), [book, entries, pageWidth, measureText]);
  // 책장에서 표지를 이미 열었으므로 첫 지면부터 보여준다. 이전 쪽으로 표지를 볼 수 있다.
  const [index, setIndex] = useState<number | "end">(initialIndex);
  const requestedPosition = focusEntryId && entries.some(entry => entry.id === focusEntryId) ? { entryId: focusEntryId, part: 0 } : null;
  const hasRequestedPosition = Boolean(requestedPosition);
  const [position, setPosition] = useState<ReadingPosition | null>(requestedPosition);
  const interacted = useRef(false);
  useEffect(() => {
    if (!ownerId || hasRequestedPosition) return;
    let active = true;
    void harumadiReadingPositions.load(ownerId, book.id).then(saved => {
      if (active && !interacted.current) setPosition(saved);
    });
    return () => { active = false; };
  }, [ownerId, book.id, hasRequestedPosition]);
  const current = index === "end" ? pages.length - 1 : position ? readingIndex(pages, position) : Math.min(index, pages.length - 1);
  const lastPage = current === pages.length - 1;
  const editableId = onEditEntry ? editableReaderEntry(book, entries, pages[current].entryId, ownerId) : null;
  const [retained, setRetained] = useState<{ page: HarumadiReaderPage; index: number } | null>(null);
  const ended = lastPage && entries.length > 0 && !retained;
  useLayoutEffect(() => { onEndChange?.(ended); }, [ended, onEndChange]);
  const sheet = useRef<HTMLDivElement>(null), old = useRef<HTMLDivElement>(null);
  const locked = useRef(false), skipClick = useRef(false);
  const pointer = useRef<{ x: number; y: number; id: number } | null>(null);
  const turn = (next: number) => {
    if (locked.current || closing || next < 0 || next === current) return;
    if (next >= pages.length) { onClose(); return; }
    interacted.current = true;
    onTurn?.(pages[next]);
    const nextPosition = readingPosition(pages, next);
    setPosition(nextPosition);
    if (ownerId && (nextPosition || next === 0)) void harumadiReadingPositions.save(ownerId, book.id, nextPosition);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && typeof sheet.current?.animate === "function") {
      locked.current = true; setRetained({ page: pages[current], index: current });
    }
    // 마지막 쪽의 행동 영역으로 지면 폭·분할이 달라져도 마지막 쪽에 머문다.
    setIndex(next === pages.length - 1 ? "end" : next);
  };
  useLayoutEffect(() => {
    if (!retained || !sheet.current || !old.current) return;
    const spec = welcomeHarumadiTurn(retained.index, current);
    const moving = spec.phase === "exit" ? old.current : sheet.current;
    moving.style.transformOrigin = spec.transformOrigin;
    const animation = moving.animate(spec.frames, { duration: spec.duration, easing: spec.easing, fill: "forwards" });
    let active = true;
    void animation.finished.then(() => { if (active) { locked.current = false; setRetained(null); } }).catch(() => {});
    return () => { active = false; animation.cancel(); };
  }, [current, retained]);
  const edge = (direction: number) => turn(current + direction);
  return <Reader ref={reader} style={{ minHeight: minimumHeight }} data-harumadi-paged-reader data-current-page-kind={pages[current].kind} onKeyDown={event => {
    if (event.defaultPrevented || (event.target instanceof Element && event.target.closest('[role="menu"], [aria-haspopup="menu"], [role="dialog"], [role="alertdialog"]'))) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); turn(current + (event.key === "ArrowRight" ? 1 : -1)); }
  }}>
    <Stage ref={stage} style={{ height: stageHeight }} onClickCapture={event => { if (skipClick.current) { event.preventDefault(); event.stopPropagation(); skipClick.current = false; } }} onPointerDown={event => { if (event.isPrimary && event.button === 0) { skipClick.current = false; pointer.current = { x: event.clientX, y: event.clientY, id: event.pointerId }; } }}
      onPointerCancel={() => { pointer.current = null; }} onPointerUp={event => {
        const start = pointer.current; pointer.current = null;
        if (!start || start.id !== event.pointerId) return;
        const dx = event.clientX - start.x, dy = event.clientY - start.y;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) { skipClick.current = true; turn(current + (dx < 0 ? 1 : -1)); }
      }}>
      <Page ref={sheet} $captionSpace={captionSpace} $front={Boolean(retained && current < retained.index)} aria-label={current === 0 ? "하루마디 표지" : `${current}쪽`}>
        <Paper ref={paper} data-first-madi-read-target={focusEntryId && pages[current].entryId === focusEntryId ? focusEntryId : undefined}>
        <HarumadiPageSheet page={pages[current]} exampleAlt={imageAlt?.(pages[current].image)} coverStyle={book.coverStyle} paperColor={book.paperColor} number={current} />
        <Edge type="button" $side="left" aria-label="왼쪽 영역을 눌러 이전 쪽" disabled={closing || current === 0 || Boolean(retained)} onClick={() => edge(-1)} />
        <Edge type="button" $side="right" aria-label={lastPage ? "오른쪽 영역을 눌러 덮기" : "오른쪽 영역을 눌러 다음 쪽"} disabled={closing || Boolean(retained)} onClick={() => edge(1)} />
        </Paper>
        <HarumadiByline shared={book.shared} authorName={harumadiPageAuthor(book.shared, pages[current])} />
      </Page>
      {retained && <Page ref={old} $captionSpace={captionSpace} $front={retained.index < current} aria-hidden="true" inert data-retained-page>
        <Paper>
        <HarumadiPageSheet page={retained.page} exampleAlt={imageAlt?.(retained.page.image)} coverStyle={book.coverStyle} paperColor={book.paperColor} number={retained.index} />
        </Paper>
        <HarumadiByline shared={book.shared} authorName={harumadiPageAuthor(book.shared, retained.page)} />
      </Page>}
    </Stage>
    <Navigation ref={navigation} aria-label="하루마디 쪽 이동">
      <Turn type="button" disabled={closing || current === 0 || Boolean(retained)} onClick={() => turn(current - 1)}>이전 쪽</Turn>
      <span role="status">{current + 1} / {pages.length}</span>
      <Turn type="button" disabled={closing || Boolean(retained)} onClick={() => turn(current + 1)}>{lastPage ? "덮기" : "다음 쪽"}</Turn>
      <ReaderActions><Restart type="button" disabled={closing || Boolean(retained) || current === 1} onClick={() => turn(1)}>처음부터 보기</Restart>
        {editableId && <ContextMenu label="이 마디 메뉴" disabled={closing || Boolean(retained)} triggerContent="마디 메뉴" items={[{ label: "이 마디 수정", onSelect: async () => {
          if (locked.current || closing || !ownerId) return;
          interacted.current = true;
          await harumadiReadingPositions.save(ownerId, book.id, readingPosition(pages, current));
          onEditEntry?.(editableId);
        } }]} />}
      </ReaderActions>
    </Navigation>
  </Reader>;
}
const Reader = styled.div`position: relative; display: flex; flex-direction: column; justify-content: center; flex: 1; min-height: 0; gap: ${HARUMADI_READING_LAYOUT.viewer.gap}px;`;
const Stage = styled.div`display: grid; place-items: start center; flex: none; min-height: 0; min-width: 0; container-type: size; perspective: 1200px; touch-action: pan-y; user-select: none;`;
const Page = styled.div<{ $front: boolean; $captionSpace: number }>`position: relative; grid-area: 1 / 1; width: min(100cqw, calc((100cqh - ${({ $captionSpace }) => $captionSpace}px) * 419.53 / 595.28)); z-index: ${({ $front }) => $front ? 2 : 1}; backface-visibility: hidden; &[data-retained-page] { pointer-events: none; }`;
const Paper = styled.div`position: relative; background: white; box-shadow: 0 7px 24px #1b222a10, -3px 0 0 #e8ede4; border: 1px solid #e4e9e0;`;
const Edge = styled(BaseButton)<{ $side: "left" | "right" }>`position: absolute; top: 0; bottom: 0; ${({ $side }) => $side}: 0; width: 22%; min-width: 0; border-radius: 0; padding: 0; background: transparent; &:hover { background: transparent; } &:focus-visible { outline: 2px solid var(--color-brand-700); outline-offset: -2px; }`;
const Navigation = styled.nav`display: grid; grid-template-columns: 1fr auto 1fr; flex: none; align-items: center; gap: 0 12px; > button:first-child { justify-self: start; } > button:nth-child(3) { justify-self: end; } > span { color: var(--color-text-muted); font-size: 13px; font-variant-numeric: tabular-nums; }`;
const Turn = styled(BaseButton)`min-height: 44px; padding: 8px; background: transparent; font-size: 14px; color: var(--color-text-muted); &:focus-visible { outline: 2px solid var(--color-brand-700); }`;
const ReaderActions = styled.div`grid-column: 1 / -1; min-height: 44px; display: flex; align-items: center; justify-content: center; gap: 16px; > span { width: auto; } > span > button { min-height: 44px; padding: 8px; background: transparent; color: var(--color-text-muted); font-size: 12px; } > button { white-space: nowrap; }`;
const Restart = styled(Turn)`font-size: 12px;`;
