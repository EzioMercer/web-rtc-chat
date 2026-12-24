import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { failureOf } from '../../src/core/failure/failureOf.ts';
import { failureReport } from '../../src/core/failure/failureReport.ts';
import { MissingFile } from '../../src/core/failure/MissingFile.ts';
import { FailureKind } from '../../src/core/failure/types.ts';
import { StorageClosed } from '../../src/core/storage/StorageClosed.ts';

beforeEach(() => {
  vi.stubGlobal('__APP_VERSION__', 'abc123');
  vi.stubGlobal('navigator', { userAgent: 'A browser' });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const SITE = 'https://example.github.io/web-rtc-chat/assets/index-Ab12.js';

const thrown = (err: Error, stack = '') => Object.assign(err, { stack });

describe('failureOf', () => {
  it('says what can be done about it', () => {
    expect(failureOf(new StorageClosed(new DOMException('No', 'SecurityError'))).kind).toBe(FailureKind.Storage);
    expect(failureOf(new MissingFile(new TypeError('Failed to fetch'))).kind).toBe(FailureKind.MissingFile);
    expect(failureOf(new TypeError('x is not a function')).kind).toBe(FailureKind.Other);
    expect(failureOf('odd').kind).toBe(FailureKind.Other);
  });
});

describe('failureReport', () => {
  it('has what went wrong, where, the version and the browser', () => {
    const err = thrown(
      new TypeError('Cannot read properties of undefined (reading \'length\')'),
      `TypeError: Cannot read properties of undefined (reading 'length')
    at drawChat (${SITE}:12:3456)
    at new Thing (${SITE}?v=2:1:2)
    at ${SITE}:7:8`,
    );

    expect(failureReport(err)).toBe([
      'TypeError: Cannot read properties of undefined (reading \'length\')',
      '  drawChat index-Ab12.js:12:3456',
      '  new Thing index-Ab12.js:1:2',
      '  index-Ab12.js:7:8',
      'Version abc123',
      'A browser',
    ].join('\n'));
  });

  it('reads Firefox\'s and Safari\'s way of saying where', () => {
    const stack = `drawChat@${SITE}:12:34\n@${SITE}:5:6\nmodule code@[native code]`;

    expect(failureReport(thrown(new Error('No'), stack)))
      .toContain('  drawChat index-Ab12.js:12:34\n  index-Ab12.js:5:6\nVersion');
  });

  it('says what caused it', () => {
    expect(failureReport(thrown(new StorageClosed(thrown(new DOMException('Internal error.', 'UnknownError'))))))
      .toBe('StorageClosed: The browser did not open its storage\nCaused by UnknownError: Internal error.\n'
        + 'Version abc123\nA browser');
  });

  it('lists only so many places', () => {
    const stack = Array.from({ length: 50 }, (_, i) => `at f${i} (${SITE}:1:${i})`).join('\n');

    expect(failureReport(thrown(new Error('Deep'), stack)).split('\n')).toHaveLength(1 + 8 + 2);
  });

  // What browsers really say when a piece of text can't be read, with the text in it.
  const SECRET = 'Dinner with Zoe at eight';
  const KEY = 'k7Qp2mXv9RtYw3ZbN6cLf8HsJ1dGa5TeUo4iKrVnMxE';

  it.each([
    ['Chrome\'s JSON', new SyntaxError(`Unexpected token 'D', "${SECRET}" is not valid JSON`)],
    ['Safari\'s JSON', new SyntaxError('JSON Parse error: Unexpected identifier "Dinner"')],
    ['Firefox\'s address', new TypeError(`URL constructor: ${SECRET} is not a valid URL.`)],
    ['quoted words', new Error(`No emoji for '${SECRET}'`)],
    ['quoted in backticks', new Error(`Not found: \`${SECRET}\``)],
    ['a key', new Error(`No session ${KEY}`)],
    ['a key as a name', new TypeError(`Cannot read properties of undefined (reading '${KEY}')`)],
    ['an invite', new Error(`Failed to open https://example.github.io/web-rtc-chat/#invite=${KEY}`)],
    ['the words of the stack', thrown(new SyntaxError('x'), `SyntaxError: "${SECRET}"\n    at parse (${SITE}:1:2)`)],
    ['an invite in the stack', thrown(new Error('x'), `at open (https://example.org/#invite=${KEY}:1:2)`)],
    ['something thrown that is no error', SECRET],
  ])('leaves out what someone wrote: %s', (_what, err) => {
    const report = failureReport(err);

    expect(report).not.toContain(KEY);
    expect(report).not.toMatch(/Zoe|Dinner|eight/);
  });
});
