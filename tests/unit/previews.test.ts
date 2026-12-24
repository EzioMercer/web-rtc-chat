import { describe, expect, it } from 'vitest';
import { NoteType } from '../../src/core/chat/types.ts';
import { mediaBox } from '../../src/features/chat/FileBubble/mediaBox.ts';
import { Preview, previewOf } from '../../src/features/chat/previewOf.ts';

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
    expect(mediaBox(16, 12)).toEqual({ width: 16, aspectRatio: '16 / 12', minWidth: 16, minHeight: 12 });
  });

  it('makes a big one as high as it can be at most, its shape kept', () => {
    expect(mediaBox(1600, 1280)).toEqual({ width: 400, aspectRatio: '1600 / 1280', minWidth: 44, minHeight: 44 });
  });

  it('leaves something to hit of a very tall or flat one', () => {
    expect(mediaBox(100, 10_000)).toMatchObject({ width: 3.2, minWidth: 44 });
    expect(mediaBox(10_000, 100)).toMatchObject({ width: 10_000, minHeight: 44 });
  });
});
