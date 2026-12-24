# core/emoji

one emoji, as a mood or a reaction: isEmoji (the browser's \p{RGI_Emoji}), fitEmoji (as typed in the grid's search, the
emoji form added); the grid's data, only text that each device draws with its own font: emojiList.json (Unicode's
emoji-test.txt: every emoji in its groups, EmojiGroup, without skin tones, each with the emoji version that added it)
and src/locales/emoji/<code>.json (CLDR's name and words of each emoji per language), both made by
scripts/make-emoji-data.mjs (run it after adding a language; never edit them by hand), read by loadEmojiList and
loadEmojiWords; emojiIndex and searchEmoji (every typed word in the emoji's words, whole words first; inside words for
Chinese and Japanese); canDrawEmoji (drawn once on a hidden canvas: in colour and one picture wide) and drawableEmojis
(one of each emoji version and kind of flag tested, the others go by it; all shown where the test can't work)
