import { describe, expect, it } from 'vitest';
import { canForward } from '../../src/core/chat/canForward.ts';
import { hasContent } from '../../src/core/chat/hasContent.ts';
import { stillToSend } from '../../src/core/chat/stillToSend.ts';
import {
  FileError,
  type FileMessage,
  FileStatus,
  type Message,
  MessageAuthor,
  MessageKind,
} from '../../src/core/chat/types.ts';
import { fromStored } from '../../src/core/history/fromStored.ts';
import { sameStored } from '../../src/core/history/sameStored.ts';
import { SMALLER_LEAST_BYTES } from '../../src/core/media/config.ts';
import { canBeSmaller } from '../../src/core/media/smaller/canBeSmaller.ts';
import { isMoving } from '../../src/core/media/smaller/isMoving.ts';
import { ControlType } from '../../src/core/webrtc/types.ts';
import { MessageAction } from '../../src/features/chat/MessageMenu/MessageAction.ts';
import { messageActions } from '../../src/features/chat/MessageList/messageActions.ts';
import { ChatReach } from '../../src/store/contacts/ChatReach.ts';
import { parseKept } from './helpers/parseKept.ts';

const making: FileMessage = {
  kind: MessageKind.File,
  id: 'f',
  from: MessageAuthor.Me,
  name: 'beach.png',
  size: 1000,
  mime: 'image/png',
  url: 'blob:x',
  transferred: 0,
  status: FileStatus.Waiting,
  at: 1,
  making: 0,
};

const number = (value: number) => {
  const bytes = new Uint8Array(4);

  new DataView(bytes.buffer).setUint32(0, value);

  return bytes;
};

const chunk = (name: string, length = 10) => [number(length), name, new Uint8Array(length), number(0)];

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const webp = (kind: string, flags: number) => (
  new Blob(['RIFF', number(100), 'WEBP', kind, number(10), new Uint8Array([flags, 0, 0, 0])])
);

const heif = (brand: string) => new Blob([number(24), 'ftyp', brand, new Uint8Array(100)]);

describe('which files have a smaller copy', () => {
  const file = (type: string, size = SMALLER_LEAST_BYTES) => new File([new Uint8Array(size)], 'a', { type });

  it('photos, as cameras and screenshots make them, that aren\'t small already', () => {
    expect(['jpeg', 'png', 'webp', 'avif', 'heic', 'heif', 'bmp'].every(kind => canBeSmaller(file(`image/${kind}`))))
      .toBe(true);
    expect(['image/gif', 'image/svg+xml', 'application/pdf', 'text/plain', ''].some(type => canBeSmaller(file(type))))
      .toBe(false);
    expect(canBeSmaller(file('image/jpeg', SMALLER_LEAST_BYTES - 1))).toBe(false);
  });

  it('not one that moves', async () => {
    expect(await isMoving(new Blob([PNG, ...chunk('IHDR', 13), ...chunk('acTL', 8), ...chunk('IDAT')]))).toBe(true);
    expect(await isMoving(new Blob([PNG, ...chunk('IHDR', 13), ...chunk('iCCP', 70_000), ...chunk('IDAT')])))
      .toBe(false);
    // Only a word in what it holds, not a chunk of its own.
    expect(await isMoving(new Blob([PNG, ...chunk('IHDR', 13), ...chunk('IDAT'), ...chunk('acTL', 8)]))).toBe(false);
    expect(await isMoving(webp('VP8X', 0x02))).toBe(true);
    expect(await isMoving(webp('VP8X', 0x10))).toBe(false);
    expect(await isMoving(webp('VP8 ', 0x02))).toBe(false);
    expect(await isMoving(heif('avis'))).toBe(true);
    expect(await isMoving(heif('avif'))).toBe(false);
    expect(await isMoving(heif('heic'))).toBe(false);
  });

  it('one cut off or empty is answered too', async () => {
    expect(await isMoving(new Blob([]))).toBe(false);
    expect(await isMoving(new Blob([PNG]))).toBe(false);
    expect(await isMoving(new Blob([PNG, number(4_000_000_000), 'IHDR']))).toBe(false);
    expect(await isMoving(new Blob(['RIFF']))).toBe(false);
  });
});

describe('a file while its smaller copy is being made', () => {
  it('is offered as such, so it holds its place', () => {
    expect(stillToSend(making)).toMatchObject([{ t: ControlType.FileOffer, id: 'f', making: true }]);
    expect(stillToSend({ ...making, making: undefined })[0]).not.toHaveProperty('making');

    const offer = { t: ControlType.FileOffer, id: 'f1', name: 'a', size: 1, mime: 'image/png' };

    expect(parseKept({ ...offer, making: true })).toEqual({ ...offer, making: true });
    expect(parseKept({ ...offer, making: 40 })).toEqual(offer);
    expect(parseKept(offer)).toEqual(offer);
  });

  it('has nothing yet to open, forward or save', () => {
    expect(hasContent(making)).toBe(false);
    expect(canForward(making)).toBe(false);
    expect(messageActions({ ...making, caption: 'Look' }, ChatReach.Everyone)).toEqual([
      MessageAction.Edit,
      MessageAction.Copy,
      MessageAction.Select,
      MessageAction.DontSend,
    ]);
  });

  it('is saved once, however far it is', () => {
    expect(sameStored({ ...making, making: 3 }, { ...making, making: 80 })).toBe(true);
    expect(sameStored(making, { ...making, making: undefined })).toBe(false);
  });

  it('is over when the app is closed: nothing to send again, and taken back if they show it', () => {
    const over = { status: FileStatus.Failed, error: FileError.Interrupted, url: null };
    const [waiting, offered, broken, note] = ([
      {},
      { status: FileStatus.Transferring, queued: true },
      { tried: true },
      { status: FileStatus.Done },
    ] as Partial<FileMessage>[]).map(extra => fromStored({ ...making, ...extra } as Message));

    [waiting, offered, broken, note].forEach((message) => {
      expect(message).toMatchObject(over);
      expect(message).not.toHaveProperty('making');
      expect(message).not.toHaveProperty('queued');
      expect(messageActions(message, ChatReach.Everyone)).toEqual([MessageAction.Select, MessageAction.Delete]);
    });
    expect(stillToSend(waiting)).toEqual([]);
    expect(stillToSend(note)).toEqual([]);
    expect(stillToSend(offered)).toEqual([{ t: ControlType.FileStop, id: 'f' }]);
    expect(stillToSend(broken)).toEqual([{ t: ControlType.FileStop, id: 'f' }]);
  });

  it('that can\'t be made has nothing either, also while it is still in this session', () => {
    const failed = { ...making, making: undefined, status: FileStatus.Failed, error: FileError.NotSmaller };

    expect(hasContent(failed)).toBe(false);
    expect(messageActions(failed, ChatReach.Everyone)).toEqual([MessageAction.Select, MessageAction.Delete]);
    expect(fromStored(failed)).toMatchObject({ status: FileStatus.Failed, error: FileError.NotSmaller });
  });

  it('of theirs is only one that broke when the app is closed', () => {
    const theirs = fromStored({ ...making, id: 'p.f', from: MessageAuthor.Peer, status: FileStatus.Transferring });

    expect(theirs).toMatchObject({ status: FileStatus.Failed, error: FileError.Interrupted });
    expect((theirs as FileMessage).making).toBeUndefined();
  });
});
