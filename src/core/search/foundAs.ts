import { type Message, MessageKind } from '../chat/types.ts';
import type { StoredMessage } from '../history/types.ts';
import { timeOf } from '../speech/timeOf.ts';
import type { Speech } from '../speech/types.ts';
import { litIn } from './litIn.ts';
import { searchedIn } from './searchedIn.ts';
import type { SearchScope } from './SearchScope.ts';
import { snippetOf } from './snippetOf.ts';
import type { Found } from './types.ts';

// How a search for `typed` shows a message of `chat` it found, of this group.
export const foundAs = (
  chat: string,
  message: Message | StoredMessage,
  speech: Speech | null | undefined,
  { typed, scope, group }: { typed: string; scope: SearchScope; group: number },
): Found => {
  const { text, words, said } = searchedIn(message, speech, scope);
  const { spans } = litIn(text, typed, words);
  const first = spans[0];
  const time = speech && first && first.at >= said
    ? timeOf(speech, { at: first.at - said, length: first.length })
    : null;

  return {
    group,
    chat,
    id: message.id,
    from: message.from,
    at: message.at,
    ...snippetOf(text, spans),
    ...(message.kind === MessageKind.File && { mime: message.mime, note: message.note?.type }),
    ...(time && { time: time.from }),
  };
};
