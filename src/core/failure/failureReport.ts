import { REPORT_FRAMES, REPORT_MESSAGE_CHARS, REPORT_WORD_CHARS } from './config.ts';

const LEFT_OUT = '…';

// What browsers put in quotes in an error's words: a name in the code ("reading 'length'"), or a piece of the text that
// couldn't be read.
const QUOTED = /(["'`])((?:(?!\1).)*)\1/g;
const CODE_NAME = /^[\w$.()[\]?-]*$/;

// Browsers repeat a piece of what they couldn't read in these, also without quotes: a message or a name may be in it.
const REPEATS_TEXT = /not a valid URL|JSON/i;

// An error's own words without anything a person wrote or a key: only what can be a name in the code stays.
const plainWords = (err: Error): string => {
  if (err.name === 'SyntaxError' || REPEATS_TEXT.test(err.message)) {
    return LEFT_OUT;
  }

  return err.message
    .replace(QUOTED, (all, _quote, words: string) => (CODE_NAME.test(words) ? all : `"${LEFT_OUT}"`))
    // An address keeps no more than its site and path: an invite is in what follows them.
    .replace(/(https?:\/\/[^\s?#"']*)[?#][^\s"']*/g, `$1${LEFT_OUT}`)
    .replace(/\S+/g, word => (word.length > REPORT_WORD_CHARS && !word.startsWith('http') ? LEFT_OUT : word))
    .slice(0, REPORT_MESSAGE_CHARS);
};

// Where in the code, one place a line: "drawChat index-Ab12.js:1:234". Chrome writes "at drawChat (address:1:234)",
// Firefox and Safari "drawChat@address:1:234". The error's words, which Chrome repeats above them, never match: only a
// file's name with a line and a column after it does.
const places = (stack: string): string[] => stack.split('\n').flatMap((line) => {
  const place = line.match(/^\s*(?:at )?([\w$.<>/ ]*?)[ (@]*(?:https?:|blob:)[^\s?#]*\/([\w$.-]+)(?:\?[^:]*)?:(\d+):(\d+)\)?$/);

  return place ? [`${place[1].trim()} ${place[2]}:${place[3]}:${place[4]}`.trim()] : [];
}).slice(0, REPORT_FRAMES);

const describe = (err: unknown): string => {
  if (!(err instanceof Error || err instanceof DOMException)) {
    return `Not an error: ${typeof err}`;
  }

  return [`${err.name}: ${plainWords(err)}`, ...places(err.stack ?? '').map(place => `  ${place}`)].join('\n');
};

// What a bug report needs, for the user to copy: what went wrong and where in the code, the app's version and the
// browser. In English, as the connection log is. Nothing written by a person, no name, key or invite is in it.
export const failureReport = (err: unknown): string => {
  const cause = err instanceof Error ? err.cause : undefined;

  return [
    describe(err),
    ...(cause ? [`Caused by ${describe(cause)}`] : []),
    `Version ${__APP_VERSION__}`,
    navigator.userAgent,
  ].join('\n');
};
