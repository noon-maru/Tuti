"use client";

import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { useId, useRef, type ReactNode } from "react";
import { Share2, X } from "lucide-react";
import { BaseButton } from "@/features/tuti/components/buttons";
import { AppDialogFrame } from "@/shared/ui/AppDialogFrame";

export function ShareTrigger({ subject, onOpen }: { subject: "마디" | "장소"; onOpen: () => void }) {
  return <Trigger type="button" aria-haspopup="dialog" aria-label={`${subject} 공유하기`} onClick={onOpen}>
    <Share2 size={17} strokeWidth={1.7} aria-hidden="true" />공유
  </Trigger>;
}

const Trigger = styled(BaseButton)`
  display: inline-flex; flex: none; align-items: center; justify-content: center;
  min-height: 44px; gap: 6px; padding: 0 8px; border-radius: 12px;
  background: transparent; color: var(--color-brand-1000); font-size: 14px; font-weight: 600;
  &:hover, &:active { background: var(--color-brand-100); }
  &:focus-visible { outline: 2px solid var(--color-focus-ring); outline-offset: -2px; }
`;

const revealPreview = keyframes`
  from { opacity: .65; transform: translateY(6px) scale(.98); }
  to { opacity: 1; transform: none; }
`;

export const SharePreview = styled.div`
  @media (prefers-reduced-motion: no-preference) {
    animation: ${revealPreview} 240ms ease-out;
  }
`;

export function ShareDialogFrame({ children, dismissEnabled = true, onClose, title }: {
  children: ReactNode; dismissEnabled?: boolean; onClose: () => void; title: string;
}) {
  const id = useId(), close = useRef<HTMLButtonElement>(null);
  return <AppDialogFrame role="dialog" titleId={id} initialFocus={close} onCancel={onClose} dismissEnabled={dismissEnabled}>
    <DialogHeader><HeaderSpacer /><h2 id={id}>{title}</h2>
      <CloseButton ref={close} type="button" aria-label={`${title} 닫기`} disabled={!dismissEnabled} onClick={onClose}><X size={20} aria-hidden="true" /></CloseButton>
    </DialogHeader>
    {children}
  </AppDialogFrame>;
}

const DialogHeader = styled.header`display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; align-items: center; h2 { text-align: center; }`;
const HeaderSpacer = styled.span`width: 44px; height: 44px;`;
const CloseButton = styled(BaseButton)`width: 44px; height: 44px; padding: 0; border-radius: 999px; background: transparent; color: var(--color-text-muted); display: grid; place-items: center; &:focus-visible { outline: 2px solid var(--color-brand-700); outline-offset: -2px; }`;
