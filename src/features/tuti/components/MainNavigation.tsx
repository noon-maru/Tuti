"use client";

import styled from "@emotion/styled";
import { BookOpen, Compass, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { BaseButton } from "@/features/tuti/components/buttons";
import { useSession } from "@/features/tuti/hooks/useSession";
import { useHarumadiLibrary } from "@/features/tuti/hooks/useHarumadiLibrary";
import { MADI_COMPOSE_COPY } from "@/shared/tuti/madiFields";

export function MainNavigation({ active }: {
  active: "harumadi" | "explore";
}) {
  const router = useRouter();
  const ownerId = useSession()?.userId;
  const { isFirstMadi } = useHarumadiLibrary(ownerId);
  return <Bar data-main-navigation>
    <Navigation aria-label="주요 화면">
      <Destination type="button" aria-current={active === "harumadi" ? "page" : undefined}
        onClick={() => { if (active !== "harumadi") router.replace("/"); }}>
        <span><BookOpen size={24} strokeWidth={1.7} aria-hidden="true" /></span>책장
      </Destination>
      <CreateButton type="button" aria-description={isFirstMadi ? undefined : MADI_COMPOSE_COPY.chooseAfterSave}
        onClick={() => router.push(`/madi/new?from=${active === "harumadi" ? "library" : "explore"}`)}>
        <Plus size={18} strokeWidth={1.8} aria-hidden="true" />마디 남기기
      </CreateButton>
      <Destination type="button" aria-current={active === "explore" ? "page" : undefined}
        onClick={() => { if (active !== "explore") router.replace("/explore"); }}>
        <span><Compass size={24} strokeWidth={1.7} aria-hidden="true" /></span>나들이
      </Destination>
    </Navigation>
  </Bar>;
}

const Bar = styled.footer`
  --main-navigation-label-size: 12px; --main-navigation-create-size: 14px;
  --main-navigation-item-height: 56px; --main-navigation-create-height: 52px;
  --main-navigation-icon-size: 24px;
  position: relative; flex: none; pointer-events: none;
  margin-top: -8px;
  padding: 0 max(14px, var(--app-safe-area-right, 0px)) calc(var(--app-navigation-bottom-space, 10px) + var(--app-safe-area-bottom, 0px)) max(14px, var(--app-safe-area-left, 0px));
`;
const Navigation = styled.nav`
  display: grid; grid-template-columns: minmax(56px, 1fr) minmax(max-content, 1.65fr) minmax(56px, 1fr);
  gap: 6px; align-items: center; max-width: 440px; margin: 0 auto; padding: 5px 6px;
  pointer-events: auto; border-radius: 36px;
  --navigation-glass-base: var(--main-navigation-background, var(--color-surface));
  background-color: var(--navigation-glass-base);
  background-image: linear-gradient(175deg, rgb(255 255 255 / .76), rgb(255 255 255 / 0) 62%);
  border: 1px solid rgb(67 91 113 / .14);
  box-shadow: inset 0 1px 1px rgb(255 255 255 / .85), 0 5px 18px rgb(38 62 85 / .12);
  @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    background-color: color-mix(in srgb, var(--navigation-glass-base) 82%, transparent);
    -webkit-backdrop-filter: blur(18px) saturate(1.2);
    backdrop-filter: blur(18px) saturate(1.2);
  }
  > button:focus-visible { outline: 2px solid var(--color-brand-700); outline-offset: 2px; }
  > button { transition: background-color 180ms ease-out, transform 180ms ease-out; }
  > button:active { transform: scale(.97); }
  @media (prefers-reduced-motion: reduce) {
    > button { transition: none; }
    > button:active { transform: none; }
  }
  @media (prefers-reduced-transparency: reduce) {
    background-color: var(--navigation-glass-base);
    -webkit-backdrop-filter: none; backdrop-filter: none;
  }
  @media (forced-colors: active) { border-color: ButtonText; }
`;
const Destination = styled(BaseButton)`
  min-width: 0; min-height: var(--main-navigation-item-height); display: grid; justify-items: center; align-content: center; gap: 3px;
  padding: 0; border-radius: 28px; background: transparent; color: var(--color-text-muted); font-size: var(--main-navigation-label-size); line-height: 1.4;
  > span { display: grid; place-items: center; }
  svg { width: var(--main-navigation-icon-size); height: var(--main-navigation-icon-size); }
  @media (hover: hover) { &:hover { background-color: var(--color-brand-100); } }
  &[aria-current="page"] { background-color: var(--color-brand-100); color: var(--color-brand-900); font-weight: 600; }
  @media (forced-colors: active) { &[aria-current="page"] { border: 1px solid Highlight; } }
`;
const CreateButton = styled(BaseButton)`
  min-width: 0; min-height: var(--main-navigation-create-height); display: inline-flex; align-items: center; justify-content: center; gap: 5px;
  padding: 10px 8px; border-radius: 28px; background-color: var(--color-brand-300); color: var(--color-brand-1000);
  background-image: linear-gradient(174deg, rgb(255 255 255 / .36), rgb(255 255 255 / 0) 72%);
  font-size: var(--main-navigation-create-size); font-weight: 600; line-height: 1.5; white-space: nowrap;
  @media (hover: hover) { &:hover { background-color: var(--color-brand-400); } }
`;
