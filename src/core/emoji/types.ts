// An emoji and the emoji version that added it (a device whose system is older can't draw it).
export type ListedEmoji = [emoji: string, version: number];

// Every emoji, from Unicode's list (emojiList.json, made by scripts/make-emoji-data.mjs): the groups in EmojiGroup's
// order, each emoji once in its default colour.
export type EmojiList = {
  // The emoji version the list is from.
  unicode: string;
  groups: ListedEmoji[][];
};

// Each emoji's words in one language, by emoji: its name first, then the others, "name|word|word" (from CLDR).
export type EmojiWords = Record<string, string>;
