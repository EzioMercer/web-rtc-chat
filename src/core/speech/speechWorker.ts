// The speech engine, in a worker of its own: TinyASR's WebAssembly, which writes out one sound at a time. It asks
// nothing of the network but its own code, from our site: models and sounds come from the page.
import { baseLanguage } from './baseLanguage.ts';
import { LANGUAGE_SECONDS, LEAST_SPEECH, MAX_LOADED, MAX_MODEL_BYTES, SPEECH_RATE, SPEECH_STEP } from './config.ts';
import { SpeechOp } from './SpeechOp.ts';
import type { HeardWord } from './types.ts';
import type { Heard, SpeechAnswer, SpeechReply, SpeechRequest } from './workerTypes.ts';

// The engine's functions (see include/tinyasr.h and tinylid.h in its repository). Every number is an address in its
// memory, or a count.
type Engine = {
  memory: WebAssembly.Memory;
  tinyasr_alloc: (bytes: number) => number;
  tinyasr_dealloc: (at: number, bytes: number) => void;
  tinyasr_load: (
    model: number,
    modelBytes: number,
    voice: number,
    voiceBytes: number,
    error: number,
    errorBytes: number,
  ) => number;
  tinyasr_free: (model: number) => void;
  tinyasr_lang_count: (model: number) => number;
  tinyasr_lang: (model: number, i: number) => number;
  tinyasr_file_new: (model: number, language: number, beam: number, error: number, errorBytes: number) => number;
  tinyasr_file_push: (file: number, samples: number, count: number) => void;
  tinyasr_file_finish: (file: number) => void;
  tinyasr_file_next: (file: number) => number;
  tinyasr_file_free: (file: number) => void;
  tinylid_load: (model: number, bytes: number) => number;
  tinylid_set_vad: (model: number, voice: number, bytes: number) => number;
  tinylid_num_languages: (model: number) => number;
  tinylid_language: (model: number, i: number) => number;
  tinylid_speech: (model: number, samples: number, count: number, out: number) => bigint;
  tinylid_predict: (
    model: number,
    samples: number,
    count: number,
    rate: number,
    exact: number,
    out: number,
  ) => number;
};

type Part = { at: number; bytes: number };

// A module with one relaxed SIMD instruction in it: only browsers that have those take it.
const RELAXED = new Uint8Array([
  0,
  97,
  115,
  109,
  1,
  0,
  0,
  0,
  1,
  5,
  1,
  96,
  0,
  1,
  123,
  3,
  2,
  1,
  0,
  10,
  15,
  1,
  13,
  0,
  65,
  1,
  253,
  15,
  65,
  2,
  253,
  15,
  253,
  128,
  2,
  11,
]);
const PLAIN_URL = new URL('../../vendor/tinyasr/tinyasr.wasm', import.meta.url).href;
const RELAXED_URL = new URL('../../vendor/tinyasr/tinyasr-relaxed.wasm', import.meta.url).href;
const ERROR_BYTES = 512;
// Its answers to "which language" that name none.
const NO_LANGUAGE = new Set(['nospeech', 'other']);

let engine: Engine | null = null;
// What hears where somebody speaks, and what hears the language.
let voice: Part | null = null;
let hearing = 0;
// The languages' models, by name, the one used last at the end.
const models = new Map<string, number>();
let sound = new Float32Array();
// The text being written, piece after piece of a sound.
let writing = 0;
// The writing under way is to stop.
let stopped = false;

const ready = (): Engine => {
  if (!engine) {
    throw new Error('Speech: not started');
  }

  return engine;
};

const take = (bytes: number): Part => {
  const at = ready().tinyasr_alloc(bytes);

  if (!at) {
    throw new Error('Speech: no memory');
  }

  return { at, bytes };
};

const free = ({ at, bytes }: Part) => ready().tinyasr_dealloc(at, bytes);

// Its memory can move whenever it grows: looked at anew each time.
const memory = () => new Uint8Array(ready().memory.buffer);

const readText = (at: number): string => {
  const bytes = memory();

  return new TextDecoder().decode(bytes.slice(at, bytes.indexOf(0, at)));
};

const putText = (text: string): Part => {
  const bytes = new TextEncoder().encode(`${text}\0`);
  const part = take(bytes.length);

  memory().set(bytes, part.at);

  return part;
};

const putSamples = (samples: Float32Array): Part => {
  const part = take(samples.length * samples.BYTES_PER_ELEMENT);

  new Float32Array(ready().memory.buffer, part.at, samples.length).set(samples);

  return part;
};

// A gzip file unpacked straight into the engine's memory, piece by piece. Its last 4 bytes say how long it is unpacked.
const unpack = async (file: Blob): Promise<Part> => {
  const bytes = new DataView(await file.slice(-4).arrayBuffer()).getUint32(0, true);

  if (bytes > MAX_MODEL_BYTES) {
    throw new Error('Speech: the file is too big');
  }

  const part = take(bytes);
  const reader = file.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let done = 0;

  try {
    for (let piece = await reader.read(); !piece.done; piece = await reader.read()) {
      if (done + piece.value.length > bytes) {
        throw new Error('Speech: the file is longer than it says');
      }

      memory().set(piece.value, part.at + done);
      done += piece.value.length;
    }

    if (done !== bytes) {
      throw new Error('Speech: the file is shorter than it says');
    }
  } catch (err) {
    free(part);
    throw err;
  }

  return part;
};

const start = async (voiceFile: Blob, languageFile: Blob) => {
  const url = WebAssembly.validate(RELAXED) ? RELAXED_URL : PLAIN_URL;
  const { instance } = await WebAssembly.instantiateStreaming(
    fetch(url, { credentials: 'same-origin' }),
    { env: { now: () => performance.now() / 1000 } },
  );

  engine = instance.exports as unknown as Engine;
  voice = await unpack(voiceFile);

  const model = await unpack(languageFile);

  hearing = engine.tinylid_load(model.at, model.bytes);
  free(model);

  if (!hearing || engine.tinylid_set_vad(hearing, voice.at, voice.bytes) !== 0) {
    throw new Error('Speech: this version does not know its files');
  }
};

const load = async (name: string, file: Blob) => {
  if (models.has(name) || !voice) {
    return;
  }

  const { tinyasr_free, tinyasr_load } = ready();

  while (models.size >= MAX_LOADED) {
    const [oldest, model] = [...models][0];

    models.delete(oldest);
    tinyasr_free(model);
  }

  const part = await unpack(file);
  const error = take(ERROR_BYTES);
  const model = tinyasr_load(part.at, part.bytes, voice.at, voice.bytes, error.at, error.bytes);
  const reason = model ? '' : readText(error.at);

  free(part);
  free(error);

  if (!model) {
    throw new Error(`Speech: ${name} could not be loaded: ${reason}`);
  }

  models.set(name, model);
};

// All channels as one.
const mix = ([first = new Float32Array(), ...others]: Float32Array<ArrayBuffer>[]) => {
  others.forEach(channel => channel.forEach((value, i) => {
    first[i] += value;
  }));

  return others.length ? first.map(value => value / (others.length + 1)) : first;
};

// Keeps a sound, or a piece of one, to be written out, and says how much speech is in it and in which language.
const hear = (channels: Float32Array<ArrayBuffer>[]): Heard => {
  const { tinylid_language, tinylid_num_languages, tinylid_predict, tinylid_speech } = ready();
  const count = tinylid_num_languages(hearing);

  sound = mix(channels);

  // What is listened to for the language is at its beginning: a minute of it surely has enough.
  const first = putSamples(sound.subarray(0, 2 * LANGUAGE_SECONDS * SPEECH_RATE));
  const speech = take(first.bytes);
  const chances = take(count * Float32Array.BYTES_PER_ELEMENT);

  try {
    const spoken = Math.max(0, Number(tinylid_speech(hearing, first.at, first.bytes / 4, speech.at)));

    if (spoken < LEAST_SPEECH * SPEECH_RATE) {
      // Nobody speaks in its first minute: somebody may later, but nothing says in which language.
      return { seconds: spoken / SPEECH_RATE, chances: {} };
    }

    const heard = tinylid_predict(
      hearing,
      speech.at,
      Math.min(spoken, LANGUAGE_SECONDS * SPEECH_RATE),
      SPEECH_RATE,
      0,
      chances.at,
    );
    const list = new Float32Array(ready().memory.buffer, chances.at, count);

    return {
      seconds: spoken / SPEECH_RATE,
      chances: heard === 0
        ? Object.fromEntries([...list].map((chance, i): [string, number] => (
            [readText(tinylid_language(hearing, i)), chance]
          )).filter(([code]) => !NO_LANGUAGE.has(code)))
        : {},
    };
  } finally {
    [first, speech, chances].forEach(free);
  }
};

// The model's own code for a language: itself, or its first script or variant ("uz-Latn" for "uz").
const codeIn = (model: number, language: string): string => {
  const { tinyasr_lang, tinyasr_lang_count } = ready();
  const codes = Array.from({ length: tinyasr_lang_count(model) }, (_, i) => readText(tinyasr_lang(model, i)));

  return codes.find(code => code.toLowerCase() === language.toLowerCase())
    ?? codes.find(code => baseLanguage(code) === baseLanguage(language))
    ?? language;
};

// Lets what came meanwhile be heard: a stop.
const turn = () => new Promise<void>((resolve) => {
  const { port1, port2 } = new MessageChannel();

  port1.onmessage = () => {
    port1.close();
    resolve();
  };
  port2.postMessage(null);
});

// Lets go of the text being written.
const close = () => {
  if (writing) {
    ready().tinyasr_file_free(writing);
    writing = 0;
  }
};

const begin = (name: string, language: string) => {
  const model = models.get(name);

  close();

  if (model === undefined) {
    throw new Error(`Speech: ${name} is not loaded`);
  }

  models.delete(name);
  models.set(name, model);

  const code = putText(codeIn(model, language));
  const error = take(ERROR_BYTES);

  // Beam 1: the fastest, and in our tests as good as the slower ones.
  writing = ready().tinyasr_file_new(model, code.at, 1, error.at, error.bytes);

  const reason = writing ? '' : readText(error.at);

  free(code);
  free(error);

  if (!writing) {
    throw new Error(`Speech: ${language} could not be written: ${reason}`);
  }
};

// The words it is sure of by now.
const collect = (): HeardWord[] => {
  const words: HeardWord[] = [];

  for (let at = ready().tinyasr_file_next(writing); at; at = ready().tinyasr_file_next(writing)) {
    words.push(...JSON.parse(readText(at)) as HeardWord[]);
  }

  return words;
};

const write = async (tell: (part: number, words: HeardWord[]) => void): Promise<boolean> => {
  stopped = false;

  for (let at = 0; at < sound.length; at += SPEECH_STEP) {
    const samples = putSamples(sound.subarray(at, at + SPEECH_STEP));

    ready().tinyasr_file_push(writing, samples.at, samples.bytes / 4);
    free(samples);
    tell(Math.min(1, (at + SPEECH_STEP) / sound.length), collect());
    await turn();

    if (stopped) {
      close();

      return false;
    }
  }

  return true;
};

const finish = (): HeardWord[] => {
  ready().tinyasr_file_finish(writing);

  const words = collect();

  close();

  return words;
};

const scope = self as unknown as {
  postMessage: (reply: SpeechReply) => void;
  onmessage: ((event: MessageEvent<{ id: number; request: SpeechRequest }>) => void) | null;
};

const answer = async (id: number, request: SpeechRequest): Promise<SpeechAnswer> => {
  switch (request.op) {
    case SpeechOp.Start:
      await start(request.voice, request.language);

      return null;
    case SpeechOp.Load:
      await load(request.name, request.model);

      return null;
    case SpeechOp.Has:
      return models.has(request.name);
    case SpeechOp.Hear:
      return hear(request.sound);
    case SpeechOp.Take:
      sound = mix(request.sound);

      return null;
    case SpeechOp.Write:
      if (request.first) {
        begin(request.name, request.language);
      }

      return write((part, words) => scope.postMessage({ id, part, words }));
    case SpeechOp.Finish:
      return finish();
    default:
      stopped = true;

      return null;
  }
};

scope.onmessage = ({ data: { id, request } }) => {
  answer(id, request).then(
    given => scope.postMessage({ id, answer: given }),
    (err: unknown) => scope.postMessage({ id, error: String((err as Error | null)?.message ?? err) }),
  );
};
