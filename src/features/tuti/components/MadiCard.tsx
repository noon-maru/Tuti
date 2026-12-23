"use client";

import styled from "@emotion/styled";
import { BaseButton } from "./buttons";

export const MadiCard = styled(BaseButton)`
  position: relative; display: block; padding: 0; border-radius: inherit; overflow: hidden;
  background: var(--color-secondary-200);
  box-shadow: 0 8px 20px rgb(27 34 42 / 10%);
  img { object-fit: cover; pointer-events: none; }
`;
export const MadiCardCaption = styled.span`
  [data-depth]:not([data-depth="0"]) & { opacity: 0; }
  @media (prefers-reduced-motion: no-preference) { transition: opacity 180ms ease; }
  position: absolute; inset: 0;
  display: flex; flex-direction: column; justify-content: center;
  text-align: left; padding: 8%; white-space: pre-line; word-break: keep-all;
  font-size: clamp(16px, 5cqw, 22px); line-height: 1.5;
  font-family: var(--font-emotional); font-weight: 600;
  color: var(--color-text);
  [data-card-date] { font: 400 13px/1.5 var(--font-sans); margin-bottom: 8px; }
  [data-card-story] {
    align-self: flex-start; overflow-wrap: anywhere; overflow: hidden;
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  }
  @container (max-height: 260px) {
    font-size: 13px; padding: 6%;
    &[data-story] [data-card-date] { display: none; }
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
