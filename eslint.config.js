import path from 'node:path';
import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Statements that define a function: declarations, `const f = () => ...`, and their exported forms.
const fnInit = '/^(Arrow)?FunctionExpression$/';
const functionStatements = [
  'function',
  { selector: `VariableDeclaration[declarations.0.init.type=${fnInit}]` },
  { selector: 'ExportNamedDeclaration[declaration.type="FunctionDeclaration"]' },
  { selector: `ExportNamedDeclaration[declaration.declarations.0.init.type=${fnInit}]` },
  { selector: 'ExportDefaultDeclaration[declaration.type=/Function/]' },
];

const loops = ['if', 'for', 'while', 'do', 'switch'];

// Messages must never be sent anywhere but the direct connection, and only saved encrypted. These APIs can store
// or send data, so they are banned everywhere except the one module that saves the (encrypted) app data.
const PRIVACY_MESSAGE = 'Data never leaves the device unencrypted. Only src/core/storage/ may touch browser storage.';
const bannedGlobals = [
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'caches',
  'cookieStore',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'WebTransport',
];

const banGlobals = (allowed = []) => [
  'error',
  ...bannedGlobals.filter(name => !allowed.includes(name)).map(name => ({ name, message: PRIVACY_MESSAGE })),
];

const banProperties = (allowed = []) => [
  'error',
  ...bannedGlobals.filter(name => !allowed.includes(name)).flatMap(property => [
    { object: 'window', property, message: PRIVACY_MESSAGE },
    { object: 'globalThis', property, message: PRIVACY_MESSAGE },
    { object: 'self', property, message: PRIVACY_MESSAGE },
  ]),
  { object: 'navigator', property: 'sendBeacon', message: PRIVACY_MESSAGE },
  ...(allowed.includes('navigator.storage')
    ? []
    : [{ object: 'navigator', property: 'storage', message: PRIVACY_MESSAGE }]),
  { object: 'document', property: 'cookie', message: PRIVACY_MESSAGE },
];

// What each part of src/ must not import, so the parts stay layered: core (the engine) knows nothing of Redux or
// React; the store knows nothing of screens; screens reach live connections only through core/webrtc's helpers.
const SRC = path.resolve(import.meta.dirname, 'src');
const BANNED_IMPORTS = {
  core: ['store', 'features', 'ui', 'hooks'],
  store: ['features', 'ui', 'hooks'],
  features: ['core/webrtc/state.ts'],
};

const layers = {
  meta: { type: 'problem', schema: [] },
  create: (context) => {
    const [part] = path.relative(SRC, context.filename).split(path.sep);
    const banned = BANNED_IMPORTS[part] ?? [];

    const check = (node) => {
      const spec = node.source?.type === 'Literal' ? node.source.value : null;

      if (typeof spec !== 'string' || !spec.startsWith('.')) {
        return;
      }

      const target = path.relative(SRC, path.resolve(path.dirname(context.filename), spec)).split(path.sep).join('/');
      const hit = banned.find(item => target === item || target.startsWith(`${item}/`));

      if (hit) {
        context.report({ node, message: `src/${part} must not import from src/${hit}.` });
      }
    };

    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    };
  },
};

const vars = ['const', 'let', 'var'];

// The device clock is read only in src/core/time: times come from now() (the world's time when known), durations from
// performance.now(), which the device clock's changes don't move.
const CLOCK_MESSAGE = 'Use now() from src/core/time for a time, performance.now() for how long something took.';
const clockSyntax = [
  {
    selector: 'MemberExpression[object.name="Date"][property.name="now"]',
    message: CLOCK_MESSAGE,
  },
  { selector: 'NewExpression[callee.name="Date"][arguments.length=0]', message: CLOCK_MESSAGE },
];

// Props that hold text a person sees or hears.
const TEXT_PROPS = 'title|subtitle|label|aria-label|placeholder|alt|hint|confirmLabel|submitLabel|cancelLabel';

export default tseslint.config(
  // Third-party code, kept as its authors built it (src/vendor/*/README.md).
  { ignores: ['dist', 'dist-e2e', 'node_modules', 'src/vendor/**/*.mjs'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      globals: globals.browser,
    },
  },
  {
    files: ['**/*.tsx'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
  },
  // Formatting (auto-fixable with `npm run lint:fix`).
  stylistic.configs.customize({ indent: 2, quotes: 'single', semi: true, braceStyle: '1tbs', jsx: true }),
  {
    rules: {
      '@stylistic/max-statements-per-line': ['error', { max: 1 }],
      '@stylistic/brace-style': ['error', '1tbs', { allowSingleLine: false }],
      '@stylistic/curly-newline': ['error', { minElements: 1 }],
      '@stylistic/no-floating-decimal': 'error',
      '@stylistic/max-len': ['error', { code: 120, ignoreUrls: true, ignoreRegExpLiterals: true }],
      // Blank lines around ifs, loops and blocks of variable declarations, and around every function.
      // (Later entries win, so the function entries come last.)
      '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: '*', next: loops },
        { blankLine: 'always', prev: loops, next: '*' },
        { blankLine: 'always', prev: '*', next: vars },
        { blankLine: 'always', prev: vars, next: '*' },
        { blankLine: 'any', prev: vars, next: vars },
        { blankLine: 'always', prev: functionStatements, next: '*' },
        { blankLine: 'always', prev: '*', next: functionStatements },
      ],
      'curly': ['error', 'all'],
      // Functions are arrow functions: `const f = () => ...`.
      'func-style': ['error', 'expression'],
      'prefer-arrow-callback': 'error',
      // `Boolean(x)`, `Number(x)`, `String(x)` instead of `!!x`, `+x`, `'' + x`.
      'no-implicit-coercion': ['error', { boolean: true, number: true, string: true }],
      'one-var': ['error', 'never'],
      'no-restricted-globals': banGlobals(),
      'no-restricted-properties': banProperties(),
      // Never log message content: only errors and warnings, and those must not include it.
      'no-console': ['error', { allow: ['error', 'warn'] }],
      // The browser's own popups look foreign and stop the page until answered: use ui/ConfirmDialog.
      'no-alert': 'error',
    },
  },
  {
    files: ['src/**'],
    ignores: ['src/core/time/**'],
    rules: { 'no-restricted-syntax': ['error', ...clockSyntax] },
  },
  {
    // Every text shown goes through t() (src/locales), so it can be translated. Names that stay as they are (the
    // app's and other products') are allowed.
    files: ['src/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...clockSyntax,
        {
          selector: 'JSXText[value=/[A-Za-z]/]:not([value=/^\\s*(P2P Chat|Apple Maps|Google Maps)\\s*$/])',
          message: 'Text in JSX must come from t() (see src/locales/en.json).',
        },
        {
          selector: `JSXAttribute[name.name=/^(${TEXT_PROPS})$/] > Literal[value=/[A-Za-z]/]`,
          message: 'Text in JSX must come from t() (see src/locales/en.json).',
        },
      ],
    },
  },
  {
    files: ['src/core/storage/**'],
    rules: {
      'no-restricted-globals': banGlobals(['indexedDB']),
      'no-restricted-properties': banProperties(['indexedDB', 'navigator.storage']),
    },
  },
  {
    // Only for what the first paint needs, before any other code (see early.ts).
    files: ['src/core/storage/early.ts'],
    rules: { 'no-restricted-globals': banGlobals(['localStorage']) },
  },
  {
    // SQLite's worker downloads SQLite's own code from the site that serves the app.
    files: ['src/core/storage/sqliteWorker.ts'],
    rules: {
      'no-restricted-globals': banGlobals(['fetch']),
      'no-restricted-properties': banProperties(['fetch', 'navigator.storage']),
    },
  },
  {
    // The encrypted SQLite (the saved data) is opened in one place: its worker, which runs only fixed statements.
    // installIdbVfs, which the worker gives it to, only needs its types.
    files: ['src/**'],
    ignores: ['src/core/storage/sqliteWorker.ts', 'src/core/storage/installIdbVfs.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{
        group: ['**/vendor/sqlite3mc/*'],
        message: 'Only src/core/storage/sqliteWorker.ts loads SQLite: use data.',
      }] }],
    },
  },
  {
    files: ['src/**'],
    plugins: { app: { rules: { layers } } },
    rules: { 'app/layers': 'error' },
  },
  {
    // Fetches TURN credentials, the site's own version number (from GitHub Pages, which serves the app anyway), the
    // real map's pieces (from OpenFreeMap, only with the real map on), the world's time (see core/time/config.ts), the
    // address search (Nominatim, only when Search is pressed: see core/places/config.ts), and what writes out speech
    // (its engine from the site itself, its languages from Hugging Face, only once wanted: core/speech/config.ts).
    files: [
      'src/core/turn/**',
      'src/core/update/**',
      'src/core/map/fetchMapFile.ts',
      'src/core/time/askSource.ts',
      'src/core/places/searchPlaces.ts',
      'src/core/speech/fetchSpeechFile.ts',
      'src/core/speech/speechWorker.ts',
    ],
    rules: {
      'no-restricted-globals': banGlobals(['fetch']),
      'no-restricted-properties': banProperties(['fetch']),
    },
  },
  {
    // The service worker: keeps the app's own files (fetched from the site that serves the app, kept in the Cache
    // API), streams downloads to disk and hands saved files to players.
    files: ['public/sw.js'],
    languageOptions: { globals: globals.serviceworker },
    rules: {
      'no-restricted-globals': banGlobals(['fetch', 'caches']),
      'no-restricted-properties': banProperties(['fetch', 'caches']),
    },
  },
  {
    // The Cloudflare Worker runs on Cloudflare, not in the app.
    files: ['worker/**'],
    languageOptions: { globals: globals.serviceworker },
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-properties': 'off',
    },
  },
  {
    // Node config files and scripts, not app code.
    files: ['*.config.{js,ts}', 'scripts/**'],
    languageOptions: { globals: globals.node },
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-properties': 'off',
      'no-console': 'off',
    },
  },
);
