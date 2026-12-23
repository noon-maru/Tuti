"use client";

import styled from "@emotion/styled";
import type { ComponentProps } from "react";
import { inputControlStyles } from "@/shared/ui/typography";
import { MADI_STORY_LIMIT } from "@/shared/tuti/madiStory";
import { MADI_FIELD_COPY } from "@/shared/tuti/madiFields";

// Keep a native textarea for Korean composition, selection and undo. When the
// field is idle the same text can show the exact title boundary, even if wrapped.
export function MadiStoryInput({ titleText, value, ...props }: ComponentProps<"textarea"> & { titleText: string; value: string }) {
  return <Sheet data-long-story={value.length >= 220 || value.split("\n").length >= 8 ? "" : undefined}>
    {/* Size the native editor without resetting its scroll position during IME input. */}
    <Mirror aria-hidden="true">{value}{"\u200b"}</Mirror>
    <Input {...props} value={value} maxLength={MADI_STORY_LIMIT} placeholder={MADI_FIELD_COPY.storyPlaceholder} />
    {titleText && <Reading aria-hidden="true">
      <strong data-madi-source="title">{titleText}</strong>
      <span data-madi-source="content">{value.slice(titleText.length + 1)}</span>
    </Reading>}
  </Sheet>;
}

const Sheet = styled.div`
  display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0;
  > * {
    grid-area: 1 / 1; min-width: 0; margin: 0; padding: 10px 4px;
    white-space: pre-wrap; overflow-wrap: anywhere; word-break: normal;
    font: 400 16px/1.75 var(--font-sans); letter-spacing: normal;
  }
  &:focus-within > span { visibility: hidden; }
  &:not(:focus-within) > textarea:has(+ span) { opacity: 0; }
  @media (prefers-reduced-motion: no-preference) {
    &:not(:focus-within) strong { animation: settle-title 190ms ease-out; }
    @keyframes settle-title { from { opacity: .65; transform: translateY(2px); } }
  }
`;
const Mirror = styled.div`visibility: hidden; pointer-events: none;`;
const Input = styled.textarea`
  ${inputControlStyles}
  min-height: 160px; height: 100%; padding: 10px 4px; border: 0; border-radius: 4px;
  background: transparent; font-size: 16px; line-height: 1.75; resize: none;
  @container app-viewport (max-height: 620px) { min-height: 130px; }
`;
const Reading = styled.span`
  pointer-events: none;
  > span { display: block; }
  strong { display: block; font: 600 18px/1.55 var(--font-emotional); margin-bottom: 6px; }
`;
