export const WELCOME_HARUMADI_FEATURED_PAGE = 1;
export const WELCOME_STORIES = {
  walk: "오랜만에 콩이랑 아침 산책",
  window: "청소기 돌려도 안 깼다",
  solo: "집 앞에 새로 생긴 빵집 가본 거",
} as const;
export const WELCOME_EXAMPLES = [
  { page: 1, day: 23, place: "동네 산책길", photo: "/welcome/dog-walk-example-v3.webp", alt: "산책하다 뒤돌아보는 반려견", story: WELCOME_STORIES.walk },
  { page: 2, day: 25, place: "우리 집 창가", photo: "/welcome/cat-at-home-example-v3.webp", alt: "창가 소파에서 잠든 반려묘", story: null },
  { page: 3, day: 28, place: "동네 빵집", photo: "/welcome/bakery-tray.webp", alt: "빵집에서 고른 빵을 담은 쟁반", story: WELCOME_STORIES.solo },
  { page: 4, day: 29, place: "집", photo: "/welcome/dog-sock.webp", alt: "양말을 물고 가는 콩이", story: "또 내 양말만 가져감" },
  { page: 5, day: 30, place: "버스 안", photo: "/welcome/bus-ride.webp", alt: "버스 창밖으로 보이는 저녁 하늘", story: null },
] as const;
export const WELCOME_HARUMADI_LAST_PAGE = 6;
export const WELCOME_HARUMADI_PAGE_COUNT = WELCOME_HARUMADI_LAST_PAGE + 1;
export type WelcomeHarumadiPage = 0 | typeof WELCOME_EXAMPLES[number]["page"] | typeof WELCOME_HARUMADI_LAST_PAGE;
export type WelcomeHarumadiOrigin = {
  left: number; top: number; width: number; height: number;
  card?: {
    page: WelcomeHarumadiPage;
    radius: string;
    date?: { left: number; top: number; text: string };
    story?: { left: number; top: number; width: number; fontSize: number };
  };
};

export function welcomeHarumadiNeighbor(page: WelcomeHarumadiPage, direction: -1 | 1): WelcomeHarumadiPage | null {
  const next = page + direction;
  return next < 0 || next > WELCOME_HARUMADI_LAST_PAGE ? null : next as WelcomeHarumadiPage;
}

export function welcomeHarumadiTurn(previous: number, next: number) {
  const forward = next > previous;
  const frames = [
    { offset: 0, transform: "perspective(1200px) rotateY(0deg)", opacity: 1 },
    { offset: 0.45, transform: "perspective(1200px) rotateY(-8deg)", opacity: 0.65 },
    { offset: 1, transform: "perspective(1200px) rotateY(-18deg)", opacity: 0 },
  ];
  return {
    phase: forward ? "exit" as const : "enter" as const,
    transformOrigin: "left top",
    frames: forward ? frames : frames.slice().reverse().map((frame) => ({ ...frame, offset: 1 - frame.offset })),
    duration: 520,
    // Time-reverse the easing as well as the keyframes.
    easing: forward ? "cubic-bezier(0.4, 0, 0.2, 1)" : "cubic-bezier(0.8, 0, 0.6, 1)",
  };
}

export function parseWelcomeHarumadiPage(page: string | null): WelcomeHarumadiPage {
  if (page === "0") return 0;
  if (page === String(WELCOME_HARUMADI_LAST_PAGE)) return WELCOME_HARUMADI_LAST_PAGE;
  return WELCOME_EXAMPLES.find(item => String(item.page) === page)?.page ?? WELCOME_HARUMADI_FEATURED_PAGE;
}

export function welcomeHarumadiPath(page: WelcomeHarumadiPage, source: "welcome" | "library" = "welcome") {
  return `/harumadi/example?page=${page}${source === "library" ? "&from=library" : ""}`;
}
