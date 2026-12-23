"use client";

import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { BookOpen, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { MadiCardStack } from "@/features/tuti/components/MadiCardStack";
import { TutiWordmark } from "@/features/tuti/components/TutiWordmark";
import { palette } from "@/styles/tokens";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ScreenFrame } from "@/features/tuti/components/ScreenFrame";
import { BackButton, BaseButton, ButtonLink, PrimaryButton, TextButton } from "@/features/tuti/components/buttons";
import { ANDROID_BACK_EVENT } from "@/features/tuti/navigation/androidBack";
import { exampleReadingStyles, WelcomeHarumadiSample } from "./WelcomeHarumadiSample";
import { WELCOME_GUIDE, type WelcomeGuideStep } from "@/shared/tuti/welcomeGuide";
import { WELCOME_EXAMPLES as examples, WELCOME_STORIES, type WelcomeHarumadiOrigin, type WelcomeHarumadiPage } from "@/shared/tuti/welcomeHarumadi";
import { loginPath } from "@/lib/loginContinuation";

let entryShown = false;

function useEntryEntrance(isEntry: boolean) {
  const entry = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const root = entry.current;
    const logo = root?.querySelector("header img");
    if (!root || !logo || !isEntry || entryShown) return;
    if (typeof root.animate !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      entryShown = true;
      return;
    }
    const animations: Animation[] = [];
    const stop = () => animations.forEach(animation => animation.cancel());
    const events = ["pointerdown", "wheel", "keydown"];
    // Strict Mode may clean up after the first paint. Cleanup alone isn't a skip.
    const skip = () => {
      entryShown = true;
      stop();
    };
    const timing = { easing: "cubic-bezier(.18,.78,.2,1)", fill: "backwards" } as const;
    const hold = 1000;
    const revealCards = hold + 310;
    const screen = root.getBoundingClientRect();
    const mark = logo.getBoundingClientRect();
    const x = screen.left + screen.width / 2 - (mark.left + mark.width / 2);
    const y = screen.top + screen.height / 2 - (mark.top + mark.height / 2);
    const rise = logo.animate([{ transform: `translate(${x}px, ${y}px)` }, {}],
      { ...timing, delay: hold, duration: 680, easing: "cubic-bezier(.55,0,.16,1)" });
    rise.onfinish = () => { entryShown = true; };
    animations.push(rise, logo.animate([{ opacity: 0 }, { opacity: 1 }],
      { duration: 480, easing: "ease-in-out", fill: "backwards" }));
    root.querySelectorAll("header h1, footer").forEach(element => {
      const action = element.matches("footer");
      animations.push(element.animate([{
        opacity: 0, transform: "translateY(10px)", visibility: action ? "hidden" : "visible",
      }, {}], { ...timing, duration: 410, delay: hold + (action ? 390 : 510) }));
    });
    // A tap on the splash should skip it, never open a still-invisible card.
    const gallery = root.querySelector(":scope > section");
    if (gallery) animations.push(gallery.animate([{ visibility: "hidden" }, {}],
      { ...timing, duration: 1, delay: revealCards }));
    const layers = root.querySelectorAll<HTMLElement>("[data-depth]");
    const settle = 520;
    const stagger = 85;
    layers.forEach(layer => {
      const depth = Math.abs(Number(layer.dataset.depth));
      animations.push(layer.animate([{
        opacity: 0,
        transform: depth ? "translateY(0) scale(.93) rotate(0deg)" : "translateY(10px) scale(.98)",
      }, {}], { ...timing, duration: settle, delay: revealCards + depth * stagger }));
    });
    const hint = root.querySelector("[data-book-hint]");
    const stackReady = revealCards + settle + Math.floor(layers.length / 2) * stagger;
    if (hint) animations.push(hint.animate([{ opacity: 0 }, { opacity: 1 }],
      { ...timing, delay: stackReady + 200, duration: 380 }));
    events.forEach(type => root.addEventListener(type, skip, { capture: true, once: true }));
    return () => {
      rise.onfinish = null;
      events.forEach(type => root.removeEventListener(type, skip, true));
      stop();
    };
  }, [isEntry]);
  return entry;
}

export function WelcomeScreen({ onRecord, onExplore, guideStep, onGuideNext, onGuideBack, onBookOpen }: {
  onRecord: () => void;
  onExplore: () => void;
  guideStep: WelcomeGuideStep | null;
  onGuideNext: () => void;
  onGuideBack: () => void;
  onBookOpen: (origin: WelcomeHarumadiOrigin | null, page: WelcomeHarumadiPage) => void;
}) {
  const entry = useEntryEntrance(guideStep === null);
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

  if (!guide) return <Entry ref={entry} aria-labelledby="welcome-heading" data-welcome-screen>
    <Masthead>
      <TutiWordmark priority />
      <Intro id="welcome-heading" ref={heading} tabIndex={-1}>
        반려동물과 함께하는<br />나의 하루를 기록해요.
      </Intro>
    </Masthead>
    <Moments onOpen={onBookOpen} />
    <EntryActions>
      <NextButton type="button" onClick={onRecord}>시작하기</NextButton>
      <ButtonLink as={Link} href={loginPath("/entry")} $tone="text" $size="compact">이미 계정이 있다면 로그인</ButtonLink>
    </EntryActions>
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

function Moments({ onOpen }: { onOpen: (origin: WelcomeHarumadiOrigin, page: WelcomeHarumadiPage) => void }) {
  const [index, setIndex] = useState(0);
  return <MadiCardStack label="일상 기록 예시" count={examples.length} index={index}
    itemKey={position => examples[position].page}
    onMove={direction => setIndex(previous => (previous + direction + examples.length) % examples.length)}>
    {(position, active) => {
      const current = examples[position];
      return <Moment type="button" tabIndex={active ? 0 : -1} aria-live={active ? "polite" : undefined} onClick={event => {
        const card = event.currentTarget;
        const rect = event.currentTarget.getBoundingClientRect();
        const date = card.querySelector<HTMLElement>("[data-card-date]");
        const story = card.querySelector<HTMLElement>("[data-card-story]");
        const dateBox = date?.getBoundingClientRect();
        const storyBox = story?.getBoundingClientRect();
        onOpen({
          left: rect.left, top: rect.top, width: rect.width, height: rect.height,
          card: !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? {
            page: current.page, radius: getComputedStyle(card).borderRadius,
            date: dateBox?.height ? { left: dateBox.left, top: dateBox.top, text: date?.innerText ?? "" } : undefined,
            story: story && storyBox ? { left: storyBox.left, top: storyBox.top, width: storyBox.width, fontSize: parseFloat(getComputedStyle(story).fontSize) } : undefined,
          } : undefined,
        }, current.page);
      }}>
        <Image src={current.photo} alt={current.alt} fill sizes="(max-width: 480px) 90vw, 420px"
          priority={position === 0} draggable={false} />
        <Caption data-photo="" data-story={current.story ? "" : undefined}>
          <span data-card-date>6월 {current.day}일</span>
          {current.story && <span data-card-story>{current.story}</span>}
          {active && <BookHint data-book-hint>
            <BookOpen size={15} strokeWidth={1.7} aria-hidden="true" />
            책으로 펼쳐보기
            <ChevronRight size={18} strokeWidth={2.6} aria-hidden="true" />
          </BookHint>}
        </Caption>
        <HiddenLabel>예시 {current.page}쪽</HiddenLabel>
      </Moment>;
    }}
  </MadiCardStack>;
}

const Entry = styled(ScreenFrame)`
  display: grid;
  grid-template-rows: auto minmax(200px, 1fr) auto;
  gap: clamp(8px, 2cqh, 20px);
  background: var(--color-surface);
  overflow: hidden auto;
  --screen-padding-top: calc(clamp(20px, 6cqh, 64px) + var(--app-safe-area-top, 0px));
  --screen-padding-bottom: calc(clamp(8px, 2cqh, 24px) + var(--app-safe-area-bottom, 0px));
  > section { width: 92%; justify-self: center; }
  @container app-viewport (min-aspect-ratio: 1/1) and (max-height: 540px) {
    grid-template: 1fr 1fr / 1fr 1fr;
    > section { grid-area: 1 / 1 / 3 / 2; }
    > header { align-self: center; }
    > footer { align-self: center; }
  }
`;
const Masthead = styled.header`
  display: grid; justify-items: center;
  gap: clamp(12px, 2cqh, 20px);
  img { width: clamp(78px, 12cqh, 104px); height: auto; }
`;
const EntryActions = styled.footer`
  display: grid; justify-items: center; gap: 4px;
  a { min-height: 44px; }
`;
const Intro = styled.h1`
  text-align: center; font-family: var(--font-emotional);
  font-size: clamp(18px, 5.5cqw, 23px); line-height: 1.42;
  font-weight: 600; letter-spacing: var(--letter-spacing-heading);
  margin: 0; word-break: keep-all;
  &:focus { outline: none; }
`;
const Moment = styled(BaseButton)`
  position: relative; display: block; padding: 0; border-radius: inherit; overflow: hidden;
  background: var(--color-secondary-200);
  box-shadow: 0 8px 20px rgb(27 34 42 / 10%);
  img { object-fit: cover; pointer-events: none; }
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
    background: linear-gradient(transparent 30%, rgb(9 13 18 / 50%) 66%, rgb(9 13 18 / 80%));
  }
  &[data-photo]:not([data-story]) span {
    margin-bottom: 0;
    text-shadow: 0 1px 3px rgb(9 13 18 / 85%);
  }
`;

const chevronNudge = keyframes`
  0%, 80%, 100% { transform: translateX(0); }
  40% { transform: translateX(3px); }
`;
const BookHint = styled.span`
  display: inline-flex; align-items: center; align-self: flex-start; gap: 5px;
  margin-top: 14px; font: 700 13px/1.5 var(--font-sans);
  text-shadow: 0 1px 3px rgb(9 13 18 / 90%);
  svg { filter: drop-shadow(0 1px 2px rgb(9 13 18 / 75%)); }
  @media (prefers-reduced-motion: no-preference) {
    svg:last-child { animation: ${chevronNudge} 860ms ease-in-out infinite; }
  }
  @container (max-height: 340px) { margin-top: 8px; }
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
