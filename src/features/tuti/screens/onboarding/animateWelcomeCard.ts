import type { WelcomeHarumadiOrigin } from "@/shared/tuti/welcomeHarumadi";

// Only the absolute photo frame changes size. Its slot keeps the final page layout
// stable while object-fit crops the image at each intermediate aspect ratio.
export function animateWelcomeCard(sheet: HTMLElement, origin: WelcomeHarumadiOrigin) {
  const card = origin.card;
  const frame = sheet.querySelector<HTMLElement>("[data-example-photo] > span");
  const header = sheet.querySelector<HTMLElement>("[data-photo-header]");
  const story = sheet.querySelector<HTMLElement>("[data-example-story] > span");
  if (!card || !frame || !header || !origin.width) return;
  const photo = frame.getBoundingClientRect();
  const meta = (header.firstElementChild ?? header).getBoundingClientRect();
  const body = story?.getBoundingClientRect();
  const fontSize = story && parseFloat(getComputedStyle(story).fontSize);
  const radius = getComputedStyle(frame).borderRadius;
  const animations: Animation[] = [];
  const play = (node: Element | null, frames: Keyframe[], duration: number, delay = 0) => {
    if (node) animations.push(node.animate(frames, {
      duration, delay, easing: "cubic-bezier(.32,0,.16,1)", fill: "backwards",
    }));
  };
  const fadeIn = [{ opacity: 0 }, { opacity: 1 }];
  const translate = (x: number, y: number) => `translate(${x}px, ${y}px)`;
  // The reader sizes the final frame to the original photo's aspect ratio.
  play(frame.querySelector("img"), [{ objectFit: "cover" }, { objectFit: "cover" }], 780);
  const style = getComputedStyle(sheet);
  play(sheet, [{ borderColor: "transparent", boxShadow: "none" },
    { borderColor: style.borderColor, boxShadow: style.boxShadow }], 480, 130);
  play(frame, [
    { transform: translate(origin.left - photo.left, origin.top - photo.top),
      width: origin.width + "px", height: origin.height + "px", borderRadius: card.radius },
    { transform: "none", width: photo.width + "px", height: photo.height + "px", borderRadius: radius },
  ], 780);
  play(frame.querySelector("span"), [{ opacity: 1 }, { opacity: 0 }], 400);
  if (story && body && fontSize && card.story) {
    const line = document.createRange();
    line.selectNodeContents(story);
    const scaleY = card.story.fontSize / fontSize;
    const lineWidth = line.getBoundingClientRect().width;
    const scaleX = lineWidth && card.story.width ? card.story.width / lineWidth : scaleY;
    play(story, [
      { transform: translate(card.story.left - body.left, card.story.top - body.top) + ` scale(${scaleX}, ${scaleY})`,
        fontWeight: 600, lineHeight: "1.5" },
      { transform: "none", fontWeight: 400, lineHeight: getComputedStyle(story).lineHeight },
    ], 760, 70);
    play(story, [
      { color: "white", textShadow: "0 1px 4px rgb(9 13 18 / 45%)" },
      { color: "#202020", textShadow: "0 0 4px white", offset: .7 },
      { color: getComputedStyle(story).color, textShadow: "none" },
    ], 180, 170);
  }
  // The card uses a short Korean date; hand it off to the printed date above the photo.
  const date = card.date ? document.createElement("span") : null;
  if (date && card.date) {
    date.textContent = card.date.text;
    date.setAttribute("aria-hidden", "true");
    date.style.cssText = "position:absolute;top:0;left:0;pointer-events:none;z-index:2;color:#303030;font:400 13px/1.5 var(--font-sans);opacity:0";
    sheet.append(date);
    const end = date.getBoundingClientRect();
    const target = translate(meta.left - end.left, meta.top - end.top + (meta.height - end.height) / 2);
    play(date, [
      { transform: translate(card.date.left - end.left, card.date.top - end.top), opacity: 1 },
      { transform: target, opacity: 1 },
    ], 550);
    play(date, [
      { color: "white", textShadow: "0 1px 3px #0009" },
      { color: "#303030", textShadow: "0 0 4px white, 0 0 2px white" },
    ], 55, 315);
  }
  // Switch date formats on the same frame so two labels never overlap.
  if (date) play(header.firstElementChild, [{ opacity: 0 }, { opacity: 0 }], 550);
  else play(header.firstElementChild, fadeIn, 280, 430);
  play(header.lastElementChild, fadeIn, 320, 450);
  play(sheet.querySelector("svg"), fadeIn, 320, 450);
  const screen = sheet.closest("[data-harumadi-pdf-screen]");
  screen?.querySelectorAll("nav, :scope > header").forEach(node => play(node, fadeIn, 350, 440));
  const cancel = () => {
    date?.remove();
    animations.forEach(animation => animation.cancel());
  };
  void Promise.all(animations.map(animation => animation.finished)).then(() => date?.remove(), () => {});
  return cancel;
}
