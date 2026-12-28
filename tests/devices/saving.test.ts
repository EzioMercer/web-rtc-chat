import { describe, expect, it } from 'vitest';
import { MessageKind } from '../../src/core/chat/types.ts';
import { createPair, MINUTE, type Pair, type Side } from './harness/createPair.ts';

// What was written, and what the app says itself in the chat.
const texts = (side: Side) => side.messages(side.chat)
  .flatMap(message => (message.kind === MessageKind.Text ? [message.notice?.key ?? message.text] : []));

const count = (side: Side, chat: string) => side.wait(side.app.data.messageCount(chat));

const write = async ({ anna, clock }: Pair, ...words: string[]) => {
  words.forEach(text => anna.do(app => app.sendMessage(anna.chat, text)));
  await clock.pass(MINUTE);
};

// These devices keep SQLite's file in IndexedDB, as private windows do (see StorePlace.IndexedDb).
describe('the saved data', () => {
  it('on a full device: what can\'t be saved isn\'t half there, and is saved once there is room', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await write(pair, 'one');

    const before = await count(anna, anna.chat);

    anna.fill(true);
    await write(pair, 'two', 'three');
    expect(await count(anna, anna.chat)).toBe(before);

    anna.fill(false);
    await write(pair, 'four');
    await anna.reload();
    expect(texts(anna)).toEqual(['one', 'two', 'three', 'notice.storageFull', 'four']);
  });

  it('is only what was written when the app was killed', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await write(pair, 'one');
    // Killed at once: not even begun.
    anna.do(app => app.sendMessage(anna.chat, 'two'));
    await anna.reload();
    expect(texts(anna)).toEqual(['one']);
  });

  it('that isn\'t there any more stops the unlock, and nothing is written over it', async () => {
    const { anna } = await createPair();

    anna.close();
    anna.lose('web-rtc-chat-data');
    await anna.open();
    expect(anna.state.app.error).toEqual({ key: 'errors.dataNotOpened' });
  });
});
