import { nextUpload } from './nextUpload.ts';
import type { Session } from './types.ts';

type Upload = { size: number; start: () => void };
type Turns = { waiting: Upload[]; sending: Upload[] };

const bySession = new WeakMap<Session, Turns>();

const startNext = (turns: Turns) => {
  const next = nextUpload(turns.waiting.map(({ size }) => size), turns.sending.map(({ size }) => size));

  if (next >= 0) {
    const [upload] = turns.waiting.splice(next, 1);

    turns.sending.push(upload);
    upload.start();
    startNext(turns);
  }
};

// Files to one contact are read, zipped and sent one or two at a time (see nextUpload), in the order they were chosen:
// memory stays small, and a broken connection loses only what was on its way. Waits until it is the turn of a file of
// `size` bytes; what it resolves to must be called once that file is done with, sent or not.
export const uploadTurn = (session: Session, size: number): Promise<() => void> => new Promise((resolve) => {
  const turns = bySession.get(session) ?? { waiting: [], sending: [] };

  const upload: Upload = {
    size,
    start: () => resolve(() => {
      turns.sending = turns.sending.filter(other => other !== upload);
      startNext(turns);
    }),
  };

  bySession.set(session, turns);
  turns.waiting.push(upload);
  startNext(turns);
});
