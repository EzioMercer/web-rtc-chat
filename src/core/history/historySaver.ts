import type { Message } from '../chat/types.ts';
import { AppError } from '../i18n/AppError.ts';
import { SAVE_DELAY_MS } from './config.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { fileIndex } from './fileIndex.ts';
import { positions } from './positions.ts';
import type { ChatSnapshot } from './types.ts';
import { writeMessages } from './writeMessages.ts';

type Read = () => ChatSnapshot;

const EMPTY: ChatSnapshot = {
  messages: [],
  waiting: [],
  unread: undefined,
  pins: undefined,
  telling: undefined,
  gaps: [],
};

// What each chat looked like when it was last saved (the store's own arrays: unchanged messages are the same
// objects, see planMessageWrites), and each loaded message as it was last written or read: a page read later joins
// it (see adopt), so it isn't written again.
type Saved = { snapshot: ChatSnapshot; known: Map<string, Message> };

const saved = new Map<string, Saved>();

const savedAs = (snapshot: ChatSnapshot): Saved => ({
  snapshot,
  known: new Map(snapshot.messages.map(message => [message.id, message])),
});

const timers = new Map<string, { timer: number; read: Read }>();
let queue: Promise<unknown> = Promise.resolve();

let onError: (chat: string, err: unknown) => void = () => undefined;

// Writes run one after another, in the order they were asked for.
const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
  const next = queue.then(job);

  queue = next.catch(() => undefined);

  return next;
};

// Whether the chat is saved as it is now (also when nothing is ever saved).
const save = (chat: string, read: Read) => enqueue(async () => {
  const now = read();
  const entry = saved.get(chat) ?? savedAs(EMPTY);
  const before = entry.snapshot;

  if (!isSaving()
    || (now.messages === before.messages && now.waiting === before.waiting && now.unread === before.unread
      && now.pins === before.pins && now.telling === before.telling)) {
    return true;
  }

  // The saved chats couldn't be read: writing this one could replace them.
  if (!historyState.loaded) {
    onError(chat, new AppError('notice.notLoaded'));

    return false;
  }

  try {
    await writeMessages(chat, before, entry.known, now);
    saved.set(chat, savedAs(now));

    return true;
  } catch (err) {
    onError(chat, err);

    return false;
  }
});

// Takes a save of `chat` still waiting for its time out of the timers.
const unschedule = (chat: string) => {
  const pending = timers.get(chat);

  if (pending) {
    window.clearTimeout(pending.timer);
    timers.delete(chat);
  }
};

// Saves chats a moment after they change (see SAVE_DELAY_MS). Everything goes through one queue, so writes never
// overtake each other.
export const historySaver = {
  // Called when a save fails, e.g. because the device is full.
  setErrorHandler: (handler: typeof onError) => {
    onError = handler;
  },
  // `read` gives the chat as it is when the save runs (see chatSnapshot).
  schedule: (chat: string, read: Read) => {
    const pending = timers.get(chat);

    if (pending) {
      pending.read = read;

      return;
    }

    const timer = window.setTimeout(() => {
      const entry = timers.get(chat);

      timers.delete(chat);

      if (entry) {
        void save(chat, entry.read);
      }
    }, SAVE_DELAY_MS);

    timers.set(chat, { timer, read });
  },
  // Saves `chat` now: what must not be lost, if the app is closed the next moment. Whether it is saved.
  saveNow: (chat: string, read: Read): Promise<boolean> => {
    unschedule(chat);

    return save(chat, read);
  },
  // Saves everything that is waiting now, and resolves when all writes are done.
  flush: (): Promise<void> => {
    timers.forEach(({ timer, read }, chat) => {
      window.clearTimeout(timer);
      void save(chat, read);
    });
    timers.clear();

    return enqueue(() => Promise.resolve());
  },
  // Runs `job` in the queue, after the writes asked for before it.
  run: enqueue,
  // Runs `job` in the queue once everything waiting is saved: a read that must find all of a chat in the saved data.
  read: <T>(job: () => Promise<T>): Promise<T> => {
    void historySaver.flush();

    return enqueue(job);
  },
  // These chats are now saved as they are (just loaded, or written by a backup restore).
  loaded: (chats: Record<string, ChatSnapshot>) => {
    Object.entries(chats).forEach(([chat, snapshot]) => saved.set(chat, savedAs(snapshot)));
  },
  // These messages of `chat` were just read from the saved data, as saved (see positions for their places): they are
  // written only once they change.
  adopt: (chat: string, messages: Message[]) => {
    const entry = saved.get(chat) ?? savedAs(EMPTY);

    messages.forEach(message => entry.known.set(message.id, message));
    saved.set(chat, entry);
  },
  // `chat` is about to be deleted: a save waiting for its time isn't needed.
  cancel: unschedule,
  // Nothing of `chat` is saved any more. Called in the queue, with its deletion: a save asked for before it, still
  // running until then, would say that what it wrote is there.
  forget: (chat: string) => {
    saved.delete(chat);
    positions.delete(chat);
  },
  // Forgets everything (a different identity, or everything is saved again from scratch).
  reset: () => {
    timers.forEach(({ timer }) => window.clearTimeout(timer));
    timers.clear();
    saved.clear();
    positions.clear();
    // What is saved of files is known again from storage (see loadHistory), or starts empty.
    fileIndex.clear();
  },
};
