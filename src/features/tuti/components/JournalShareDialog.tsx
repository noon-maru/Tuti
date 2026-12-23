"use client";

import styled from "@emotion/styled";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";

import { BaseButton, PrimaryButton } from "@/features/tuti/components/buttons";
import { JournalLocationLabel } from "@/features/tuti/components/JournalLocationLabel";
import { JournalPublicationConsentDialog } from "@/features/tuti/components/JournalPublicationConsentDialog";
import { ShareDialogFrame, SharePreview } from "@/features/tuti/components/ShareDialogFrame";
import {
  createJournalShareFilename,
  downloadJournalPng,
  isNativeSharePlatform,
  shareJournalPng,
} from "@/lib/journalShare";
import { embedJournalShareMetadata } from "@/lib/pngMetadata";
import {
  finalizeJournalShareTrace,
  issueJournalShareTrace,
} from "@/lib/tutiApi";
import type {
  JournalShareTraceIssue,
  TutiJournalEntry,
} from "@/shared/api/journal";
import { palette } from "@/styles/tokens";

const SHARE_WIDTH = 1080;
const SHARE_HEIGHT = 1350;

export function JournalShareDialog({
  entry,
  publicationEnabled,
  onClose,
  onCopyPublicLink,
  onPublish,
  onSharePublicLink,
  onUnpublish,
}: {
  entry: TutiJournalEntry;
  publicationEnabled: boolean;
  onClose: () => void;
  onCopyPublicLink: () => void | Promise<void>;
  onPublish: () => void | Promise<void>;
  onSharePublicLink: () => void | Promise<void>;
  onUnpublish: () => void | Promise<void>;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const traceRequestRef = useRef<{
    entryId: string;
    promise: Promise<JournalShareTraceIssue>;
  } | null>(null);
  const pngRequestRef = useRef<{
    traceId: string;
    promise: Promise<Blob>;
  } | null>(null);
  const [previewScale, setPreviewScale] = useState(1);
  const [png, setPng] = useState<Blob | null>(null);
  const [shareImageUrl, setShareImageUrl] = useState<string | null>(
    entry.image ? null : "",
  );
  const [trace, setTrace] = useState<JournalShareTraceIssue | null>(
    null,
  );
  const [status, setStatus] = useState<
    "creating" | "ready" | "sharing" | "error"
  >("creating");
  const [message, setMessage] = useState(
    "공유 이미지를 준비하고 있어요.",
  );
  const [publicationConsentOpen, setPublicationConsentOpen] = useState(false);
  const nativePlatform = isNativeSharePlatform();

  useEffect(() => {
    if (!entry.image) return;

    let active = true;

    void fetch(entry.image, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) {
          throw new Error("마디 사진을 불러오지 못했어요.");
        }
        return response.blob();
      })
      .then(readBlobAsDataUrl)
      .then((dataUrl) => {
        if (!active) return;
        setShareImageUrl(dataUrl);
      })
      .catch(() => {
        if (!active) return;
        setStatus("error");
        setMessage("마디 사진을 공유 이미지로 불러오지 못했어요.");
      });

    return () => {
      active = false;
    };
  }, [entry.image]);

  useLayoutEffect(() => {
    const preview = previewRef.current;

    if (!preview) return;

    const updateScale = () => {
      setPreviewScale(preview.clientWidth / SHARE_WIDTH);
    };
    const observer = new ResizeObserver(updateScale);

    updateScale();
    observer.observe(preview);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const request =
      traceRequestRef.current?.entryId === entry.id
        ? traceRequestRef.current.promise
        : issueJournalShareTrace(entry.id);

    traceRequestRef.current = {
      entryId: entry.id,
      promise: request,
    };

    void request
      .then((issuedTrace) => {
        if (cancelled) return;

        setTrace(issuedTrace);
        setMessage("공유 이미지를 준비하고 있어요.");
      })
      .catch((error: unknown) => {
        if (cancelled) return;

        setStatus("error");
        setMessage(
          error instanceof Error
            ? error.message
            : "공유 이미지 추적 번호를 만들지 못했어요.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [entry.id]);

  useEffect(() => {
    if (!trace || shareImageUrl === null) return;

    let cancelled = false;

    const createPng = async (): Promise<Blob> => {
      const card = cardRef.current;

      if (!card) {
        throw new Error("공유 이미지 화면을 준비하지 못했어요.");
      }

      await document.fonts.ready;
      await waitForImages(card);
      await waitForPaint();

      const { toBlob } = await import("html-to-image");
      const image = await toBlob(card, {
        backgroundColor: palette.neutral[200],
        cacheBust: true,
        height: SHARE_HEIGHT,
        includeQueryParams: true,
        pixelRatio: 1,
        preferredFontFormat: "woff2",
        width: SHARE_WIDTH,
      });

      if (!image) {
        throw new Error("공유 이미지를 생성하지 못했어요.");
      }

      const finalizedTrace = await finalizeJournalShareTrace(
        entry.id,
        trace.traceId,
        image,
      );
      return embedJournalShareMetadata({
        entry,
        png: image,
        trace: finalizedTrace,
      });
    };
    const request =
      pngRequestRef.current?.traceId === trace.traceId
        ? pngRequestRef.current.promise
        : createPng();

    pngRequestRef.current = {
      traceId: trace.traceId,
      promise: request,
    };

    void request
      .then((tracedImage) => {
        if (cancelled) return;
        setPng(tracedImage);
        setStatus("ready");
        const excerpts = cardRef.current?.querySelectorAll<HTMLElement>("[data-share-excerpt]") ?? [];
        const clipped = Array.from(excerpts).some(node => node.scrollHeight > node.clientHeight + 1);
        setMessage(clipped ? "긴 글은 미리보기에 보이는 부분만 이미지에 담겨요." : "공유할 이미지가 준비됐어요.");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStatus("error");
        setMessage(
          error instanceof Error
            ? error.message
            : "공유 이미지를 생성하지 못했어요.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [entry, shareImageUrl, trace]);

  const shareImage = async () => {
    if (!png || status === "sharing") return;

    setStatus("sharing");
    setMessage("공유 화면을 열고 있어요.");

    try {
      const result = await shareJournalPng(png, entry);

      if (result === "downloaded") {
        setMessage("공유를 지원하지 않아 이미지로 저장했어요.");
      } else if (result === "cancelled") {
        setMessage("공유를 취소했어요.");
      } else {
        setMessage("공유 이미지가 전달됐어요.");
      }
      setStatus("ready");
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "공유 화면을 열지 못했어요.",
      );
    }
  };

  return (
    <>
      <ShareDialogFrame
        title="마디 공유하기"
        dismissEnabled={!publicationConsentOpen}
        onClose={onClose}
      >
          <Preview ref={previewRef}>
            <PreviewScale
              style={{ transform: `scale(${previewScale})` }}
            >
              <JournalShareCard
                cardRef={cardRef}
                entry={entry}
                imageUrl={shareImageUrl || null}
                traceCode={trace?.shortCode}
              />
            </PreviewScale>
          </Preview>

          <ShareStatus
            role={status === "error" ? "alert" : "status"}
            $error={status === "error"}
          >
            {message}
          </ShareStatus>

          <Actions $single={nativePlatform}>
            <ShareButton
              type="button"
              disabled={!png || status === "sharing"}
              onClick={() => void shareImage()}
            >
              {status === "sharing" ? "공유하는 중" : "이미지 공유하기"}
            </ShareButton>
            {!nativePlatform && (
              <DownloadButton
                type="button"
                disabled={!png}
                onClick={() => {
                  if (!png) return;
                  downloadJournalPng(
                    png,
                    createJournalShareFilename(entry),
                  );
                  setMessage("이미지를 저장했어요.");
                }}
              >
                이미지 저장
              </DownloadButton>
            )}
          </Actions>

          {publicationEnabled && (
            <WebSharePanel>
              <WebShareCopy>
                <strong>웹 링크</strong>
                <p>
                  {entry.publication
                    ? "링크를 받은 사람이 이 마디를 볼 수 있어요."
                    : "마디를 공개하면 앱이 없어도 볼 수 있는 링크가 생겨요."}
                </p>
              </WebShareCopy>
              {entry.publication ? (
                <WebShareActions>
                  <WebShareButton
                    type="button"
                    onClick={() => void onSharePublicLink()}
                  >
                    링크 공유하기
                  </WebShareButton>
                  <LinkUtilityButton
                    type="button"
                    onClick={() => void onCopyPublicLink()}
                  >
                    링크 복사
                  </LinkUtilityButton>
                  <UnpublishButton
                    type="button"
                    onClick={() => void onUnpublish()}
                  >
                    공개 중지
                  </UnpublishButton>
                </WebShareActions>
              ) : (
                <WebShareButton
                  type="button"
                  onClick={() => setPublicationConsentOpen(true)}
                >
                  웹 링크 만들기
                </WebShareButton>
              )}
            </WebSharePanel>
          )}
      </ShareDialogFrame>
      {publicationConsentOpen && (
        <JournalPublicationConsentDialog
          placeName={entry.placeName}
          onClose={() => setPublicationConsentOpen(false)}
          onConfirm={async () => {
            await onPublish();
          }}
        />
      )}
    </>
  );
}

export function JournalShareCard({ cardRef, entry, imageUrl, traceCode }: {
  cardRef: Ref<HTMLDivElement>;
  entry: TutiJournalEntry;
  imageUrl: string | null;
  traceCode?: string;
}) {
  const hasText = Boolean(entry.title.trim() || entry.content.trim());
  const place = entry.placeName.trim();
  return (
    <ShareCard ref={cardRef}>
      <ShareMeta>
        <time>{formatShareDate(entry.visitedAt)}</time>
        {place && place !== "남긴 공간" && <ShareLocation placeName={place} />}
      </ShareMeta>
      {imageUrl && <PhotoImage $solo={!hasText} src={imageUrl} alt="" data-share-photo draggable="false" />}
      {hasText && <ShareBody $withPhoto={Boolean(imageUrl)}>
        {entry.title.trim() && <h3 data-share-excerpt>{entry.title}</h3>}
        {entry.content.trim() && <p data-share-excerpt>{entry.content}</p>}
      </ShareBody>}
      <ShareFooter>
        {traceCode && <TraceCode>Tuti trace · {traceCode}</TraceCode>}
        <BrandLogo src="/brand/tuti-symbol.svg" alt="Tuti" />
      </ShareFooter>
    </ShareCard>
  );
}

function formatShareDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return `${date.getFullYear()}.${`${date.getMonth() + 1}`.padStart(2, "0")}.${`${date.getDate()}`.padStart(2, "0")}`;
}

function waitForImages(node: HTMLElement) {
  return Promise.all(
    [...node.querySelectorAll("img")].map(async (image) => {
      if (image.complete && image.naturalWidth > 0) return;

      try {
        await image.decode();
      } catch {
        if (image.hasAttribute("data-share-photo")) {
          throw new Error("마디 사진을 공유 이미지로 준비하지 못했어요.");
        }
        // 이미지가 없더라도 브랜드 배경으로 공유 카드를 생성한다.
      }
    }),
  );
}

function readBlobAsDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener("load", () => {
      if (typeof reader.result !== "string") {
        reject(new Error("마디 사진을 변환하지 못했어요."));
        return;
      }
      resolve(reader.result);
    });
    reader.addEventListener("error", () => {
      reject(new Error("마디 사진을 변환하지 못했어요."));
    });
    reader.readAsDataURL(blob);
  });
}

function waitForPaint() {
  return new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => resolve());
    });
  });
}

const Preview = styled(SharePreview)`
  position: relative;
  width: min(100%, 320px);
  align-self: center;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  border-radius: 20px;
  background: var(--color-neutral-200);
  box-shadow: 0 12px 32px rgb(var(--color-black-rgb) / 0.16);
`;

const PreviewScale = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: ${SHARE_WIDTH}px;
  height: ${SHARE_HEIGHT}px;
  transform-origin: top left;
`;

const ShareStatus = styled.p<{ $error: boolean }>`
  min-height: 21px;
  color: ${({ $error }) =>
    $error ? "var(--color-error)" : "var(--color-text-muted)"};
  font-size: var(--font-size-100);
  text-align: center;
`;

const Actions = styled.div<{ $single: boolean }>`
  display: grid;
  grid-template-columns: ${({ $single }) =>
    $single ? "1fr" : "1fr 1fr"};
  gap: var(--space-2);
`;

const ShareButton = styled(PrimaryButton)`
  min-height: var(--space-12);
  background: var(--color-brand-700);
`;

const DownloadButton = styled(BaseButton)`
  min-height: var(--space-12);
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
  color: var(--color-text);
  font-weight: 600;

  &:disabled {
    color: var(--color-neutral-700);
  }
`;

const WebSharePanel = styled.section`
  display: grid;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: 20px;
  background: var(--color-neutral-200);
`;

const WebShareCopy = styled.div`
  display: grid;
  gap: var(--space-1);

  strong {
    font-size: var(--font-size-200);
    font-weight: 700;
  }

  p {
    color: var(--color-text-muted);
    font-size: var(--font-size-100);
    line-height: var(--line-height-body);
  }
`;

const WebShareActions = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: var(--space-2);

  @media (max-width: 359px) {
    grid-template-columns: 1fr 1fr;
  }
`;

const WebShareButton = styled(PrimaryButton)`
  min-height: var(--space-11);
  padding-inline: var(--space-4);
  background: var(--color-secondary-500);
  color: var(--color-black);
`;

const LinkUtilityButton = styled(BaseButton)`
  min-height: var(--space-11);
  padding-inline: var(--space-3);
  border-radius: 999px;
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--font-size-100);
  font-weight: 600;
`;

const UnpublishButton = styled(LinkUtilityButton)`
  color: var(--color-error);

  @media (max-width: 359px) {
    grid-column: 1 / -1;
  }
`;

const ShareCard = styled.div`
  box-sizing: border-box;
  width: ${SHARE_WIDTH}px;
  height: ${SHARE_HEIGHT}px;
  padding: 64px;
  display: flex;
  flex-direction: column;
  gap: 32px;
  background: ${palette.neutral[100]};
  color: ${palette.neutral[1300]};
  font-family: var(--font-sans);
`;

const ShareMeta = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 36px;
  color: ${palette.neutral[800]};
  font-size: 36px;
  time { flex: none; }
`;

const ShareLocation = styled(JournalLocationLabel)`
  margin: 0;
  font-size: inherit;
  > span:first-of-type { width: 26px; height: 32px; }
`;

const PhotoImage = styled.img<{ $solo: boolean }>`
  width: 100%;
  min-height: 0;
  flex: ${({ $solo }) => $solo ? "1 1 0" : "0 0 540px"};
  object-fit: contain;
  background: ${palette.neutral[200]};
  border-radius: 32px;
`;

const ShareBody = styled.div<{ $withPhoto: boolean }>`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 20px;
  flex: 1;
  min-height: 0;
  h3, p {
    margin: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
  h3 {
    font: 700 54px/1.35 var(--font-emotional);
    -webkit-line-clamp: 2;
  }
  p {
    font-size: ${({ $withPhoto }) => $withPhoto ? 40 : 46}px;
    line-height: 1.6;
    -webkit-line-clamp: ${({ $withPhoto }) => $withPhoto ? 4 : 10};
  }
`;

const ShareFooter = styled.footer`
  display: flex;
  align-items: center;
  margin-top: auto;
  img { margin-left: auto; }
`;

const TraceCode = styled.span`
  color: ${palette.neutral[800]};
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.04em;
`;

const BrandLogo = styled.img`
  width: 72px;
  height: 72px;
  display: block;
  flex: none;
`;
