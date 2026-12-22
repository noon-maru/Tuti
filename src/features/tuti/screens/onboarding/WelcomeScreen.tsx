"use client";

import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import Image from "next/image";
import Link from "next/link";
import { TutiWordmark } from "@/features/tuti/components/TutiWordmark";
import { palette } from "@/styles/tokens";
import { ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ScreenFrame } from "@/features/tuti/components/ScreenFrame";
import { BackButton, BaseButton, ButtonLink, PrimaryButton, TextButton } from "@/features/tuti/components/buttons";
import { ANDROID_BACK_EVENT } from "@/features/tuti/navigation/androidBack";
import { exampleReadingStyles, WelcomeHarumadiSample } from "./WelcomeHarumadiSample";
import { WELCOME_GUIDE, type WelcomeGuideStep } from "@/shared/tuti/welcomeGuide";
import type { WelcomeHarumadiOrigin, WelcomeHarumadiPage } from "@/shared/tuti/welcomeHarumadi";
import { loginPath } from "@/lib/loginContinuation";

export function WelcomeScreen({ onRecord, onExplore, guideStep, onGuideNext, onGuideBack, onBookOpen }: {
  onRecord: () => void;
  onExplore: () => void;
  guideStep: WelcomeGuideStep | null;
  onGuideNext: () => void;
  onGuideBack: () => void;
  onBookOpen: (origin: WelcomeHarumadiOrigin | null, page: WelcomeHarumadiPage) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const guide = guideStep === null ? null : WELCOME_GUIDE[guideStep];

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [guideStep]);

  useEffect(() => {
    if (guideStep === null) return;
    const onBack = (event: Event) => {
      event.preventDefault();
      onGuideBack();
    };
    window.addEventListener(ANDROID_BACK_EVENT, onBack);
    return () => window.removeEventListener(ANDROID_BACK_EVENT, onBack);
  }, [guideStep, onGuideBack]);

  return <Frame key={guideStep ?? "welcome"} aria-labelledby="welcome-heading" data-welcome-screen>
    <Header>
      {guide ? <BackButton aria-label="이용 방법 이전 화면" onClick={onGuideBack} /> : <TutiWordmark priority />}
      {guide ? <StepCount>{guideStep! + 1} / {WELCOME_GUIDE.length}</StepCount> : <ButtonLink as={Link} href={loginPath("/entry")} $tone="text" $size="compact">로그인</ButtonLink>}
    </Header>
    <Copy>
      <h1 id="welcome-heading" ref={heading} tabIndex={-1}>{guide ? guide.title : "반려동물과 함께한 하루를\n한 권의 책으로."}</h1>
      <p>{guide ? guide.description : "사진이나 짧은 글을 남기면\n모인 기록을 책처럼 다시 펼쳐볼 수 있어요."}</p>
    </Copy>
    <Visual>
      {guideStep === 1 ? <StoryExample aria-label="사진과 짧은 이야기 예시">
        <StoryPhoto><Image src="/welcome/cat-at-home-example-v2.webp" alt="창가에서 쉬는 반려묘의 일상 예시" fill sizes="220px" /></StoryPhoto>
        <p>커튼을 걷어 달라길래<br />나도 같이 밖을 좀 봤다.</p>
      </StoryExample> : guideStep === 0 ? <PhotoExample>
        <Image src="/welcome/dog-walk-example-v2.webp" alt="반려견과 동네를 산책하는 사진 예시" fill sizes="(max-width: 600px) 70vw, 280px" />
      </PhotoExample> : <WelcomeBook onOpen={onBookOpen} />}
    </Visual>
    <Actions>
      {guide ? <>
        <NextButton type="button" onClick={guideStep === 2 ? onRecord : onGuideNext}>{guideStep === 2 ? "첫 마디 남기기" : "다음"}</NextButton>
        <SubButton type="button" onClick={guideStep === 2 ? onExplore : onRecord}>{guideStep === 2 ? "나들이 찾아보기" : "바로 첫 마디 남기기"}</SubButton>
      </> : <>
        <NextButton type="button" onClick={onRecord}>내 하루 남기기</NextButton>
        <ExploreButton type="button" onClick={onExplore}>나들이 둘러보기</ExploreButton>
      </>}
    </Actions>
  </Frame>;
}

const examples = [
  { page: 1, kind: "page" },
  { page: 2, kind: "photo" },
  { page: 3, kind: "text" },
] as const;

function WelcomeBook({ onOpen }: { onOpen: (origin: WelcomeHarumadiOrigin | null, page: WelcomeHarumadiPage) => void }) {
  const [hasTurned, setHasTurned] = useState(false);
  const [index, setIndex] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const current = examples[index];
  const previous = examples[index - 1];
  function turn(direction: number) {
    setHasTurned(true);
    setIndex(value => (value + direction + examples.length) % examples.length);
  }
  return <HarumadiFigure>
    <HarumadiButton type="button" aria-live="polite"
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        start.current = { x: event.clientX, y: event.clientY };
        swiped.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerCancel={() => { start.current = null; }}
      onPointerUp={event => {
        if (!event.isPrimary || start.current === null) return;
        const delta = event.clientX - start.current.x;
        const vertical = event.clientY - start.current.y;
        start.current = null;
        swiped.current = Math.hypot(delta, vertical) > 12;
        if (Math.abs(delta) < 32 || Math.abs(delta) <= Math.abs(vertical)) return;
        turn(delta < 0 ? 1 : -1);
      }}
      onClick={event => {
        if (event.detail && swiped.current) return;
        const rect = event.currentTarget.querySelector('[data-harumadi-pdf-sample]')?.getBoundingClientRect();
        onOpen(rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null, current.page);
      }}>
      <RightPage key={current.kind} data-turn={hasTurned || undefined}>
        <WelcomeHarumadiSample page={current.kind} priority />
      </RightPage>
      <LeftPage aria-hidden="true">
        {previous && <WelcomeHarumadiSample page={previous.kind} />}
      </LeftPage>
      <HiddenLabel>예시 {current.page}쪽 크게 보기</HiddenLabel>
    </HarumadiButton>
    <OtherDay type="button" onClick={() => turn(1)}>다른 날도 보기<ChevronRight size={15} aria-hidden="true" /></OtherDay>
  </HarumadiFigure>;
}

const appear = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
`;
const Frame = styled(ScreenFrame)`
  display: grid;
  grid-template-rows: auto auto minmax(320px, 1fr) auto;
  gap: clamp(12px, 2cqh, 20px);
  background: ${palette.surface.library};
  overflow: hidden auto;
  @container app-viewport (max-height: 720px) {
    --screen-padding-top: calc(12px + var(--app-safe-area-top, 0px));
    --screen-padding-bottom: calc(8px + var(--app-safe-area-bottom, 0px));
    gap: 6px;
  }
  @container app-viewport (max-height: 620px) {
    grid-template-rows: auto auto minmax(260px, 1fr) auto;
    h1 { font-size: 22px; margin-bottom: 5px; }
    p { font-size: 13px; }
  }
  animation: ${appear} 240ms ease-out both;
  @container app-viewport (max-height: 500px) and (min-aspect-ratio: 1/1) {
    --screen-padding-top: calc(12px + var(--app-safe-area-top, 0px));
    --screen-padding-bottom: calc(12px + var(--app-safe-area-bottom, 0px));
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: auto minmax(280px, 1fr) auto;
    gap: 10px 16px;
    > header { grid-column: 1 / -1; }
    > div:last-of-type { grid-column: 1 / -1; }
  }
  @media (prefers-reduced-motion: reduce) { animation: none; }
`;
const Header = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 40px;
  img { width: 54px; height: auto; }
`;
const StepCount = styled.span`font-size: var(--font-size-100); color: var(--color-text-muted);`;
const Copy = styled.div`
  h1 {
    font-family: var(--font-emotional);
    margin: 0 0 var(--space-3);
    font-size: clamp(24px, min(4.2cqh, 7.3cqw), 30px);
    font-weight: 600;
    line-height: 1.45;
    letter-spacing: var(--letter-spacing-heading);
    white-space: pre-line;
    word-break: keep-all;
    &:focus { outline: none; }
  }
  p {
    font-size: var(--font-size-200);
    line-height: var(--line-height-body);
    color: var(--color-text-muted);
    white-space: pre-line;
    word-break: keep-all;
  }
  @container app-viewport (max-height: 500px) and (min-aspect-ratio: 1/1) {
    h1 { font-size: var(--font-size-500); margin-bottom: var(--space-2); }
    p { font-size: var(--font-size-100); }
  }
`;
const Visual = styled.div`
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
`;
const HarumadiFigure = styled.figure`
  width: 100%; height: 100%; margin: 0;
  container-type: size; display: grid;
  grid-template: minmax(0, 1fr) 44px / minmax(0, 1fr); place-items: center;
  mask-image: linear-gradient(to right, transparent, black 9%);
`;
const HarumadiButton = styled(BaseButton)`
  ${exampleReadingStyles}
  position: relative; padding: 0; background: transparent;
  width: min(80cqw, calc((100cqh - 64px) * 148 / 210), 340px);
  transform: translateX(6%);
  touch-action: pan-y pinch-zoom; user-select: none;
  img { pointer-events: none; }
  &:focus-visible { outline-offset: 2px; }
  &::after {
    content: ""; position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(90deg, rgb(40 38 30 / 9%), transparent 11%);
  }
`;
const unfold = keyframes`
  from { transform: perspective(900px) rotateY(-25deg); opacity: 0.45; }
  to { transform: perspective(900px) rotateY(0); opacity: 1; }
`;
const RightPage = styled.span`
  display: block; overflow: hidden; border-radius: 0 6px 6px 0;
  box-shadow: 2px 3px 0 #e9e8e3, 4px 14px 24px rgb(40 38 30 / 10%);
  transform-origin: left center;
  @media (prefers-reduced-motion: no-preference) { &[data-turn] { animation: ${unfold} 420ms cubic-bezier(.2,.72,.2,1); } }
`;
const LeftPage = styled.span`
  position: absolute; top: 0; right: 100%; width: 100%; height: 100%; background: var(--color-surface);
  transform: skewY(1.5deg); transform-origin: right center;
  box-shadow: -2px 10px 20px rgb(40 38 30 / 9%);
  &::after {
    content: ""; position: absolute; inset: 0;
    background: linear-gradient(270deg, rgb(40 38 30 / 14%), transparent 15%);
  }
`;
const HiddenLabel = styled.span`
  position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%);
`;
const OtherDay = styled(TextButton)`
  gap: 3px; min-height: 44px; font-size: 13px; color: var(--color-text-muted);
`;
const PhotoExample = styled.div`
  position: relative; width: min(100%, 280px); height: min(100%, 280px);
  min-height: 0; border-radius: 20px; overflow: hidden;
  img { object-fit: cover; }
`;
const StoryExample = styled.div`
  width: min(100%, 260px); max-height: 300px; min-height: 0; height: 100%;
  display: grid; grid-template-rows: minmax(0, 1fr) auto;
  gap: var(--space-4); padding: var(--space-4);
  border-radius: 20px; background: var(--color-secondary-200);
  p { font-size: var(--font-size-200); line-height: var(--line-height-body); }
`;
const StoryPhoto = styled.div`position: relative; min-height: 0; overflow: hidden; border-radius: 5px; img { object-fit: cover; }`;
const Actions = styled.div`
  display: grid; gap: var(--space-1);
  @container app-viewport (max-height: 500px) and (min-aspect-ratio: 1/1) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    > button:first-of-type { grid-column: 1 / -1; }
    > button:last-child:nth-child(2) { grid-column: 1 / -1; }
  }
`;
const NextButton = styled(PrimaryButton)`
  width: 100%; min-height: 52px;
  background: var(--color-brand-800);
  color: var(--color-neutral-100);
  white-space: normal; line-height: 1.5;
  &:hover { background: var(--color-brand-900); }
`;
const SubButton = styled(TextButton)`min-height: 44px; font-size: var(--font-size-100); white-space: normal; line-height: 1.5;`;
const ExploreButton = styled(SubButton)`color: var(--color-brand-900);`;
