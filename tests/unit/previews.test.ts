import { describe, expect, it } from 'vitest';
import { validMessages } from '../../src/core/backup/validMessages.ts';
import { FileStatus, MessageAuthor, MessageKind, NoteType } from '../../src/core/chat/types.ts';
import { ControlType } from '../../src/core/webrtc/types.ts';
import { mediaBox } from '../../src/features/chat/FileBubble/mediaBox.ts';
import { Preview, previewOf } from '../../src/features/chat/previewOf.ts';
import { chatReducer, fileAdded, frameSeen } from '../../src/store/chat/chatSlice.ts';
import { parseKept } from './helpers/parseKept.ts';
import { chatOf } from '../../src/core/chat/chatOf.ts';

describe('previewOf', () => {
  it('knows what a file shows by its type', () => {
    expect(previewOf({ mime: 'image/png' })).toBe(Preview.Picture);
    expect(previewOf({ mime: 'video/mp4' })).toBe(Preview.Video);
    expect(previewOf({ mime: 'audio/ogg' })).toBe(Preview.Audio);
    expect(previewOf({ mime: 'audio/webm', note: { type: NoteType.Voice, duration: 1 } })).toBe(Preview.Voice);
    expect(previewOf({ mime: 'video/webm', note: { type: NoteType.Video, duration: 1 } })).toBe(Preview.VideoNote);
  });

  it('says nothing shows of any other', () => {
    ['application/zip', 'application/pdf', 'text/plain', '', 'x-image/png'].forEach((mime) => {
      expect(previewOf({ mime })).toBeNull();
    });
  });
});

describe('mediaBox', () => {
  it('keeps a small picture as big as it is', () => {
    expect(mediaBox({ width: 16, height: 12 }))
      .toEqual({ width: 16, aspectRatio: '16 / 12', minWidth: 16, minHeight: 12 });
  });

  it('makes a big one as high as it can be at most, its shape kept', () => {
    expect(mediaBox({ width: 1600, height: 1280 }))
      .toEqual({ width: 400, aspectRatio: '1600 / 1280', minWidth: 44, minHeight: 44 });
  });

  it('leaves something to hit of a very tall or flat one', () => {
    expect(mediaBox({ width: 100, height: 10_000 })).toMatchObject({ width: 3.2, minWidth: 44 });
    expect(mediaBox({ width: 10_000, height: 100 })).toMatchObject({ width: 10_000, minHeight: 44 });
  });
});

describe('a picture\'s own size (Frame)', () => {
  const frame = { width: 1600, height: 1200 };
  const wrong = [
    { width: 0, height: 5 },
    { width: 1.5, height: 5 },
    { width: -3, height: 5 },
    { width: Infinity, height: 5 },
    { width: '3', height: 5 },
    { width: 65_536, height: 5 },
    { width: 3 },
    [3, 5],
    'wide',
    null,
  ];

  const offerWith = (extra: object) => (
    parseKept({ t: ControlType.FileOffer, id: 'a', name: 'a.jpg', size: 3, mime: 'image/jpeg', ...extra })
  );

  it('comes with a file, checked; a wrong one is left out and the file stays', () => {
    expect(offerWith({ frame })).toMatchObject({ id: 'a', frame });
    // Nothing extra comes in with it.
    expect(offerWith({ frame: { ...frame, more: 1 } })).toMatchObject({ frame: { ...frame } });
    expect(offerWith({ frame: { ...frame, more: 1 } })).not.toHaveProperty('frame.more');

    wrong.forEach((value) => {
      const offer = offerWith({ frame: value });

      expect(offer).toMatchObject({ id: 'a' });
      expect(offer).not.toHaveProperty('frame');
    });
  });

  it('never comes with a voice or video message, which has a size of its own', () => {
    expect(offerWith({ frame, note: { type: NoteType.Video, duration: 1000 } })).not.toHaveProperty('frame');
  });

  it('is kept in backups, and only a right one', () => {
    const stored = {
      kind: MessageKind.File,
      id: 'f',
      from: MessageAuthor.Me,
      name: 'a.jpg',
      size: 3,
      mime: 'image/jpeg',
      status: FileStatus.Done,
      at: 1,
    };

    expect(validMessages([{ ...stored, frame }])).toEqual([{ ...stored, frame }]);
    // Saved before sizes were: as it is.
    expect(validMessages([stored])).toEqual([stored]);
    wrong.forEach(value => expect(validMessages([{ ...stored, frame: value }])).toEqual([]));
  });

  it('is what it turned out to be once it is shown', () => {
    const file = {
      id: 'f',
      from: MessageAuthor.Peer,
      name: 'a.jpg',
      size: 3,
      mime: 'image/jpeg',
      url: null,
      transferred: 3,
      status: FileStatus.Done,
      at: 1,
    };
    const added = chatReducer(undefined, fileAdded({ key: 'k', file }));
    const seen = chatReducer(added, frameSeen({ key: 'k', id: 'f', frame }));

    expect(chatOf(seen, 'k').messages[0]).toMatchObject({ frame });
    expect(chatReducer(seen, frameSeen({ key: 'k', id: 'gone', frame }))).toBe(seen);
  });
});
