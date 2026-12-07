// A web address: with its scheme, or starting "www.", up to a space or a character that can't be in one.
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/giu;

// Ends a sentence rather than the address ("see example.com.").
const TRAILING = new Set(['.', ',', ';', ':', '!', '?']);

const CLOSING: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

const count = (text: string, char: string) => text.split(char).length - 1;

// Without what ends the sentence around it: a full stop, or a bracket the address didn't open ("(see x.com/a)").
const trim = (link: string): string => {
  let end = link;

  for (;;) {
    const last = end.at(-1) ?? '';
    const open = CLOSING[last];

    if (TRAILING.has(last) || (open !== undefined && count(end, open) < count(end, last))) {
      end = end.slice(0, -1);
    } else {
      return end;
    }
  }
};

// The web addresses written in a text, in order.
export const findLinks = (text: string): string[] => [...text.matchAll(LINK)]
  .map(([link]) => trim(link))
  .filter(link => link.length > 'www.'.length);
