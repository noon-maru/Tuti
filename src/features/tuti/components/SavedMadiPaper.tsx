"use client";

import styled from "@emotion/styled";
import Image from "next/image";
import { useLayoutEffect, useRef, type Ref } from "react";
import type { Harumadi } from "@/shared/api/harumadi";
import type { TutiJournalEntry } from "@/shared/api/journal";
import { getHarumadiPaperPalette, harumadiCoverPalette } from "@/shared/harumadi/colors";

// undefined: choosing, null: kept in My Madi, book: confirmed membership.
export function SavedMadiPaper({ entry, book, origin, ref }: {
  entry: TutiJournalEntry; book?: Harumadi | null; origin?: DOMRect; ref?: Ref<HTMLDivElement>;
}) {
  const page = useRef<HTMLDivElement>(null);
  const cover = book && harumadiCoverPalette(book.coverStyle);
  const paper = getHarumadiPaperPalette(book?.paperColor);
  useLayoutEffect(() => {
    const node = page.current;
    if (!node || book === undefined || !node.animate) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const box = node.getBoundingClientRect();
    if (!box.width) return;
    const x = origin ? origin.left + origin.width / 2 - box.left - box.width / 2 : book ? -box.width / 2 : 0;
    const y = origin ? origin.top + origin.height / 2 - box.top - box.height / 2 : -24;
    const scale = origin ? Math.min(1.22, origin.width / box.width) : 1.1;
    const copyHeight = node.querySelector(".saved-copy")?.getBoundingClientRect().height ?? 0;
    const inset = origin ? Math.max(0, (box.height - Math.max(copyHeight + 8, origin.height / scale)) / 2) : 0;
    const motion = node.animate([
      { transform: `translate(${x}px, ${y}px) scale(${scale})`, clipPath: `inset(${inset}px 0)`, opacity: origin ? 1 : 0 },
      { transform: `translate(${x * .38}px, ${y * .38 - 6}px) scale(1.08) rotate(-2deg)`, clipPath: "inset(0px)", opacity: 1, offset: .46 },
      { transform: "none", clipPath: "inset(0px)", opacity: 1 },
    ], { duration: book ? 760 : 460, easing: "cubic-bezier(.28,.08,.22,1)" });
    const cancel = () => motion.cancel();
    reduced.addEventListener("change", cancel);
    return () => { reduced.removeEventListener("change", cancel); cancel(); };
  }, [book, origin]);

  const memory = <Paper ref={book === undefined ? ref : page} style={{ background: paper.background }}>
    {entry.image && <Photo className="saved-photo"><Image src={entry.image} alt="" fill unoptimized sizes="150px" /></Photo>}
    {(entry.title || entry.content) && <Copy className="saved-copy">{entry.title && <strong>{entry.title}</strong>}{entry.content && <span>{entry.content}</span>}</Copy>}
  </Paper>;
  if (book === undefined) return <Strip aria-label="저장한 마디">{memory}</Strip>;
  return <Scene aria-hidden="true" data-saved-motion={book ? "book" : "stack"}>
    {cover && book ? <Spread style={{ background: paper.background }}>
      <Leaf style={{ background: cover.background, color: cover.foreground }}><strong>{book.title}</strong></Leaf>
      {memory}
    </Spread> : <Stack>{memory}</Stack>}
  </Scene>;
}

const Paper = styled.div`
  position: relative; display: flex; flex-direction: column; align-items: stretch; justify-content: center;
  width: 100%; height: 100%; min-width: 0; gap: 8px; padding: 10%; border-radius: 2px 5px 5px 2px;
  box-shadow: 0 5px 16px #20252914; text-align: left; overflow: hidden;
`;
const Photo = styled.div`position: relative; flex: 1; min-height: 0; img { object-fit: cover; border-radius: 3px; }`;
const Copy = styled.div`
  min-width: 0; font-size: 11px; line-height: 1.55; overflow-wrap: anywhere; word-break: keep-all; white-space: pre-line;
  strong, span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
  strong { font-weight: 600; }
  span { -webkit-line-clamp: 4; }
  .saved-photo + & span { -webkit-line-clamp: 1; }
`;
const Strip = styled.div`
  margin: -8px 0 20px;
  > div { flex-direction: row; justify-content: center; align-items: center; gap: 12px; padding: 0; box-shadow: none; }
  .saved-photo { flex: none; width: 56px; height: 56px; }
  .saved-photo:only-child { width: 100%; height: 84px; img { object-fit: contain; } }
  .saved-copy { font-size: 14px; strong { -webkit-line-clamp: 1; } span { -webkit-line-clamp: 2; } }
`;
const Scene = styled.div`
  flex: none; width: min(88%, 272px, 46cqh); aspect-ratio: 1.414; display: grid;
  place-items: center; margin: auto auto 4px; pointer-events: none;
  & ~ p { margin-bottom: auto; }
  @container app-viewport (max-height: 620px) { width: 164px; }
`;
const Spread = styled.div`
  width: 50%; height: 100%; margin-left: 50%; perspective: 680px;
  box-shadow: 0 6px 18px #20252914; position: relative;
`;
const Leaf = styled.div`
  position: absolute; inset: 0; transform-origin: left center; transform: rotateY(-180deg);
  display: grid; place-items: center; padding: 10%; box-shadow: 0 6px 16px #20252912;
  transform-style: preserve-3d;
  strong { transform: rotateY(180deg); backface-visibility: hidden; font: 600 12px/1.55 var(--font-emotional); overflow-wrap: anywhere;
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 4; overflow: hidden; }
  @media (prefers-reduced-motion: no-preference) {
    animation: open-saved-book 550ms cubic-bezier(.25,.05,.2,1);
    @keyframes open-saved-book { from { transform: rotateY(0deg); } }
  }
`;
const Stack = styled.div`
  position: relative; width: 76%; aspect-ratio: 1.5; isolation: isolate;
  > div { border-radius: 12px; padding: 8%; }
  .saved-photo { position: absolute; inset: 0; }
  .saved-photo + .saved-copy { display: none; }
  &::before, &::after {
    content: ""; position: absolute; inset: 0; z-index: -1; background: var(--color-brand-100);
    border-radius: 12px; transform: translateY(-9%) rotate(-5deg);
  }
  &::after { background: var(--color-green-100, #ebf5d5); transform: translateY(9%) rotate(4deg); }
  @media (prefers-reduced-motion: no-preference) {
    &::before, &::after { animation: fan-saved-madi 380ms ease-out; }
    @keyframes fan-saved-madi { from { transform: none; } }
  }
`;
