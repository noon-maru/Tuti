"use client";

import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import Image from "next/image";
import Link from "next/link";
import { TutiWordmark } from "@/features/tuti/components/TutiWordmark";
import { palette } from "@/styles/tokens";
import { useEffect, useRef, useState } from "react";
import { ScreenFrame } from "@/features/tuti/components/ScreenFrame";
import { BackButton, BaseButton, ButtonLink, PrimaryButton, TextButton } from "@/features/tuti/components/buttons";
import { ANDROID_BACK_EVENT } from "@/features/tuti/navigation/androidBack";
import { exampleReadingStyles, WelcomeHarumadiSample } from "./WelcomeHarumadiSample";
import { WELCOME_GUIDE, type WelcomeGuideStep } from "@/shared/tuti/welcomeGuide";
import { WELCOME_EXAMPLES as examples, WELCOME_STORIES, type WelcomeHarumadiOrigin, type WelcomeHarumadiPage } from "@/shared/tuti/welcomeHarumadi";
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

  if (!guide) return <Entry aria-labelledby="welcome-heading" data-welcome-screen>
    <Header>
      <TutiWordmark priority />
      <ButtonLink as={Link} href={loginPath("/entry")} $tone="text" $size="compact">로그인</ButtonLink>
    </Header>
    <Moments onOpen={onBookOpen} />
    <Intro id="welcome-heading" ref={heading} tabIndex={-1}>
      반려동물과 함께하는<br />나의 하루를 기록해요.
    </Intro>
    <NextButton type="button" onClick={onRecord}>시작하기</NextButton>
  </Entry>;

  return <Frame key={guideStep ?? "welcome"} aria-labelledby="welcome-heading" data-welcome-screen>
    <Header>
      <BackButton aria-label="이용 방법 이전 화면" onClick={onGuideBack} />
      <StepCount>{guideStep! + 1} / {WELCOME_GUIDE.length}</StepCount>
    </Header>
    <Copy>
      <h1 id="welcome-heading" ref={heading} tabIndex={-1}>{guide.title}</h1>
      <p>{guide.description}</p>
    </Copy>
    <Visual>
      {guideStep === 1 ? <StoryExample aria-label="사진과 짧은 이야기 예시">
        <StoryPhoto><Image src="/welcome/cat-at-home-example-v3.webp" alt="창가 소파에서 잠든 반려묘의 일상 예시" fill sizes="220px" /></StoryPhoto>
        <p>{WELCOME_STORIES.window}</p>
      </StoryExample> : guideStep === 0 ? <PhotoExample>
        <Image src="/welcome/dog-walk-example-v3.webp" alt="반려견과 동네를 산책하는 사진 예시" fill sizes="(max-width: 600px) 70vw, 280px" />
      </PhotoExample> : <GuideBook type="button" aria-label="산책 기록 예시 펼쳐보기" onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect();
        onBookOpen({ left: rect.left, top: rect.top, width: rect.width, height: rect.height }, 1);
      }}><WelcomeHarumadiSample page="page" priority /></GuideBook>}
    </Visual>
    <Actions>
      <NextButton type="button" onClick={guideStep === 2 ? onRecord : onGuideNext}>{guideStep === 2 ? "첫 마디 남기기" : "다음"}</NextButton>
      <SubButton type="button" onClick={guideStep === 2 ? onExplore : onRecord}>{guideStep === 2 ? "나들이 찾아보기" : "바로 첫 마디 남기기"}</SubButton>
    </Actions>
  </Frame>;
}

const tapSlop = 12;
const mouseReleaseSlop = 6;

function cardPull(dy: number, limit: number) {
  const free = Math.min(80, limit);
  const remaining = limit - free;
  if (Math.abs(dy) <= free) return dy;
  if (!remaining) return Math.sign(dy) * limit;
  return Math.sign(dy) * (free + remaining * Math.tanh((Math.abs(dy) - free) / remaining));
}

function Moments({ onOpen }: { onOpen: (origin: WelcomeHarumadiOrigin, page: WelcomeHarumadiPage) => void }) {
  const [index, setIndex] = useState(0);
  const start = useRef<{
    id: number; x: number; y: number; limit: number; vertical: boolean;
    mousePeak: number;
  } | null>(null);
  const swiped = useRef(false);
  const tapDirection = useRef<1 | -1 | null>(null);
  const wheelReadyAt = useRef(0);
  const current = examples[index];
  function turn(direction: 1 | -1) {
    setIndex(currentIndex => (currentIndex + direction + examples.length) % examples.length);
  }
  function endDrag(stack: HTMLButtonElement) {
    start.current = null;
    stack.style.removeProperty("--pull");
    stack.style.removeProperty("--progress");
    delete stack.dataset.dragging;
  }
  return <Gallery aria-label="일상 기록 예시" onWheel={event => {
    if (start.current || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    if (event.deltaMode === 0 && Math.abs(event.deltaY) < 8) return;
    const now = performance.now();
    const newGesture = now >= wheelReadyAt.current;
    wheelReadyAt.current = now + 140;
    if (newGesture) turn(event.deltaY > 0 ? 1 : -1);
  }}>
    <Stack type="button" aria-live="polite"
      onKeyDown={event => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        if (!start.current) turn(event.key === "ArrowUp" ? 1 : -1);
      }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 || start.current) return;
        start.current = {
          id: event.pointerId, vertical: false, mousePeak: 0,
          x: event.clientX, y: event.clientY,
          limit: event.currentTarget.clientHeight * .5,
        };
        swiped.current = false;
        // Pointer capture retargets the click to the stack, so remember the exposed card now.
        const depth = Number((event.target as Element).closest("[data-depth]")?.getAttribute("data-depth"));
        tapDirection.current = depth > 0 ? (depth <= examples.length / 2 ? 1 : -1) : null;
        event.currentTarget.setPointerCapture(event.pointerId);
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
      onClick={event => {
        if (event.detail && swiped.current) return;
        if (event.detail && tapDirection.current) {
          turn(tapDirection.current);
          return;
        }
        const card = event.currentTarget.querySelector<HTMLElement>('[data-depth="0"]');
        const rect = card?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect();
        const date = card?.querySelector<HTMLElement>("[data-card-date]");
        const story = card?.querySelector<HTMLElement>("[data-card-story]");
        const dateBox = date?.getBoundingClientRect();
        const storyBox = story?.getBoundingClientRect();
        onOpen({
          left: rect.left, top: rect.top, width: rect.width, height: rect.height,
          card: card && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? {
            page: current.page, radius: getComputedStyle(card).borderRadius,
            date: dateBox?.height ? { left: dateBox.left, top: dateBox.top, text: date?.innerText ?? "" } : undefined,
            story: story && storyBox ? { left: storyBox.left, top: storyBox.top, width: storyBox.width, fontSize: parseFloat(getComputedStyle(story).fontSize) } : undefined,
          } : undefined,
        }, current.page);
      }}>
      {examples.map((item, position) => (
        <Moment key={item.page} aria-hidden={position !== index}
          data-depth={(position - index + examples.length) % examples.length}>
          {item.photo && <Image src={item.photo} alt={item.alt} fill sizes="(max-width: 480px) 90vw, 420px"
            priority={position === 0} draggable={false} />}
          <Caption data-photo={item.photo ? "" : undefined} data-story={item.story ? "" : undefined}>
            <span data-card-date>6월 {item.day}일</span>
            {item.story && <span data-card-story>{item.story}</span>}
          </Caption>
        </Moment>
      ))}
      <HiddenLabel>예시 {current.page}쪽 펼쳐보기</HiddenLabel>
    </Stack>
  </Gallery>;
}

const Entry = styled(ScreenFrame)`
  display: grid;
  grid-template-rows: auto minmax(280px, 1fr) auto auto;
  gap: clamp(10px, 2.6cqh, 26px);
  background: var(--color-surface);
  overflow: hidden auto;
  --screen-padding-top: calc(clamp(12px, 3.6cqh, 36px) + var(--app-safe-area-top, 0px));
  --screen-padding-bottom: calc(clamp(18px, 4cqh, 36px) + var(--app-safe-area-bottom, 0px));
  @container app-viewport (max-height: 620px) { gap: 8px; }
  @container app-viewport (min-aspect-ratio: 1/1) and (max-height: 540px) {
    grid-template: auto minmax(0, 1fr) auto / 1fr 1fr;
    > header { grid-column: 1 / -1; }
    > section { grid-row: 2 / 4; }
    > h1 { align-self: center; font-size: clamp(16px, 4.2cqw, 24px); }
  }
`;
const Intro = styled.h1`
  text-align: center; font-family: var(--font-emotional);
  font-size: clamp(21px, 6.2cqw, 27px); line-height: 1.42;
  font-weight: 600; letter-spacing: var(--letter-spacing-heading);
  margin: 0 0 1cqh; word-break: keep-all;
  &:focus { outline: none; }
`;
const Gallery = styled.section`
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
const Stack = styled(BaseButton)`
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
  &[data-dragging="previous"] [data-depth="4"] {
    z-index: 4;
    @media (prefers-reduced-motion: no-preference) {
      transition: none;
      --rest: calc(1 - var(--progress));
    }
  }
`;
const Moment = styled.span`
  position: absolute; inset: 0; border-radius: inherit; overflow: hidden;
  background: var(--color-secondary-200);
  box-shadow: 0 8px 20px rgb(27 34 42 / 10%);
  img { object-fit: cover; pointer-events: none; }
  &[data-depth="0"] { z-index: 5; }
  &[data-depth="1"] { --offset: -12%; --tilt: 1.5deg; }
  &[data-depth="2"] { --offset: -24%; --tilt: -1.6deg; }
  &[data-depth="3"] { --offset: 24%; --tilt: 1.4deg; }
  &[data-depth="4"] { --offset: 12%; --tilt: -1.2deg; }
  &[data-depth="1"], &[data-depth="4"] { z-index: 2; --shrink: .05; --fade: .12; }
  &[data-depth="2"], &[data-depth="3"] { z-index: 1; --shrink: .1; --fade: .26; }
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
const Caption = styled.span`
  [data-depth]:not([data-depth="0"]) & { opacity: 0; }
  @media (prefers-reduced-motion: no-preference) { transition: opacity 180ms ease; }
  position: absolute; inset: 0;
  display: flex; flex-direction: column; justify-content: center;
  text-align: left; padding: 8%; white-space: pre-line; word-break: keep-all;
  font-size: clamp(16px, 5cqw, 22px); line-height: 1.5;
  font-family: var(--font-emotional); font-weight: 600;
  color: var(--color-text);
  [data-card-date] { font: 400 13px/1.5 var(--font-sans); margin-bottom: 8px; }
  [data-card-story] { align-self: flex-start; }
  @container (max-height: 260px) {
    font-size: 13px; padding: 6%;
    [data-card-date] { display: none; }
  }
  &[data-photo] {
    justify-content: flex-end; color: white;
    text-shadow: 0 1px 4px rgb(9 13 18 / 45%);
  }
  &[data-photo][data-story] {
    background: linear-gradient(transparent 38%, rgb(9 13 18 / 48%) 72%, rgb(9 13 18 / 80%));
  }
  &[data-photo]:not([data-story]) span {
    margin-bottom: 0;
    text-shadow: 0 1px 3px rgb(9 13 18 / 85%);
  }
`;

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
  container-type: size;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
`;
const GuideBook = styled(BaseButton)`
  ${exampleReadingStyles}
  padding: 0; background: transparent; width: min(80%, 68cqh, 300px);
`;
const HiddenLabel = styled.span`
  position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%);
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
