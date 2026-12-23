import type { Harumadi } from "../api/harumadi";
import type { TutiJournalEntry } from "../api/journal";
import type { HarumadiReaderPage } from "../harumadi/readerPages";
import { WELCOME_EXAMPLES, WELCOME_HARUMADI_LAST_PAGE, type WelcomeHarumadiPage } from "./welcomeHarumadi";

// Local fixtures only. No owner, server lookup or reading history.
export const welcomeEntries: TutiJournalEntry[] = WELCOME_EXAMPLES.map(item => ({
  id: `sample-${item.page}`,
  title: "",
  content: item.story ?? "",
  image: item.photo,
  ...(item.page === 3 ? { imageWidth: 1448, imageHeight: 1086 } : { imageWidth: 1122, imageHeight: 1402 }),
  placeId: null,
  placeName: item.place,
  visitedAt: `2026-06-${item.day}T03:00:00Z`,
  publicationStatus: "private",
  publication: null,
}));

export const welcomeBook: Harumadi = {
  id: "welcome-example", revision: 1,
  title: "함께 살아가는 날들",
  coverStyle: "green-image",
  backCoverText: "이제 우리의 첫 마디를 남겨볼까요?\n사진 한 장과 짧은 이야기로 시작해요.",
  entryIds: welcomeEntries.map(entry => entry.id),
  createdAt: welcomeEntries[0].visitedAt,
  updatedAt: welcomeEntries[welcomeEntries.length - 1].visitedAt,
};

// A narrow screen can split a single card across several reader pages.
export function welcomePageForSheet(page: HarumadiReaderPage): WelcomeHarumadiPage {
  if (page.kind === "back") return WELCOME_HARUMADI_LAST_PAGE;
  const index = welcomeBook.entryIds.indexOf(page.entryId ?? "");
  return WELCOME_EXAMPLES[index]?.page ?? 0;
}
