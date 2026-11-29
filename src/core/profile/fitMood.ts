import { isMood } from './isMood.ts';

// Why the emoji form is added: some keyboards put in a symbol such as ❤ without the mark that asks for its emoji
// form (❤️), and only the marked one is on Unicode's list.
const EMOJI_FORM = '️';

// What was typed as a mood: '' for none, the emoji, or null when it isn't one emoji.
export const fitMood = (typed: string) => {
  const text = typed.trim();

  if (!text || isMood(text)) {
    return text;
  }

  return isMood(text + EMOJI_FORM) ? text + EMOJI_FORM : null;
};
