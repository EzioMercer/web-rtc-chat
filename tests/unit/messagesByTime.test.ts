import { describe, expect, it } from 'vitest';
import { messagesByTime } from '../../src/core/backup/messagesByTime.ts';
import { MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import type { StoredMessage } from '../../src/core/history/types.ts';
import { ChangeType } from '../../src/core/storage/engineTypes.ts';

const text = (id: string, at: number): StoredMessage => (
  { kind: MessageKind.Text, id, from: MessageAuthor.Me, at, text: id });

describe('messagesByTime', () => {
  it('saves the messages of all chats by their times, each at its place in its own chat', () => {
    const changes = messagesByTime(new Map([
      ['anna', [text('a1', 1), text('a2', 2), text('a3', 5), text('a4', 5)]],
      ['boris', [text('b1', 2), text('b2', 5), text('b3', 9)]],
      ['carl', []],
    ]));

    expect(changes.map(change => change.type === ChangeType.PutMessages
      && [change.chat, ...change.rows.map(({ id, pos }) => `${id} at ${pos}`)])).toEqual([
      ['anna', 'a1 at 0', 'a2 at 1'],
      ['boris', 'b1 at 0'],
      ['anna', 'a3 at 2', 'a4 at 3'],
      ['boris', 'b2 at 1', 'b3 at 2'],
    ]);
  });
});
