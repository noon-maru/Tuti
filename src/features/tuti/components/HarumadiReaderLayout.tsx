"use client";

import styled from "@emotion/styled";
import { screenTitleStyles, bodyCopyStyles, captionStyles } from "@/shared/ui/typography";
import { ScreenFrame } from "./ScreenFrame";

export const Frame = styled(ScreenFrame)<{ $openingSpread?: boolean }>`position: relative; inset: auto; height: 100%; padding: 0; background: ${({ $openingSpread }) => $openingSpread ? "transparent" : "var(--color-surface)"}; color: var(--color-text);`;
export const Header = styled.header<{ $creating?: boolean; $reading?: boolean; $standard?: boolean; $pdf?: boolean }>`flex: none; display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: calc(12px + var(--app-safe-area-top, 0px)) var(--screen-padding-right) 0 var(--screen-padding-left); min-height: 50px;
  ${({ $reading }) => $reading && `padding-top: calc(40px + var(--app-safe-area-top, 0px)); @container app-viewport (max-height: 620px) { padding-top: calc(24px + var(--app-safe-area-top, 0px)); }`}
  ${({ $standard }) => $standard && `padding-top: var(--screen-padding-top);`}
  ${({ $pdf }) => $pdf && `justify-content: flex-start; gap: 4px;`}
  ${({ $creating }) => $creating && `@container app-viewport (max-height: 719px) { padding-top: calc(6px + var(--app-safe-area-top, 0px)); min-height: 44px; }`}
`;
export const Body = styled.div<{ $reading: boolean; $creating?: boolean; $pdf?: boolean }>`flex: 1; min-height: 0; overflow-y: auto; padding: ${({ $reading, $creating }) => $reading ? "12px calc(var(--reader-outside-inset) + var(--app-safe-area-right, 0px)) 12px calc(var(--reader-outside-inset) + var(--app-safe-area-left, 0px))" : $creating ? "22px var(--screen-padding-right) 20px var(--screen-padding-left)" : "22px var(--screen-padding-right) 28px var(--screen-padding-left)"}; ${({ $reading }) => $reading && "display: flex; flex-direction: column;"} overscroll-behavior: contain; &:has([data-order-editor]) { overflow-anchor: none; } h1 { ${screenTitleStyles} margin: 8px 0 12px; } > p { ${bodyCopyStyles} color: var(--color-text-muted); white-space: pre-line; } .hint { ${captionStyles} }
  ${({ $pdf }) => $pdf && `padding-top: 12px; > p { font-size: var(--ui-caption-size); line-height: 1.6; }`}
  ${({ $reading }) => $reading && `
    --reader-outside-inset: 36px;
    @container app-viewport (max-width: 340px) { --reader-outside-inset: 28px; }
  `}
  ${({ $creating }) => $creating && `@container app-viewport (max-height: 719px) { padding: 10px var(--screen-padding-right) 12px var(--screen-padding-left); }`}
`;
export const ReaderTools = styled.nav`display: flex; flex: none; flex-wrap: wrap; gap: 10px; padding: 12px calc(16px + var(--app-safe-area-right, 0px)) calc(16px + var(--app-safe-area-bottom, 0px)) calc(16px + var(--app-safe-area-left, 0px)); > button { flex: 1 1 auto; min-width: 0; } svg { flex: none; }`;
