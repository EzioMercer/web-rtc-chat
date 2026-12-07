import { describe, expect, it } from 'vitest';
import { MAX_FILE_NAME_CHARS, MAX_MIME_CHARS } from '../../src/core/webrtc/config.ts';
import { parseFileMeta } from '../../src/core/webrtc/parseFileMeta.ts';

const meta = (extra: Record<string, unknown> = {}) => JSON.stringify({
  id: 'f1',
  name: 'a.txt',
  size: 10,
  mime: 'text/plain',
  hash: 'a'.repeat(64),
  ...extra,
});

describe('parseFileMeta', () => {
  it('keeps a file\'s first message', () => {
    expect(parseFileMeta(meta({ packed: 4, waited: 5, replyTo: 'p.x', hash: 'a'.repeat(64), more: 1 }))).toEqual({
      id: 'f1',
      name: 'a.txt',
      size: 10,
      mime: 'text/plain',
      packed: 4,
      waited: 5,
      replyTo: 'p.x',
      hash: 'a'.repeat(64),
    });
  });

  it('refuses sizes that never end, and names or types too long', () => {
    expect(parseFileMeta(meta({ size: 1.5 }))).toBeNull();
    expect(parseFileMeta(meta({ size: -1 }))).toBeNull();
    expect(parseFileMeta(meta({ packed: 0 }))).toBeNull();
    expect(parseFileMeta(meta({ hash: 'xyz' }))).toBeNull();
    // Without a fingerprint the bytes wouldn't wait for an answer.
    expect(parseFileMeta(meta({ hash: undefined }))).toBeNull();
    expect(parseFileMeta(meta({ name: 'n'.repeat(MAX_FILE_NAME_CHARS + 1) }))).toBeNull();
    expect(parseFileMeta(meta({ name: 'n'.repeat(MAX_FILE_NAME_CHARS) }))).not.toBeNull();
    expect(parseFileMeta(meta({ mime: 'm'.repeat(MAX_MIME_CHARS + 1) }))).toBeNull();
    expect(parseFileMeta('{')).toBeNull();
    expect(parseFileMeta(5)).toBeNull();
  });

  it('drops a voice message\'s note that isn\'t one', () => {
    expect(parseFileMeta(meta({ note: { type: 0, duration: 1000, wave: [1, 2, 99] } }))).not.toHaveProperty('note');
    expect(parseFileMeta(meta({ note: { type: 0, duration: 1000, wave: [1, 2] } }))).toMatchObject({
      note: { type: 0, duration: 1000, wave: [1, 2] },
    });
  });
});
