import { LANGUAGE_FILE, MAX_MODEL_BYTES, VOICE_FILE } from './config.ts';
import type { ModelList, SpeechFile } from './types.ts';

// A model's file is named by its languages: "models/en-ru-uk.tzf.gz".
const MODEL = /^([a-z]{2,3}(?:-[a-z]{2,3})*)\.tzf\.gz$/;
const SHA256 = /^[0-9a-f]{64}$/;
const FOLDER = 'models/';

const readFile = (entry: unknown): SpeechFile[] => {
  const { path, size, lfs } = (entry ?? {}) as { path?: unknown; size?: unknown; lfs?: { oid?: unknown } };
  const hash = lfs?.oid;

  return typeof path === 'string' && path.startsWith(FOLDER) && Number.isSafeInteger(size) && (size as number) > 0
    && (size as number) <= MAX_MODEL_BYTES && typeof hash === 'string' && SHA256.test(hash)
    ? [{ name: path.slice(FOLDER.length), size: size as number, hash }]
    : [];
};

// What Hugging Face's list of TinyASR's files has for us; anything else in it is left out. Null when what every
// language needs isn't there: then it isn't the list this version knows.
export const readModelList = (answer: unknown): ModelList | null => {
  const files = Array.isArray(answer) ? answer.flatMap(readFile) : [];
  const helpers = files.filter(({ name }) => name === VOICE_FILE || name === LANGUAGE_FILE);
  const models = files.flatMap((file) => {
    const languages = file.name.match(MODEL)?.[1].split('-');

    return languages ? [{ ...file, languages }] : [];
  });

  return helpers.length === 2 && models.length ? { helpers, models } : null;
};
