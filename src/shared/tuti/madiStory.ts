import { FIRST_JOURNAL_CONTENT_LIMIT, FIRST_JOURNAL_TITLE_LIMIT } from "../api/firstJournal";

type Story = { title: string; content: string };
export const MADI_STORY_LIMIT = FIRST_JOURNAL_TITLE_LIMIT + 1 + FIRST_JOURNAL_CONTENT_LIMIT;
const automaticTitleLimit = 40;

export function joinMadiStory({ title, content }: Story) {
  return title && content ? `${title}\n${content}` : title || content;
}

// Keep whitespace intact while typing (including IME input and trailing newlines).
// Only the existing save boundary trims the two fields.
export function parseMadiStory(input: string, original?: Story): Story {
  const text = input.replace(/\r\n?/g, "\n");
  if (original && text === joinMadiStory(original).replace(/\r\n?/g, "\n")) {
    return { title: original.title, content: original.content };
  }
  const split = text.indexOf("\n");
  if (split > 0) {
    const title = text.slice(0, split);
    const content = text.slice(split + 1);
    const short = title.length <= FIRST_JOURNAL_TITLE_LIMIT && Array.from(title.trim()).length <= automaticTitleLimit;
    if (title.trim() && content.trim() && (short || title === original?.title)) {
      return { title, content };
    }
  }
  return { title: "", content: text };
}
