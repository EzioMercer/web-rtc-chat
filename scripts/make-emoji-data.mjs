// Writes the emoji grid's data from Unicode's own lists, so the app holds only text (each device draws the emojis
// with its own font) and asks nobody for anything while it is used:
//   - src/core/emoji/emojiList.json: every emoji in Unicode's order and groups (emoji-test.txt), without the skin
//     tone versions and the parts emojis are built from, each with the emoji version that added it (a device
//     too old for a version can't draw it).
//   - src/locales/emoji/<language>.json: each emoji's name and words in each of the app's languages, from CLDR's
//     annotations (cldr-annotations-full and cldr-annotations-derived-full), for the search and screen readers.
// Run it after adding a language, and now and then to keep it current: node scripts/make-emoji-data.mjs
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';

const EMOJI_LIST = 'https://unicode.org/Public/emoji/latest/emoji-test.txt';
const CLDR = 'https://cdn.jsdelivr.net/npm';
const LIST_OUT = 'src/core/emoji/emojiList.json';
const WORDS_OUT = 'src/locales/emoji';

// Unicode's groups, in the order of src/core/emoji/EmojiGroup.ts. Its Component group (skin tones, hair) is left out:
// those are parts of other emojis, not emojis to choose.
const GROUPS = [
  'Smileys & Emotion',
  'People & Body',
  'Animals & Nature',
  'Food & Drink',
  'Travel & Places',
  'Activities',
  'Objects',
  'Symbols',
  'Flags',
];

// The app's languages whose CLDR name differs: CLDR's Portuguese is Brazil's, its Chinese the simplified one.
const CLDR_NAMES = { 'pt-BR': 'pt', 'zh-Hans': 'zh' };

// The skin tones (U+1F3FB to U+1F3FF): the grid shows each emoji once, in its default colour.
const SKIN_TONE = /\u{1F3FB}|\u{1F3FC}|\u{1F3FD}|\u{1F3FE}|\u{1F3FF}/u;

// CLDR names an emoji without its emoji form mark (U+FE0F) in some cases: compared without it.
const bare = emoji => emoji.replaceAll('\uFE0F', '');

const get = async (url) => {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`);
  }

  return response;
};

const text = await (await get(EMOJI_LIST)).text();
const unicode = text.match(/^# Version: ([\d.]+)/m)[1];
const groups = GROUPS.map(() => []);
let group = -1;

for (const line of text.split('\n')) {
  const heading = line.match(/^# group: (.*)$/);

  if (heading) {
    group = GROUPS.indexOf(heading[1]);
    continue;
  }

  const entry = line.match(/^[\dA-F ]+; fully-qualified\s+# (\S+) E([\d.]+) /);

  if (entry && group >= 0 && !SKIN_TONE.test(entry[1])) {
    groups[group].push([entry[1], Number(entry[2])]);
  }
}

const emojis = groups.flat().map(([emoji]) => emoji);

writeFileSync(LIST_OUT, `${JSON.stringify({ unicode, groups }).replaceAll('],[[', '],\n[[')}\n`);

const version = (await (await get('https://registry.npmjs.org/cldr-annotations-full/latest')).json()).version;
const languages = readdirSync('src/locales').filter(file => file.endsWith('.json')).map(file => file.slice(0, -5));

mkdirSync(WORDS_OUT, { recursive: true });

for (const language of languages) {
  const cldr = CLDR_NAMES[language] ?? language;

  const read = async (pack, kind) => (await (await get(
    `${CLDR}/${pack}@${version}/${kind}/${cldr}/annotations.json`,
  )).json())[kind].annotations;

  const base = await read('cldr-annotations-full', 'annotations');
  const derived = await read('cldr-annotations-derived-full', 'annotationsDerived');
  const found = new Map(Object.entries({ ...derived, ...base }).map(([emoji, entry]) => [bare(emoji), entry]));
  const words = {};

  // Its name first (what a screen reader says), then its other words, each once: "name|word|word".
  for (const emoji of emojis) {
    const entry = found.get(bare(emoji));
    const all = [...entry?.tts ?? [], ...entry?.default ?? []].map(word => word.trim()).filter(Boolean);

    if (all.length) {
      words[emoji] = [...new Set(all)].join('|');
    }
  }

  writeFileSync(`${WORDS_OUT}/${language}.json`, `${JSON.stringify(words, null, 0).replaceAll('","', '",\n"')}\n`);
  console.log(`${WORDS_OUT}/${language}.json: ${Object.keys(words).length} of ${emojis.length} emojis named`);
}

console.log(`${LIST_OUT}: ${emojis.length} emojis (Emoji ${unicode}), words from CLDR ${version}`);
