import { describe, expect, it } from 'vitest';
import { MAX_TEXT_CHARS } from '../../src/core/chat/config.ts';
import { MAX_FILE_NAME_CHARS, MAX_MIME_CHARS } from '../../src/core/webrtc/config.ts';
import { parseControl } from '../../src/core/webrtc/parseControl.ts';
import { parseFileStart } from '../../src/core/webrtc/parseFileStart.ts';
import { ControlType } from '../../src/core/webrtc/types.ts';

const offer = (extra: Record<string, unknown> = {}) => parseControl(JSON.stringify({
  t: ControlType.FileOffer,
  id: 'f1',
  name: 'a.txt',
  size: 10,
  mime: 'text/plain',
  ...extra,
}));

const start = (extra: Record<string, unknown> = {}) => JSON.stringify({ id: 'f1', hash: 'a'.repeat(64), ...extra });

describe('a file\'s offer (on the control channel)', () => {
  it('keeps what the file is, and only that', () => {
    expect(offer({ replyTo: 'p.x', waited: 5, packed: 4, hash: 'a'.repeat(64), more: 1 })).toEqual({
      t: ControlType.FileOffer,
      id: 'f1',
      name: 'a.txt',
      size: 10,
      mime: 'text/plain',
      replyTo: 'p.x',
    });
  });

  it('refuses sizes that never end, names or types too long, and ids not of theirs', () => {
    expect(offer({ size: 1.5 })).toBeNull();
    expect(offer({ size: -1 })).toBeNull();
    expect(offer({ size: '10' })).toBeNull();
    expect(offer({ size: Number.MAX_SAFE_INTEGER + 2 })).toBeNull();
    expect(offer({ name: 'n'.repeat(MAX_FILE_NAME_CHARS + 1) })).toBeNull();
    expect(offer({ name: 'n'.repeat(MAX_FILE_NAME_CHARS) })).not.toBeNull();
    expect(offer({ name: 5 })).toBeNull();
    expect(offer({ mime: 'm'.repeat(MAX_MIME_CHARS + 1) })).toBeNull();
    expect(offer({ id: 'p.f1' })).toBeNull();
    expect(offer({ id: 'x'.repeat(65) })).toBeNull();
  });

  it('drops a voice message\'s note that isn\'t one', () => {
    expect(offer({ note: { type: 0, duration: 1000, wave: [1, 2, 99] } })).not.toHaveProperty('note');
    expect(offer({ note: { type: 0, duration: 1000, wave: [1, 2] } })).toMatchObject({
      note: { type: 0, duration: 1000, wave: [1, 2] },
    });
  });

  it('keeps a caption that is a text, and refuses the file for one that isn\'t', () => {
    expect(offer({ caption: ' Hello\nthere ' })).toMatchObject({ caption: ' Hello\nthere ' });
    expect(offer({ caption: 'c'.repeat(MAX_TEXT_CHARS) })).toMatchObject({ caption: 'c'.repeat(MAX_TEXT_CHARS) });
    expect(offer({ caption: 'c'.repeat(MAX_TEXT_CHARS + 1) })).toBeNull();
    // Only spaces and new lines would be an empty line under the file.
    expect(offer({ caption: ' \n\t ' })).toBeNull();
    expect(offer({ caption: '' })).toBeNull();
    expect(offer({ caption: 5 })).toBeNull();
    expect(offer({ caption: ['a'] })).toBeNull();
    expect(offer({ caption: null })).toBeNull();
    expect(offer()).not.toHaveProperty('caption');
  });

  it('shows no caption on a voice or video message', () => {
    expect(offer({ note: { type: 0, duration: 1000 }, caption: 'Hi' })).not.toHaveProperty('caption');
    // A note that isn't one makes it a plain file, which keeps its caption.
    expect(offer({ note: { type: 7, duration: 1000 }, caption: 'Hi' })).toMatchObject({ caption: 'Hi' });
  });

  it('keeps a withdrawal of one', () => {
    expect(parseControl(JSON.stringify({ t: ControlType.FileStop, id: 'f1', more: 1 })))
      .toEqual({ t: ControlType.FileStop, id: 'f1' });
    expect(parseControl(JSON.stringify({ t: ControlType.FileStop, id: 'p.f1' }))).toBeNull();
    expect(parseControl(JSON.stringify({ t: ControlType.FileStop }))).toBeNull();
  });
});

describe('a file channel\'s first message', () => {
  it('keeps which file it is, how it comes and its fingerprint, and only that', () => {
    expect(parseFileStart(start({ packed: 4, name: 'x', size: 99, more: 1 }))).toEqual({
      id: 'f1',
      packed: 4,
      hash: 'a'.repeat(64),
    });
  });

  it('refuses what isn\'t one', () => {
    expect(parseFileStart(start({ packed: 0 }))).toBeNull();
    expect(parseFileStart(start({ packed: 1.5 }))).toBeNull();
    expect(parseFileStart(start({ hash: 'xyz' }))).toBeNull();
    expect(parseFileStart(start({ hash: 'A'.repeat(64) }))).toBeNull();
    // Without a fingerprint the bytes wouldn't wait for an answer.
    expect(parseFileStart(start({ hash: undefined }))).toBeNull();
    expect(parseFileStart(start({ id: 5 }))).toBeNull();
    expect(parseFileStart('null')).toBeNull();
    expect(parseFileStart('{')).toBeNull();
    expect(parseFileStart(5)).toBeNull();
  });
});
