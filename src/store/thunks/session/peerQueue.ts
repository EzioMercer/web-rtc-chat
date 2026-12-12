// Per conversation: the end of the chain of the other side's messages being handled (see handleControlMessage).
const tails = new Map<string, Promise<void>>();

// The other side's messages that add to a chat or change what is in it (texts, locations, files offered or
// withdrawn) are handled one at a time, in the order they came: each joins the chat at the end, and some first wait
// (for saved messages to be read), so the next one waits for it. A message that fails doesn't stop the next.
export const peerQueue = {
  add: (key: string, task: () => unknown): Promise<void> => {
    const tail = (tails.get(key) ?? Promise.resolve())
      .then(async () => {
        await task();
      })
      .catch((err: unknown) => console.error('Their message not handled', err));

    tails.set(key, tail);
    void tail.then(() => {
      if (tails.get(key) === tail) {
        tails.delete(key);
      }
    });

    return tail;
  },
  // Resolves once everything that came on `key`'s control channel so far is handled.
  drained: (key: string): Promise<void> => tails.get(key) ?? Promise.resolve(),
};
