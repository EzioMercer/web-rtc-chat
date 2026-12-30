import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

// Identifies this build: the commit on GitHub Actions, and the build time, as one commit can be built again (its files
// then have other names).
const builtAt = Date.now();
const version = [process.env.GITHUB_SHA, builtAt].filter(Boolean).join('-');

// Publishes version.json next to the app, so an open tab can see that a newer build is out (src/core/update/), and
// writes the version into the page, so the worker keeps it only with its own files.
const versionFile = (): Plugin => ({
  name: 'version-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, built: builtAt }) });
  },
  transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'version', content: version }, injectTo: 'head' }],
});

// Built files the worker doesn't keep: itself, the version check (always asked from the site), the page (kept as the
// app's address) and the picture only link previews use.
const NOT_KEPT = new Set(['sw.js', 'version.json', 'index.html', 'og-image.jpg']);

const listFiles = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry => (
  entry.isDirectory() ? listFiles(join(dir, entry.name)) : [join(dir, entry.name)]
));

// The map engine's files (MapLibre and its worker): kept by the worker only while the real map is on.
const MAP_FILE = /^assets\/maplibre-/;

// The speech engine (TinyASR), as big as the rest of the app: kept only once voice messages are written out here.
const SPEECH_FILE = /^assets\/tinyasr/;

// A language's texts or emoji words, by its code: src/locales/de.json, src/locales/emoji/de.json.
const LANGUAGE_FILE = /[\\/]src[\\/]locales[\\/](?:emoji[\\/])?([\w-]+)\.json$/;

// Writes the build's file list, its language files, the map and speech engines' files and its version into the service
// worker (public/sw.js), so it keeps exactly these files (a language's only once it is downloaded, the map's only while
// the real map is on, the speech engine's only once it is used) and a new build is a new worker.
const workerFiles = (): Plugin => {
  let outDir = '';
  // Each language's built files, by language code: its texts (src/locales/de.json -> assets/de-<hash>.js) and its
  // emoji words (src/locales/emoji/de.json -> assets/emoji-de-<hash>.js). English's texts are built in and its emoji
  // words, which every language's emoji search uses, are kept like any other file.
  const languages: Record<string, string[]> = {};

  return {
    name: 'worker-files',
    apply: 'build',
    configResolved: (config) => {
      outDir = config.build.outDir;
    },
    generateBundle: (_options, bundle) => {
      for (const chunk of Object.values(bundle)) {
        const code = chunk.type === 'chunk' && chunk.facadeModuleId?.match(LANGUAGE_FILE)?.[1];

        if (code && code !== 'en') {
          languages[code] = [...languages[code] ?? [], chunk.fileName];
        }
      }
    },
    closeBundle: (error?: Error) => {
      // A failed build wrote nothing: its own error is the one to show.
      if (error) {
        return;
      }

      const languageFiles = new Set(Object.values(languages).flat());
      const built = listFiles(outDir)
        .map(file => relative(outDir, file).split('\\').join('/'))
        .filter(file => !NOT_KEPT.has(file) && !languageFiles.has(file))
        .sort();
      const files = built.filter(file => !MAP_FILE.test(file) && !SPEECH_FILE.test(file));
      const mapFiles = built.filter(file => MAP_FILE.test(file));
      const speechFiles = built.filter(file => SPEECH_FILE.test(file));
      const worker = join(outDir, 'sw.js');
      const source = readFileSync(worker, 'utf8');
      const written = source
        .replace('const FILES = null;', `const FILES = ${JSON.stringify(files)};`)
        .replace('const LANGUAGES = null;', `const LANGUAGES = ${JSON.stringify(languages)};`)
        .replace('const MAP = null;', `const MAP = ${JSON.stringify(mapFiles)};`)
        .replace('const SPEECH = null;', `const SPEECH = ${JSON.stringify(speechFiles)};`)
        .replace('const VERSION = \'dev\';', `const VERSION = ${JSON.stringify(version)};`)
        .replace('const BUILT = 0;', `const BUILT = ${builtAt};`);

      if (/^const (FILES|LANGUAGES|MAP|SPEECH) = null;|^const (VERSION = 'dev'|BUILT = 0);/m.test(written)) {
        throw new Error('sw.js: FILES, LANGUAGES, MAP, SPEECH, VERSION and BUILT not found');
      }

      writeFileSync(worker, written);
    },
  };
};

// The oldest browsers the app supports, from package.json's browserslist (README, Browser support), as the build's
// targets: "safari >= 17.5" -> "safari17.5". Phones' entries name the same engines as computers'.
const BUILD_NAMES: Record<string, string> = { ios_saf: 'ios', and_chr: 'chrome', and_ff: 'firefox' };
const { browserslist } = JSON.parse(readFileSync('package.json', 'utf8')) as { browserslist: string[] };
const buildTarget = [...new Set(browserslist.map((entry) => {
  const [, name, version] = entry.match(/^(\w+) >= ([\d.]+)$/) ?? [];

  if (!name) {
    throw new Error(`package.json browserslist: "${entry}" isn't "<browser> >= <version>"`);
  }

  return `${BUILD_NAMES[name] ?? name}${version}`;
}))];

export default defineConfig({
  // GitHub Pages serves the site from https://<user>.github.io/web-rtc-chat/
  base: '/web-rtc-chat/',
  plugins: [
    react(),
    // React Compiler memoizes every component and hook, so nothing is memoized by hand. Any one it can't compile
    // stops the build (and the dev server's page), so none is left running unoptimized without anyone noticing.
    babel({ presets: [reactCompilerPreset({ panicThreshold: 'all_errors' })] }),
    versionFile(),
    workerFiles(),
  ],
  build: {
    target: buildTarget,
    // A file loaded later is asked for by its import() alone, not by a link before it too: once that link's request has
    // failed, Safari answers every further import() of the file with the same failure, without asking again.
    modulePreload: { resolveDependencies: (_file, deps, { hostType }) => (hostType === 'html' ? deps : []) },
    rolldownOptions: {
      output: {
        // A language's emoji words apart from its texts, which have the same file name in another folder.
        chunkFileNames: chunk => (/[\\/]src[\\/]locales[\\/]emoji[\\/]/.test(chunk.facadeModuleId ?? '')
          ? 'assets/emoji-[name]-[hash].js'
          : 'assets/[name]-[hash].js'),
        // Big libraries in files of their own: their names (hashes) stay the same across app versions, so the worker
        // keeps them instead of downloading them again.
        codeSplitting: {
          groups: [
            { name: 'phone', test: /node_modules[\\/]libphonenumber-js/ },
            { name: 'flags', test: /node_modules[\\/]country-flag-icons/ },
            { name: 'maplibre', test: /node_modules[\\/]maplibre-gl/ },
            // All a start needs in one file: what the windows loaded later (src/features/later/) use too would
            // otherwise be spread over many small ones, each a request of its own.
            { name: 'app', tags: ['$initial'] },
          ],
        },
      },
    },
  },
  // Workers are modules (the saved chats' database worker imports SQLite).
  worker: { format: 'es' },
  define: { __APP_VERSION__: JSON.stringify(version), __APP_BUILT__: JSON.stringify(builtAt) },
});
