"use client";

import styled from "@emotion/styled";
import type { ComponentProps } from "react";
import { inputControlStyles } from "@/shared/ui/typography";
import { MADI_STORY_LIMIT } from "@/shared/tuti/madiStory";
import { MADI_FIELD_COPY } from "@/shared/tuti/madiFields";

// Keep a native textarea for Korean composition, selection and undo. When the
// field is idle the same text can show the exact title boundary, even if wrapped.
export function MadiStoryInput({ titleText, value, ...props }: ComponentProps<"textarea"> & { titleText: string; value: string }) {
  return <Sheet>
    <Input {...props} value={value} maxLength={MADI_STORY_LIMIT} placeholder={MADI_FIELD_COPY.storyPlaceholder} />
    {titleText && <Reading aria-hidden="true">
      <strong data-madi-source="title">{titleText}</strong>
      <span data-madi-source="content">{value.slice(titleText.length + 1)}</span>
    </Reading>}
  </Sheet>;
}

const Sheet = styled.div`
  position: relative; min-width: 0;
  &:focus-within > span { display: none; }
  &:not(:focus-within) > textarea:has(+ span) { opacity: 0; }
`;
const Input = styled.textarea`
  ${inputControlStyles}
  min-height: 160px; padding: 10px 4px; border: 0; border-radius: 4px;
  background: transparent; font-size: 16px; line-height: 1.75; resize: vertical;
  @container app-viewport (max-height: 620px) { min-height: 130px; }
`;
const Reading = styled.span`
  position: absolute; inset: 0; pointer-events: none; padding: 10px 4px; overflow: hidden;
  white-space: pre-wrap; overflow-wrap: anywhere; font: 400 16px/1.75 var(--font-sans);
  strong { display: block; font: 600 18px/1.55 var(--font-emotional); margin-bottom: 6px; }
`;
