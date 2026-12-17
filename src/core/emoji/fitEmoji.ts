import { isEmoji } from './isEmoji.ts';

// Why the emoji form is added: some keyboards put in a symbol such as ❤ without the mark that asks for its emoji
// form (❤️), and only the marked one is on Unicode's list.
const EMOJI_FORM = '️';

// What was typed in a one-emoji box: '' for none, the emoji, or null when it isn't one emoji.
export const fitEmoji = (typed: string) => {
  const text = typed.trim();

  if (!text || isEmoji(text)) {
    return text;
  }

  return isEmoji(text + EMOJI_FORM) ? text + EMOJI_FORM : null;
};
