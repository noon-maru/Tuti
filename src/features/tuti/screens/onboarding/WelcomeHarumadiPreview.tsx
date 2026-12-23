"use client";

import Link from "next/link";
import styled from "@emotion/styled";
import { PenLine } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackButton, ButtonLink, PrimaryButton, readerActionButtonStyles } from "@/features/tuti/components/buttons";
import { Frame, Header, Body, ReaderTools } from "@/features/tuti/components/HarumadiReaderLayout";
import { HarumadiPageViewer } from "@/features/tuti/components/HarumadiPageViewer";
import { ANDROID_BACK_EVENT } from "@/features/tuti/navigation/androidBack";
import { welcomeGuidePath } from "@/shared/tuti/welcomeGuide";
import { welcomeBook, welcomeEntries, welcomePageForSheet } from "@/shared/tuti/welcomeBook";
import { WELCOME_EXAMPLES, WELCOME_HARUMADI_LAST_PAGE, type WelcomeHarumadiOrigin, type WelcomeHarumadiPage } from "@/shared/tuti/welcomeHarumadi";
import { animateWelcomeCard } from "./animateWelcomeCard";

const imageAlt = (image: string | null) => WELCOME_EXAMPLES.find(item => item.photo === image)?.alt;

export function WelcomeHarumadiPreview({ page, origin, showGuide, onPageChange, onRecord, onClose }: {
  page: WelcomeHarumadiPage;
  showGuide: boolean;
  origin: WelcomeHarumadiOrigin | null;
  onPageChange: (page: WelcomeHarumadiPage) => void;
  onRecord: () => void;
  onClose: () => void;
}) {
  const [initialPage] = useState(page);
  const activePaper = useRef<HTMLDivElement | null>(null);
  const closing = useRef<Animation | null>(null);
  const cancelEntry = useRef<(() => void) | undefined>(undefined);
  const openSheet = useCallback((paper: HTMLDivElement) => {
    activePaper.current = paper;
    if (!origin || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (origin.card?.page === initialPage) {
      cancelEntry.current = animateWelcomeCard(paper, origin);
    } else {
      const fade = paper.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
      cancelEntry.current = () => fade.cancel();
    }
    return () => {
      cancelEntry.current?.();
      cancelEntry.current = undefined;
    };
  }, [origin, initialPage]);

  const close = useCallback(() => {
    if (closing.current) return;
    cancelEntry.current?.();
    const paper = activePaper.current;
    if (!origin || !paper || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onClose();
      return;
    }
    const target = paper.getBoundingClientRect();
    const motion = paper.animate([
      { transform: "none", opacity: 1 },
      { transform: `translate(${origin.left - target.left}px, ${origin.top - target.top}px) scale(${origin.width / target.width}, ${origin.height / target.height}) rotateY(-12deg)`, opacity: 0 },
    ], { duration: 380, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" });
    paper.style.transformOrigin = "left top";
    closing.current = motion;
    void motion.finished.then(onClose, () => {});
  }, [onClose, origin]);
  useEffect(() => () => closing.current?.cancel(), []);
  useEffect(() => {
    const back = (event: Event) => {
      if (event.defaultPrevented || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      event.preventDefault();
      close();
    };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") back(event); };
    window.addEventListener(ANDROID_BACK_EVENT, back);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener(ANDROID_BACK_EVENT, back);
      window.removeEventListener("keydown", key);
    };
  }, [close]);

  return <Frame aria-label="하루마디 예시" data-harumadi-pdf-screen>
    <Header $reading>
      <BackButton aria-label="하루마디 예시에서 돌아가기" onClick={close} />
      <Label>하루마디 예시 · AI로 만든 사진</Label>
    </Header>
    <Body $reading>
      <HarumadiPageViewer book={welcomeBook} entries={welcomeEntries} imageAlt={imageAlt}
        initialIndex={initialPage === WELCOME_HARUMADI_LAST_PAGE ? "end" : initialPage}
        focusEntryId={welcomeEntries[initialPage - 1]?.id} onOpenSheet={openSheet} onClose={close}
        onTurn={next => {
          cancelEntry.current?.();
          onPageChange(welcomePageForSheet(next));
        }} />
    </Body>
    <ReaderTools aria-label="하루마디 시작하기">
      <RecordButton type="button" onClick={onRecord}><PenLine size={17} aria-hidden="true" />첫 마디 남기기</RecordButton>
      {showGuide && <Guide as={Link} href={welcomeGuidePath(0)} $tone="text">이용 방법</Guide>}
    </ReaderTools>
  </Frame>;
}

const Label = styled.span`font-size: var(--ui-caption-size); color: var(--color-text-muted);`;
const RecordButton = styled(PrimaryButton)`${readerActionButtonStyles}`;
const Guide = styled(ButtonLink)`
  ${readerActionButtonStyles}
  flex: 1 1 auto;
  background: var(--color-secondary-200); color: var(--color-secondary-1000);
`;
