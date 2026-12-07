import { AppError } from '../i18n/AppError.ts';
import { SAVE_DELAY_MS } from './config.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { fileIndex } from './fileIndex.ts';
import { positions } from './positions.ts';
import type { ChatSnapshot } from './types.ts';
import { writeMessages } from './writeMessages.ts';

type Read = () => ChatSnapshot;

const EMPTY: ChatSnapshot = { messages: [], waiting: [], unread: undefined };

// What each chat looked like when it was last saved (the store's own arrays: unchanged messages are the same
// objects, see planMessageWrites).
const saved = new Map<string, ChatSnapshot>();
const timers = new Map<string, { timer: number; read: Read }>();
let queue: Promise<unknown> = Promise.resolve();

let onError: (chat: string, err: unknown) => void = () => undefined;

// Writes run one after another, in the order they were asked for.
const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
  const next = queue.then(job);

  queue = next.catch(() => undefined);

  return next;
};

const save = (chat: string, read: Read) => enqueue(async () => {
  const now = read();
  const before = saved.get(chat) ?? EMPTY;

  if (!isSaving()
    || (now.messages === before.messages && now.waiting === before.waiting && now.unread === before.unread)) {
    return;
  }

  // The saved chats couldn't be read: writing this one could replace them.
  if (!historyState.loaded) {
    onError(chat, new AppError('notice.notLoaded'));

    return;
  }

  try {
    await writeMessages(chat, before, now);
    saved.set(chat, now);
  } catch (err) {
    onError(chat, err);
  }
});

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
  // These chats are now saved as they are (just loaded, or written by a backup restore).
  loaded: (chats: Record<string, ChatSnapshot>) => {
    Object.entries(chats).forEach(([chat, snapshot]) => saved.set(chat, snapshot));
  },
  // Stops saving `chat` (it is being deleted).
  forget: (chat: string) => {
    const pending = timers.get(chat);

    if (pending) {
      window.clearTimeout(pending.timer);
      timers.delete(chat);
    }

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
    fileIndex.byMessage.clear();
    fileIndex.blobs.clear();
  },
};
