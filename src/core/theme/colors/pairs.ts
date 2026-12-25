// Every pair of colours the app draws with, by the themes' names: a colour, then all it can lie on. What a colour file
// is checked with (weakPairs), and our own themes with every chosen colour (tests/unit/themes.test.ts).

const PLAIN = ['app', 'glow', 'panel', 'chat', 'chat-end', 'field', 'raised', 'soft'];
const STATES = ['hover', 'selected'];

const surfaces = (names: string[]) => names.map(name => `surface-${name}`);

type Pairs = [front: string, backs: string[]][];

// Words.
export const WORD_PAIRS: Pairs = [
  ['text-main', [...surfaces([...PLAIN, ...STATES]), 'theirs-surface', 'theirs-soft', 'fill-lit']],
  ['text-soft', [...surfaces([...PLAIN, ...STATES]), 'theirs-surface', 'theirs-soft']],
  ['text-accent', [...surfaces([...PLAIN, ...STATES]), 'theirs-surface', 'theirs-soft']],
  ['text-danger', [...surfaces(PLAIN), 'surface-hover', 'theirs-surface', 'theirs-soft']],
  ['text-warn', [...surfaces([...PLAIN, 'warn']), 'theirs-surface', 'theirs-soft']],
  ['text-ok', surfaces(PLAIN)],
  ['text-on-accent', ['fill-accent', 'fill-accent-hover']],
  ['text-on-fill', [
    'fill-mark',
    'fill-quiet',
    'fill-danger',
    'fill-danger-hover',
    'fill-success',
    'fill-success-hover',
  ]],
  ['text-on-avatar', ['fill-avatar']],
  ['mine-text', ['mine-surface', 'mine-soft', 'mine-hover', 'mine-selected', 'mine-lit']],
  ['mine-text-soft', ['mine-surface', 'mine-soft', 'mine-hover']],
  ['mine-text-accent', ['mine-surface', 'mine-soft', 'mine-hover']],
  ['mine-text-danger', ['mine-surface', 'mine-soft']],
  ['mine-text-warn', ['mine-surface']],
  ['mine-text-on-fill', ['mine-fill']],
  ['map-text', ['map-halo']],
];

// Marks, icons and edges.
export const MARK_PAIRS: Pairs = [
  ['stroke-control', surfaces(['app', 'panel', 'field', 'raised', 'soft'])],
  ['stroke-accent', surfaces(['panel', 'chat', 'field', 'selected'])],
  ['stroke-focus', surfaces([...PLAIN, ...STATES])],
  ['fill-mark', surfaces(['panel'])],
  ['fill-quiet', surfaces(['panel'])],
  ['fill-online', surfaces(['panel', 'selected'])],
  ['fill-waiting', surfaces(['panel'])],
  ['mine-text-ok', ['mine-surface']],
  ['mine-control', ['mine-surface', 'mine-soft']],
  ['mine-stroke-accent', ['mine-soft', 'mine-selected']],
  ['map-pin', ['map-block', 'map-block-other', 'map-park']],
];
