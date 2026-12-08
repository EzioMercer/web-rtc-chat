import { describe, expect, it } from 'vitest';
import { MAX_TEXT_CHARS } from '../../src/core/chat/config.ts';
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

  it('keeps a caption that is a text, and refuses the file for one that isn\'t', () => {
    expect(parseFileMeta(meta({ caption: ' Hello\nthere ' }))).toMatchObject({ caption: ' Hello\nthere ' });
    expect(parseFileMeta(meta({ caption: 'c'.repeat(MAX_TEXT_CHARS) }))).toMatchObject({
      caption: 'c'.repeat(MAX_TEXT_CHARS),
    });
    expect(parseFileMeta(meta({ caption: 'c'.repeat(MAX_TEXT_CHARS + 1) }))).toBeNull();
    // Only spaces and new lines would be an empty line under the file.
    expect(parseFileMeta(meta({ caption: ' \n\t ' }))).toBeNull();
    expect(parseFileMeta(meta({ caption: '' }))).toBeNull();
    expect(parseFileMeta(meta({ caption: 5 }))).toBeNull();
    expect(parseFileMeta(meta({ caption: ['a'] }))).toBeNull();
    expect(parseFileMeta(meta({ caption: null }))).toBeNull();
    expect(parseFileMeta(meta())).not.toHaveProperty('caption');
  });

  it('shows no caption on a voice or video message', () => {
    expect(parseFileMeta(meta({ note: { type: 0, duration: 1000 }, caption: 'Hi' }))).not.toHaveProperty('caption');
    // A note that isn't one makes it a plain file, which keeps its caption.
    expect(parseFileMeta(meta({ note: { type: 7, duration: 1000 }, caption: 'Hi' }))).toMatchObject({ caption: 'Hi' });
  });
});
