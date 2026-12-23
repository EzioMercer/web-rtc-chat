import { describe, expect, it } from 'vitest';
import { MAX_TEXT_CHARS } from '../../src/core/chat/config.ts';
import { isMessageText } from '../../src/core/chat/isMessageText.ts';
import { textOf } from '../../src/core/chat/textOf.ts';
import { type FileMessage, FileStatus, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { ChatReach } from '../../src/store/contacts/ChatReach.ts';
import { messageActions } from '../../src/features/chat/MessageList/messageActions.ts';
import { MessageAction } from '../../src/features/chat/MessageMenu/MessageAction.ts';
import { quotePreview } from '../../src/features/chat/ReplyQuote/quotePreview.ts';
import type { Translate } from '../../src/core/i18n/types.ts';

const file = (extra: Partial<FileMessage> = {}): FileMessage => ({
  kind: MessageKind.File,
  id: 'f',
  from: MessageAuthor.Peer,
  name: 'photo.jpg',
  size: 10,
  mime: 'image/jpeg',
  url: null,
  transferred: 10,
  status: FileStatus.Done,
  at: 1,
  ...extra,
});

// The key itself: enough to see which text was asked for.
const t = ((key: string) => key) as Translate;

describe('isMessageText', () => {
  it('takes words up to the limit, never only spaces', () => {
    expect(isMessageText('Hi')).toBe(true);
    expect(isMessageText(' a ')).toBe(true);
    expect(isMessageText('a'.repeat(MAX_TEXT_CHARS))).toBe(true);
    expect(isMessageText('a'.repeat(MAX_TEXT_CHARS + 1))).toBe(false);
    expect(isMessageText(' \n ')).toBe(false);
    expect(isMessageText('')).toBe(false);
    expect(isMessageText(undefined)).toBe(false);
    expect(isMessageText(3)).toBe(false);
  });
});

describe('a file\'s caption', () => {
  it('is its text, to copy and to quote', () => {
    expect(textOf(file({ caption: 'Look' }))).toBe('Look');
    expect(textOf(file())).toBeUndefined();
    expect(quotePreview(t, file({ caption: 'Look' }))).toBe('Look');
    expect(quotePreview(t, file())).toBe('quote.photo');
  });

  it('can be copied whatever the file\'s state', () => {
    expect(messageActions(file({ caption: 'Look' }), ChatReach.Everyone)).toContain(MessageAction.Copy);
    expect(messageActions(file(), ChatReach.Everyone)).not.toContain(MessageAction.Copy);

    const waiting = file({ from: MessageAuthor.Me, status: FileStatus.Waiting, caption: 'Look' });

    expect(messageActions(waiting, ChatReach.Everyone)).toEqual([
      MessageAction.Open,
      MessageAction.Download,
      MessageAction.Edit,
      MessageAction.Forward,
      MessageAction.Copy,
      MessageAction.Select,
      MessageAction.DontSend,
    ]);
    expect(messageActions({ ...waiting, status: FileStatus.Failed }, ChatReach.Everyone)).toContain(MessageAction.Copy);
  });
});
