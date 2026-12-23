"use client";

import styled from "@emotion/styled";
import { useRef, type ReactNode } from "react";

const tapSlop = 12;
const mouseReleaseSlop = 6;

function cardPull(dy: number, limit: number) {
  const free = Math.min(80, limit);
  const remaining = limit - free;
  if (Math.abs(dy) <= free) return dy;
  if (!remaining) return Math.sign(dy) * limit;
  return Math.sign(dy) * (free + remaining * Math.tanh((Math.abs(dy) - free) / remaining));
}

export function MadiCardStack({ label, count, index, onMove, itemKey, children }: {
  label: string;
  count: number;
  index: number;
  onMove: (direction: 1 | -1) => void;
  itemKey: (index: number) => string | number;
  children: (index: number, active: boolean) => ReactNode;
}) {
  const start = useRef<{
    id: number; x: number; y: number; limit: number; vertical: boolean;
    mousePeak: number;
  } | null>(null);
  const swiped = useRef(false);
  const wheelReadyAt = useRef(0);
  const gallery = useRef<HTMLElement>(null);
  function turn(direction: 1 | -1) {
    if (count < 2) return;
    onMove(direction);
    if (gallery.current?.contains(document.activeElement)) {
      window.requestAnimationFrame(() => gallery.current?.querySelector<HTMLButtonElement>('[data-depth="0"] > button')?.focus({ preventScroll: true }));
    }
  }
  function endDrag(stack: HTMLDivElement) {
    start.current = null;
    stack.style.removeProperty("--pull");
    stack.style.removeProperty("--progress");
    delete stack.dataset.dragging;
  }
  return <Gallery ref={gallery} role="region" aria-label={label} onWheel={event => {
    if (!event.currentTarget.contains(event.target as Node) || start.current || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    if (event.deltaMode === 0 && Math.abs(event.deltaY) < 8) return;
    const now = performance.now();
    const newGesture = now >= wheelReadyAt.current;
    wheelReadyAt.current = now + 140;
    if (newGesture) turn(event.deltaY > 0 ? 1 : -1);
  }}>
    <Stack
      onKeyDown={event => {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || !event.currentTarget.contains(event.target as Node)) return;
        if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault();
        if (!start.current) turn(event.key === "ArrowUp" || event.key === "ArrowRight" ? 1 : -1);
      }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 || start.current) return;
        const button = (event.target as Element).closest("button");
        if (!button || !event.currentTarget.contains(button)) return;
        start.current = {
          id: event.pointerId, vertical: false, mousePeak: 0,
          x: event.clientX, y: event.clientY,
          limit: event.currentTarget.clientHeight * .5,
        };
        swiped.current = false;
        // Keep the click targeted at the pressed card even after the pointer leaves it.
        button.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const stack = event.currentTarget;
        if (start.current?.id !== event.pointerId) return;
        const { x, y, limit } = start.current;
        const dy = event.clientY - y;
        if (event.pointerType === "mouse") {
          // A quick flick can peak between two rendered frames.
          const samples = event.nativeEvent.getCoalescedEvents?.() ?? [];
          for (const point of [...samples, event.nativeEvent]) {
            const offset = point.clientY - y;
            if (Math.abs(offset) <= mouseReleaseSlop || offset * start.current.mousePeak < 0) {
              start.current.mousePeak = 0;
            }
            if (Math.abs(offset) > tapSlop && Math.abs(offset) > Math.abs(point.clientX - x)) {
              swiped.current = true;
              if (Math.abs(offset) > Math.abs(start.current.mousePeak)) start.current.mousePeak = offset;
            }
          }
        }
        if (Math.hypot(event.clientX - x, dy) > tapSlop) swiped.current = true;
        if (!stack.dataset.dragging && (Math.abs(dy) < 4 || Math.abs(dy) <= Math.abs(event.clientX - x))) return;
        if (Math.abs(dy) <= tapSlop) start.current.vertical = false;
        else if (Math.abs(dy) > Math.abs(event.clientX - x)) start.current.vertical = true;
        const pull = cardPull(dy, limit);
        stack.dataset.dragging = dy > 0 ? "next" : "previous";
        stack.style.setProperty("--pull", pull + "px");
        stack.style.setProperty("--progress", String(Math.min(1, Math.abs(pull) / (limit * .8))));
      }}
      onLostPointerCapture={event => {
        if (start.current?.id === event.pointerId) endDrag(event.currentTarget);
      }}
      onPointerCancel={event => {
        if (start.current?.id === event.pointerId) endDrag(event.currentTarget);
      }}
      onPointerUp={event => {
        if (start.current?.id !== event.pointerId) return;
        const horizontal = event.clientX - start.current.x;
        const vertical = event.clientY - start.current.y;
        const distance = Math.abs(vertical);
        const verticalDrag = start.current.vertical || distance > Math.abs(horizontal);
        const peak = start.current.mousePeak;
        const mouseFlick = event.pointerType === "mouse" && peak * vertical > 0
          && distance > mouseReleaseSlop && distance >= Math.abs(peak) / 2;
        endDrag(event.currentTarget);
        swiped.current ||= Math.hypot(horizontal, vertical) > tapSlop;
        if (mouseFlick || (verticalDrag && distance > tapSlop)) turn(vertical > 0 ? 1 : -1);
      }}
      onClickCapture={event => {
        const target = event.target as Element;
        if (!event.currentTarget.contains(target) || target.closest('[aria-haspopup="menu"]')) return;
        const depth = Number(target.closest("[data-depth]")?.getAttribute("data-depth"));
        if (event.detail && swiped.current) {
          event.stopPropagation();
        } else if (depth) {
          event.stopPropagation();
          turn(depth > 0 ? 1 : -1);
        }
      }}>
      {visibleCards(index, count).map(({ position, depth }) => (
        <Layer key={itemKey(position)} data-depth={depth} aria-hidden={depth !== 0}>
          {children(position, depth === 0)}
        </Layer>
      ))}
    </Stack>
  </Gallery>;
}

// Keep at most three neighbors on each side and never render the same card twice.
export function visibleCards(index: number, count: number) {
  const size = Math.min(7, count);
  const cards = Array.from({ length: size }, (_, i) => {
    const depth = i - Math.floor((size - 1) / 2);
    return { depth, position: (index + depth + count) % count };
  });
  // Keep shared DOM nodes in source order. Moving a layer in the DOM cancels
  // its CSS transition, especially when the last card wraps to the front.
  return cards.sort((a, b) => a.position - b.position);
}

const Gallery = styled.section`
  flex: 1;
  margin-block: -7px; padding-block: 7px;
  overflow: clip;
  clip-path: inset(0);
  mask-repeat: no-repeat;
  mask-image: linear-gradient(transparent, black 10px, black calc(100% - 10px), transparent);
  container-type: size; display: grid; justify-items: center;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr); align-items: center;
  > * { grid-area: 1 / 1; width: min(100%, 85cqh, 420px); }
  min-width: 0; min-height: 0;
`;
const Stack = styled.div`
  height: min(70cqh, 104cqw, 438px);
  position: relative; isolation: isolate;
  padding: 0; background: transparent; border-radius: 28px;
  touch-action: pinch-zoom; user-select: none;
  cursor: grab;
  &[data-dragging] {
    cursor: grabbing;
    [data-depth="0"] {
      transition: none;
      transform: translateY(var(--pull));
      @media (prefers-reduced-motion: reduce) {
        transform: translateY(clamp(-6px, var(--pull), 6px));
      }
    }
  }
  &[data-dragging="next"] [data-depth="1"],
  &[data-dragging="previous"] [data-depth="-1"] {
    z-index: 4;
    @media (prefers-reduced-motion: no-preference) {
      transition: none;
      --rest: calc(1 - var(--progress));
    }
  }
`;
const Layer = styled.div`
  position: absolute; inset: 0; border-radius: inherit;
  > button { width: 100%; height: 100%; cursor: inherit; }
  &[data-depth="0"] { z-index: 5; }
  &[data-depth="1"] { --offset: -12%; --tilt: 1.5deg; }
  &[data-depth="2"] { --offset: -24%; --tilt: -1.6deg; }
  &[data-depth="3"] { --offset: -36%; --tilt: 1deg; }
  &[data-depth="-3"] { --offset: 36%; --tilt: -.8deg; }
  &[data-depth="-2"] { --offset: 24%; --tilt: 1.4deg; }
  &[data-depth="-1"] { --offset: 12%; --tilt: -1.2deg; }
  &[data-depth="1"], &[data-depth="-1"] { z-index: 3; --shrink: .05; --fade: .12; }
  &[data-depth="2"], &[data-depth="-2"] { z-index: 2; --shrink: .1; --fade: .26; }
  &[data-depth="3"], &[data-depth="-3"] { z-index: 1; --shrink: .15; --fade: .32; }
  &:not([data-depth="0"]) {
    --rest: 1;
    transform: translateY(calc(var(--offset) * var(--rest)))
      scale(calc(1 - var(--shrink) * var(--rest))) rotate(calc(var(--tilt) * var(--rest)));
  }
  @media (prefers-reduced-motion: no-preference) {
    transition: transform 480ms cubic-bezier(.2,.75,.22,1), opacity 380ms ease;
    &:not([data-depth="0"]) { opacity: calc(1 - var(--fade) * var(--rest)); }
  }
`;
