import type { ChatState, Message } from '../../core/chat/types.ts';
import { linked } from './linked.ts';
import { track } from './track.ts';

// Adds a message at the end of its chat: every message goes there, ours as written and theirs as they come, so a
// chat's order is the order its messages were added in, the same on every reload, and no clock can change it. Its
// time is never before the one above it (a time stamped across a check of the world's time, or by a device clock set
// back, can be a little earlier), so a chat's times only go forward and its days never come back (see listMarks).
// The newest loaded stretch always reaches the end (see ChatState.gaps).
export const pushMessage = (state: ChatState, key: string, message: Message) => {
  const list = (state.conversations[key] ??= []);
  const last = list.at(-1);
  const added = linked(list, last && last.at > message.at ? { ...message, at: last.at } : message);

  list.push(added);
  track(state, key, added);
};
