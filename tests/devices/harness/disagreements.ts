import { FileError, FileStatus, type Message, MessageAuthor, MessageKind } from '../../../src/core/chat/types.ts';
import { waitingOf } from '../../../src/core/chat/waitingOf.ts';
import { toTheirId } from '../../../src/core/chat/toTheirId.ts';
import type { Pair, Side } from './createPair.ts';
import { chatOf } from '../../../src/core/chat/chatOf.ts';

type Shown = Exclude<Message, { kind: MessageKind.Deleted }>;

// A message's name that is the same on both devices: who wrote it, and the id they gave it.
export const nameOf = (side: Side, pair: Pair, { id, from }: Pick<Message, 'id' | 'from'>): string => (
  `${(from === MessageAuthor.Me ? side : pair.other(side)).name}:${from === MessageAuthor.Me ? id : toTheirId(id)}`
);

const shown = (side: Side): Shown[] => side.messages(side.chat)
  .filter((message): message is Shown => message.kind !== MessageKind.Deleted && message.from !== MessageAuthor.System);

// The part of a message both sides must have the same.
const content = (message: Shown) => {
  switch (message.kind) {
    case MessageKind.Text:
      return { text: message.text, edited: message.edited ?? 0 };
    case MessageKind.File: {
      const { name, size, mime, caption, note, status } = message;

      return { name, size, mime, caption, note, status, edited: message.edited ?? 0 };
    }
    case MessageKind.Location:
      return { lat: message.lat, lng: message.lng, live: message.liveUntil !== undefined };
  }
};

const isSeen = ({ state, chat, messages }: Side, id: string) => {
  const from = chatOf(state.chat, chat).unread.from;
  const list = messages(chat);
  const first = from === undefined ? -1 : list.findIndex(message => message.id === from);

  return first < 0 || list.findIndex(message => message.id === id) < first;
};

// What must hold on one device whatever happened.
const oddities = (side: Side, pair: Pair): string[] => {
  const { chat, state, name } = side;
  const list = side.messages(chat);
  const ids = new Set(list.map(({ id }) => id));
  const odd: string[] = [];

  if (ids.size !== list.length) {
    odd.push(`${name}: a message is there twice`);
  }

  list.forEach((message, i) => {
    if (i > 0 && message.at < list[i - 1].at) {
      odd.push(`${name}: ${nameOf(side, pair, message)} is older than the one above it`);
    }

    if (message.kind === MessageKind.Deleted) {
      return;
    }

    const answered = list.find(({ id }) => id === message.replyTo);
    const linked = answered && 'replies' in answered && answered.replies?.includes(message.id);

    if (message.replyTo !== undefined && !linked) {
      odd.push(`${name}: ${nameOf(side, pair, message)} answers one that doesn't know of it`);
    }

    message.replies?.forEach((id) => {
      const answer = list.find(other => other.id === id);

      if (!answer || !('replyTo' in answer) || answer.replyTo !== message.id) {
        odd.push(`${name}: ${nameOf(side, pair, message)} knows an answer that isn't one`);
      }
    });
  });

  const waiting = [...chatOf(state.chat, chat).waiting].sort();
  const needing = waitingOf(list, pair.world.time()).sort();

  if (waiting.join() !== needing.join()) {
    odd.push(`${name}: on the waiting list are ${waiting.join()}, but ${needing.join()} need something`);
  }

  const pinned = [...chatOf(state.chat, chat).pins.mine ?? [], ...chatOf(state.chat, chat).pins.shared ?? []];

  if (pinned.some(id => !ids.has(id))) {
    odd.push(`${name}: a message that isn't there is pinned`);
  }

  return odd;
};

// Everything in which the two devices' chats differ but shouldn't, once nothing waits any more, in words. `gone`: the
// messages (see nameOf) each side deleted, for itself or for both.
export const disagreements = (pair: Pair, gone: Record<string, Set<string>>): string[] => {
  const { anna, boris } = pair;
  const lists = new Map([anna, boris].map(side => (
    [side, new Map(shown(side).map(message => [nameOf(side, pair, message), message]))])));
  const odd = [...oddities(anna, pair), ...oddities(boris, pair)];

  for (const side of [anna, boris]) {
    const other = pair.other(side);
    const theirs = lists.get(other);

    lists.get(side)?.forEach((message, name) => {
      const copy = theirs?.get(name);

      if (gone[side.name].has(name)) {
        odd.push(`${side.name} deleted ${name}, but it is there`);
      }

      // The app was closed while its smaller copy was being made, or it couldn't be: it stays with who chose it, and
      // only there.
      if (message.kind === MessageKind.File && message.from === MessageAuthor.Me
        && (message.error === FileError.Interrupted || message.error === FileError.NotSmaller)) {
        if (copy) {
          odd.push(`${name} never came, but ${other.name} shows it`);
        }

        return;
      }

      if (message.kind === MessageKind.File && message.status !== FileStatus.Done) {
        odd.push(`${side.name}: file ${name} is ${FileStatus[message.status]}`);
      }

      if (!copy) {
        if (!gone[other.name].has(name)) {
          odd.push(`${name} is with ${side.name} only`);
        }

        return;
      }

      const [here, there] = [content(message), content(copy)].map(part => JSON.stringify(part));

      if (side === anna && here !== there) {
        odd.push(`${name} is ${here} with anna, ${there} with boris`);
      }

      if ((message.reactions?.mine ?? '') !== (copy.reactions?.theirs ?? '')) {
        odd.push(`${side.name}'s reaction to ${name} is ${message.reactions?.mine}, ${copy.reactions?.theirs} there`);
      }

      if (message.replyTo !== copy.replyTo) {
        const [answered, answeredThere] = [[side, message], [other, copy]].map(([who, m]) => (
          (m as Shown).replyTo && nameOf(who as Side, pair, {
            id: (m as Shown).replyTo ?? '',
            from: (m as Shown).replyTo?.startsWith('p.') ? MessageAuthor.Peer : MessageAuthor.Me,
          })));

        // One side deleted the message it answers: a normal message there.
        if (answered !== answeredThere && (answered ? theirs?.has(answered) : true)
          && (answeredThere ? lists.get(side)?.has(answeredThere) : true)) {
          odd.push(`${name} answers ${answered} with ${side.name}, ${answeredThere} with ${other.name}`);
        }
      }

      if (message.from === MessageAuthor.Me && Boolean(message.seen) !== isSeen(other, copy.id)) {
        odd.push(`${name} is ${message.seen ? 'read' : 'not read'} says ${side.name}, but not so ${other.name}`);
      }
    });
  }

  return odd;
};
