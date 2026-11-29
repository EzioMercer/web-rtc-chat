import type { Texts } from './types.ts';

// The app's own language: built in, and the one every other file is checked against.
export const ENGLISH = 'en';

// Every other language, one file each, named by its language code (az.json, pt-BR.json). Each is a file of its own
// in the build, downloaded only when chosen; the worker keeps the downloaded ones, so they switch offline too.
export const LANGUAGE_FILES = import.meta.glob<Texts>(['../../locales/*.json', '!../../locales/en.json'], {
  import: 'default',
});

const codeOf = (path: string) => path.slice(path.lastIndexOf('/') + 1, -'.json'.length);

// Every language the app has, by code.
export const LANGUAGES = [ENGLISH, ...Object.keys(LANGUAGE_FILES).map(codeOf)].sort();

export const filePath = (code: string) => `../../locales/${code}.json`;
