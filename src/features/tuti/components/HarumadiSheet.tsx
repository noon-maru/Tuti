"use client";

import Image from "next/image";
import styled from "@emotion/styled";
import { getHarumadiPdfCoverPalette } from "@/shared/api/harumadiPdf";
import { HARUMADI_PDF_LAYOUT as layout, harumadiPdfCssLength as pt } from "@/shared/harumadi/pdfLayout";
import type { HarumadiReaderPage } from "@/shared/harumadi/readerPages";
import type { HarumadiPdfCoverStyle } from "@/shared/api/harumadiPdf";
import { HARUMADI_READING_TYPE as reading } from "@/shared/harumadi/readingTypography";
import { HARUMADI_READING_LAYOUT as readingLayout } from "@/shared/harumadi/readingTypography";
import { readerMetaLabel } from "@/shared/harumadi/readerText";
import { getHarumadiPaperPalette, type HarumadiPaperColor } from "@/shared/harumadi/colors";
import { WELCOME_EXAMPLES } from "@/shared/tuti/welcomeHarumadi";

/** 인쇄 예시의 지면 기하는 공유하되 실제 읽기의 글자·배치는 화면용 규칙을 쓴다. */
export function HarumadiPageSheet({ page, coverStyle, paperColor = "white", number, compactCover = false, preview = false, exampleAlt }: { page: HarumadiReaderPage; coverStyle: HarumadiPdfCoverStyle; paperColor?: HarumadiPaperColor; number: number; compactCover?: boolean; preview?: boolean; exampleAlt?: string }) {
  const palette = getHarumadiPdfCoverPalette(coverStyle);
  const paperStyle = { "--hm-paper-background": getHarumadiPaperPalette(paperColor).background } as React.CSSProperties;
  const photo = page.image && exampleAlt ? <SampleFrame><Image src={page.image} alt={exampleAlt} fill sizes="(max-width: 480px) 90vw, 420px" priority />{page.kind === "photo" && <Shade />}</SampleFrame> : page.image ? <Image src={page.image} alt="마디에 남긴 사진" fill unoptimized sizes="(max-width: 600px) 85vw, 400px" /> : null;
  const photoStyle = page.photoSize ? { width: pt(page.photoSize.width), height: pt(page.photoSize.height) } : undefined;
  if (page.kind === "cover" || page.kind === "back") return <Sheet $reading $compactCover={compactCover} data-harumadi-page={page.kind}
    data-cover-preview={compactCover ? coverStyle.endsWith("-image") ? "photo" : "plain" : undefined}>
    <CoverPaper $cover data-cover-paper style={{ background: palette.background, color: palette.foreground }}>
      {page.kind === "cover" ? <><CoverHeader data-cover-header><span data-cover-date style={{ whiteSpace: "pre-line" }}>{page.date}</span><span data-cover-title title={page.title}>{page.title}</span></CoverHeader><CoverBody data-cover-body>{coverStyle.endsWith("-image") && <CoverPhoto data-cover-photo style={{ background: photo ? undefined : palette.placeholder }}>{photo}</CoverPhoto>}</CoverBody><CoverMark data-cover-mark>Tuti</CoverMark></> : <BackMessage>{page.content}</BackMessage>}
    </CoverPaper>
  </Sheet>;
  if (page.kind === "empty") return <Sheet $reading style={paperStyle} data-harumadi-page="empty"><TextPaper $cover={false}><TextFrame><TextTitle data-reader-text-title>첫 마디를 채워보세요</TextTitle><TextBody data-reader-text-body>사진 한 장, 짧은 이야기부터.</TextBody></TextFrame></TextPaper></Sheet>;
  if (page.kind === "photo-only") return <Sheet $reading style={paperStyle} data-harumadi-page="photo-only"><PhotoOnlyPaper $cover={false}>
    <PhotoHeader date={page.date.replaceAll("-", ".")} place={page.place} height={page.headerHeight} /><PhotoOnlyBody><PhotoOnly data-example-photo={exampleAlt ? "" : undefined} style={photoStyle} $preview={preview}>{photo}</PhotoOnly></PhotoOnlyBody><Folio number={number} />
  </PhotoOnlyPaper></Sheet>;
  if (page.kind === "photo") return <Sheet $reading style={paperStyle} data-harumadi-page="photo"><PhotoPaper $cover={false}>
    <PhotoHeader date={page.date.replaceAll("-", ".")} place={page.place} height={page.headerHeight} /><Photo data-example-photo={exampleAlt ? "" : undefined} style={photoStyle} $preview={preview}>{photo}</Photo>
    <Story data-example-story={exampleAlt ? "" : undefined} style={{ marginTop: `${page.storyGap ?? readingLayout.photo.shortGap}px` }}>{page.title && <Title>{page.title}</Title>}<Body>{page.content}</Body></Story><Folio number={number} />
  </PhotoPaper></Sheet>;
  if (page.kind === "continuation") return <Sheet $reading style={paperStyle} data-harumadi-page="continuation"><LongPaper $cover={false}>
    <ContinuedHeader>
      {page.continuation?.image && <ContinuedPhoto><Image src={page.continuation.image} alt="" fill unoptimized sizes="52px" /></ContinuedPhoto>}
      <ContinuedCopy><ContinuedMeta>{[page.date.replaceAll("-", "."), page.place, "이어서"].filter(Boolean).join(" · ")}</ContinuedMeta>
        <ContinuedTitle>{page.continuation?.title || "남긴 하루"}</ContinuedTitle></ContinuedCopy>
    </ContinuedHeader><LongBody>{page.content}</LongBody><Folio number={number} />
  </LongPaper></Sheet>;
  if (page.long) return <Sheet $reading style={paperStyle} data-harumadi-page={page.kind}><LongPaper $cover={false}>
    <LongHeader><TextMeta>{readerMetaLabel(page.date, page.place)}</TextMeta>{page.title && <TextTitle data-reader-text-title>{page.title}</TextTitle>}</LongHeader><LongBody data-reader-text-body>{page.content}</LongBody><Folio number={number} />
  </LongPaper></Sheet>;
  return <Sheet $reading style={paperStyle} data-harumadi-page="text"><TextPaper $cover={false}><TextFrame>
    <TextMeta>{readerMetaLabel(page.date, page.place)}</TextMeta>{page.title && <TextTitle data-reader-text-title>{page.title}</TextTitle>}<TextBody data-reader-text-body>{page.content}</TextBody>
  </TextFrame><Folio number={number} /></TextPaper></Sheet>;
}

const firstExample = WELCOME_EXAMPLES[0];
const coverPalette = getHarumadiPdfCoverPalette("green-image");

/** 실제 PDF의 A5 레이아웃 수치를 공유하는 HTML 예시. */
export function WelcomeHarumadiSample({ page, priority = false }: {
  page: "cover" | "page" | typeof WELCOME_EXAMPLES[number]["page"];
  priority?: boolean;
}) {
  if (page === "cover") return <Sheet data-harumadi-pdf-sample="cover">
    <CoverPaper $cover>
      <CoverHeader><span>2026.06.23<br />- 2026.06.30</span><span>함께 살아가는 날들</span></CoverHeader>
      <CoverBody><CoverPhoto><Image src={firstExample.photo} alt={firstExample.alt} fill sizes="200px" priority={priority} /></CoverPhoto></CoverBody>
      <CoverMark>Tuti</CoverMark>
    </CoverPaper>
  </Sheet>;

  const item = page === "page" ? firstExample : WELCOME_EXAMPLES[page - 1];
  const date = "2026.06." + item.day;
  if (!item.story) return <Sheet data-harumadi-pdf-sample="photo">
    <PhotoOnlyPaper $cover={false}>
      <PhotoHeader date={date} place={item.place} />
      <PhotoOnlyBody><PhotoOnly><Image src={item.photo} alt={item.alt} fill sizes="(max-width: 480px) 90vw, 420px" priority={priority} /></PhotoOnly></PhotoOnlyBody>
      <Folio number={item.page} />
    </PhotoOnlyPaper>
  </Sheet>;
  return <Sheet data-harumadi-pdf-sample="page">
    <PhotoPaper $cover={false}>
      <PhotoHeader date={date} place={item.place} />
      <Photo $preview><Image src={item.photo} alt={item.alt} fill sizes="(max-width: 480px) 90vw, 420px" priority={priority} /></Photo>
      <Story data-example-story><Body>{item.story}</Body></Story>
      <Folio number={item.page} />
    </PhotoPaper>
  </Sheet>;
}

function PhotoHeader({ date, place, height }: { date: string; place: string; height?: number }) {
  return <PageHeader data-photo-header style={height === undefined ? undefined : { height }}><span>{date}</span>{place && <Place><PlaceMark aria-hidden="true" /><PlaceText title={place}>{place}</PlaceText></Place>}</PageHeader>;
}

// PDF 쪽번호와 동일한 좌표·기준선에 배치한다.
function Folio({ number }: { number: number }) {
  return <FolioLayer viewBox={`0 0 ${layout.page.width} ${layout.page.height}`} aria-hidden="true">
    <text x={layout.page.width - layout.folio.right} y={layout.page.height - layout.folio.bottom}
      textAnchor="end" fontFamily="Helvetica, Arial, sans-serif" fontSize={layout.folio.fontSize}
      fill={`rgb(${layout.folio.gray * 100}% ${layout.folio.gray * 100}% ${layout.folio.gray * 100}%)`}>{number}</text>
  </FolioLayer>;
}

const Sheet = styled.span<{ $reading?: boolean; $compactCover?: boolean }>`
  position: relative; display: block; width: 100%; min-width: 0; min-height: 0; container-type: inline-size;
  ${({ $reading }) => $reading && `
    --hm-body: ${reading.body}px; --hm-photo-body: ${reading.photoBody}px;
    --hm-title: ${reading.title}px; --hm-photo-title: ${reading.photoTitle}px;
    --hm-meta: ${reading.meta}px; --hm-line: ${reading.bodyLineHeight}; --hm-title-line: ${reading.titleLineHeight};
    --hm-story-direction: column; --hm-copy-width: 100%; --hm-title-padding: 0px; --hm-copy-gap: ${readingLayout.copyGap}px;
    --hm-cover-direction: column; --hm-cover-align: left; --hm-cover-height: auto; --hm-cover-flex: 1;
    --hm-header-height: ${readingLayout.headerHeight}px; --hm-meta-display: -webkit-box; --hm-meta-lines: 2; --hm-meta-line: ${readingLayout.continuation.metaLineHeight};
    --hm-place-lines: ${readingLayout.photo.metaLines};
  `}
  ${({ $compactCover }) => $compactCover && `
    --hm-title: clamp(11px, 12cqw, 16px);
    --hm-meta: clamp(5px, 6cqw, 8px);
    --hm-copy-gap: 4cqw;
    [data-cover-paper] { padding: 10% 9% 8%; }
    [data-cover-mark] { position: absolute; right: 9%; bottom: 6%; }
    [data-cover-title] { font-weight: 600; line-height: 1.4; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
    &[data-cover-preview="plain"] {
      [data-cover-header] { flex: 1; min-height: 0; justify-content: center; align-items: center; }
      [data-cover-date] { position: absolute; top: 8%; left: 9%; right: 9%; width: auto; line-height: 1.4; }
      [data-cover-title] { text-align: center; }
      [data-cover-body] { display: none; }
    }
    &[data-cover-preview="photo"] {
      --hm-title: clamp(8px, 8cqw, 12px);
      [data-cover-date] { display: none; }
      [data-cover-title] { -webkit-line-clamp: 2; }
      [data-cover-body] { width: 100%; height: auto; }
      [data-cover-photo] { width: ${pt(layout.cover.imageWidth * 1.5)}; height: auto; aspect-ratio: ${layout.cover.imageWidth} / ${layout.cover.imageHeight}; max-height: none; flex: none; }
    }
  `}
`;
const Paper = styled.span<{ $cover: boolean }>`
  position: relative; display: block; box-sizing: border-box; width: 100%;
  aspect-ratio: ${layout.page.width} / ${layout.page.height};
  padding: ${pt(layout.page.padding)}; padding-bottom: ${pt(layout.page.paddingBottom)};
  background: ${({ $cover }) => $cover ? coverPalette.background : "var(--hm-paper-background, #fff)"};
  color: ${({ $cover }) => $cover ? coverPalette.foreground : "#303030"};
  font-family: var(--font-sans); text-align: left;
  font-size: ${pt(layout.page.fontSize)}; font-weight: 400; line-height: ${layout.page.lineHeight};
`;
const PhotoPaper = styled(Paper)`
  padding: ${pt(layout.photo.padding)}; padding-bottom: ${pt(layout.photo.paddingBottom)};
  font-size: ${pt(layout.photo.fontSize)};
`;
const PageHeader = styled.span`
  display: flex; flex: none; justify-content: space-between; align-items: center;
  height: var(--hm-header-height, ${pt(layout.photo.headerHeight)}); font-size: var(--hm-meta, inherit); line-height: ${layout.photo.headerLineHeight};
`;
const Place = styled.span`display: inline-flex; align-items: center; gap: ${pt(layout.photo.placeMarkGap)}; max-width: 60%; overflow-wrap: anywhere;`;
const PlaceText = styled.span`min-width: 0; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--hm-place-lines, unset); overflow: hidden;`;
const PlaceMark = styled.span`
  display: inline-block; flex: none; width: ${pt(layout.photo.placeMarkSize)}; height: ${pt(layout.photo.placeMarkSize)}; border-radius: 50%;
  background: linear-gradient(to bottom, #c7e887 50%, #8cbdef 50%);
`;
const Photo = styled.span<{ $preview?: boolean }>`
  display: block; position: relative; margin-top: ${pt(layout.photo.lead)};
  width: 100%; height: ${pt(layout.photo.imageHeight)}; border-radius: ${pt(layout.photo.imageRadius)}; overflow: hidden;
  margin-left: auto; margin-right: auto;
  &[data-example-photo] { overflow: visible; }
  img { object-fit: ${({ $preview }) => $preview ? "cover" : "contain"}; }
`;
const SampleFrame = styled.span`
  position: absolute; inset: 0; overflow: hidden; border-radius: inherit;
`;
const Shade = styled.span`
  position: absolute; inset: 0; opacity: 0;
  background: linear-gradient(transparent 38%, rgb(9 13 18 / 48%) 72%, rgb(9 13 18 / 80%));
`;
const PhotoOnlyPaper = styled(PhotoPaper)`display: flex; flex-direction: column;`;
const PhotoOnlyBody = styled.span`display: flex; flex: 1; flex-direction: column; justify-content: center;`;
const PhotoOnly = styled(Photo)`margin-top: 0; flex: none;`;
const Story = styled.span`&[data-example-story] > span { transform-origin: left top; } display: flex; flex-direction: var(--hm-story-direction, row); gap: var(--hm-copy-gap, 0px); justify-content: space-between; margin-top: ${pt(layout.photo.shortGap)};`;
const Title = styled.span`
  box-sizing: border-box; width: var(--hm-copy-width, ${layout.photo.titleWidth}); padding-right: var(--hm-title-padding, ${pt(layout.photo.titlePaddingRight)});
  font-size: var(--hm-photo-title, ${pt(layout.photo.titleSize)}); font-weight: ${layout.photo.titleWeight}; line-height: var(--hm-title-line, ${layout.photo.titleLineHeight});
`;
const Body = styled.span`width: var(--hm-copy-width, ${layout.photo.textWidth}); font-size: var(--hm-photo-body, inherit); white-space: pre-wrap; line-height: var(--hm-line, ${layout.photo.textLineHeight}); word-break: keep-all; overflow-wrap: anywhere;`;
const FolioLayer = styled.svg`position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;`;
const CoverPaper = styled(Paper)`
  display: flex; flex-direction: column; justify-content: space-between;
  padding-top: ${pt(layout.cover.paddingTop)}; padding-bottom: ${pt(layout.cover.paddingBottom)};
`;
const CoverHeader = styled.span`
  > span:last-of-type { font-family: var(--font-emotional); }
  display: flex; flex: none; justify-content: space-between; align-items: flex-start;
  flex-direction: var(--hm-cover-direction, row); gap: var(--hm-copy-gap, 0px);
  font-size: var(--hm-meta, ${pt(layout.cover.fontSize)}); line-height: ${layout.cover.lineHeight};
  > span:first-of-type { width: var(--hm-copy-width, ${layout.cover.dateWidth}); }
  > span:last-of-type { width: var(--hm-copy-width, ${layout.cover.titleWidth}); text-align: var(--hm-cover-align, right); font-size: var(--hm-title, inherit); overflow-wrap: anywhere; }
`;
const CoverBody = styled.span`display: flex; flex: var(--hm-cover-flex, none); min-height: 0; height: var(--hm-cover-height, ${pt(layout.cover.bodyHeight)}); align-items: center; justify-content: center;`;
const CoverPhoto = styled.span`
  display: block; position: relative; width: ${pt(layout.cover.imageWidth)}; height: ${pt(layout.cover.imageHeight)};
  max-height: 100%; border-radius: ${pt(layout.photo.imageRadius)}; overflow: hidden; img { object-fit: cover; }
`;
const CoverMark = styled.span`display: block; flex: none; text-align: right; font-size: var(--hm-meta, ${pt(layout.cover.wordmarkSize)});`;
const TextPaper = styled(Paper)`
  display: flex; flex-direction: column; justify-content: center;
  padding-top: ${pt(layout.shortText.paddingVertical)}; padding-bottom: ${pt(layout.shortText.paddingVertical)};
  background: var(--hm-paper-background, ${layout.shortText.background});
`;
const TextFrame = styled.span`
  display: block; padding-left: ${pt(layout.shortText.frameLeft)}; padding-right: ${pt(layout.shortText.frameRight)};
  border-left: ${pt(layout.shortText.borderWidth)} solid ${layout.shortText.borderColor};
`;
const TextMeta = styled.span`display: var(--hm-meta-display, block); -webkit-box-orient: vertical; -webkit-line-clamp: var(--hm-meta-lines, unset); overflow: hidden; color: #606060; font-size: var(--hm-meta, ${pt(layout.shortText.captionSize)}); line-height: var(--hm-meta-line, inherit); margin-bottom: ${pt(layout.shortText.captionGap)}; overflow-wrap: anywhere;`;
const TextTitle = styled.span`display: block; font-size: var(--hm-title, ${pt(layout.shortText.titleSize)}); font-weight: ${layout.shortText.titleWeight}; margin-bottom: ${pt(layout.shortText.titleGap)}; line-height: ${layout.shortText.titleLineHeight}; overflow-wrap: anywhere;`;
const TextBody = styled.span`display: block; font-size: var(--hm-body, ${pt(layout.shortText.bodySize)}); line-height: var(--hm-line, ${layout.shortText.bodyLineHeight}); white-space: pre-wrap; word-break: keep-all; overflow-wrap: anywhere;`;
const LongPaper = styled(Paper)`display: flex; flex-direction: column;`;
const LongHeader = styled.span`display: block; margin-bottom: ${pt(readingLayout.longText.headerGapPt)}; padding-bottom: ${pt(readingLayout.longText.headerPaddingPt)}; border-bottom: ${pt(readingLayout.longText.headerBorderPt)} solid #DCE7F1;`;
const LongBody = styled.span`display: block; font-size: var(--hm-body, ${pt(12)}); line-height: var(--hm-line, 1.95); white-space: pre-wrap; word-break: keep-all; overflow-wrap: anywhere;`;
const ContinuedHeader = styled.span`display: flex; flex: none; align-items: center; gap: ${readingLayout.continuation.gap}px; margin-bottom: ${readingLayout.continuation.bottomGap}px;`;
const ContinuedPhoto = styled.span`position: relative; display: block; flex: none; width: ${readingLayout.continuation.photoWidth}px; height: ${readingLayout.continuation.photoHeight}px; border-radius: ${pt(layout.photo.imageRadius)}; overflow: hidden; img { object-fit: cover; }`;
const ContinuedCopy = styled.span`display: block; min-width: 0; flex: 1;`;
const ContinuedMeta = styled.span`display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; font-size: ${reading.meta}px; line-height: ${readingLayout.continuation.metaLineHeight}; color: #606060; overflow-wrap: anywhere; margin-bottom: ${readingLayout.continuation.metaGap}px;`;
const ContinuedTitle = styled.span`display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: ${readingLayout.continuation.titleLines}; overflow: hidden; font-size: ${reading.photoTitle}px; font-weight: 600; line-height: ${reading.titleLineHeight}; overflow-wrap: anywhere;`;
const BackMessage = styled.span`display: grid; flex: 1; place-items: center; font-size: var(--hm-body, ${pt(14)}); line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere;`;
