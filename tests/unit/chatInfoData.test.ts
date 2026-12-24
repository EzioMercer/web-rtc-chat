import { describe, expect, it } from 'vitest';
import { newChat } from '../../src/core/chat/newChat.ts';
import { chatInfoData } from '../../src/core/history/chatInfoData.ts';

describe('a chat\'s own record as saved', () => {
  it('has exactly this form: the chats saved on people\'s devices are in it', () => {
    const chat = {
      ...newChat(),
      gaps: ['not saved'],
      waiting: ['a', 'p.b'],
      unread: { from: 'p.b', dot: true },
      pins: { mine: ['a'], shared: ['p.b'], sending: [{ id: 'a', on: true }] },
      telling: ['p.c'],
    };

    expect(chatInfoData(chat)).toBe('{"waiting":["a","p.b"],"unread":{"from":"p.b","dot":true},'
      + '"pins":{"mine":["a"],"shared":["p.b"],"sending":[{"id":"a","on":true}]},"telling":["p.c"]}');
  });

  it('leaves out what is empty, and is nothing when everything is', () => {
    expect(chatInfoData({ ...newChat(), telling: ['p.c'] })).toBe('{"telling":["p.c"]}');
    expect(chatInfoData(newChat())).toBeNull();
  });
});
