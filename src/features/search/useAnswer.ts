import { useEffect, useEffectEvent, useState } from 'react';
import { useStore } from 'react-redux';
import type { AppThunk, RootState } from '../../store/store.ts';
import { useAppDispatch } from '../../store/useAppDispatch.ts';
import { SEARCH_AGAIN_MS, SEARCH_DELAY_MS, SEARCH_SLOW_MS } from './config.ts';

// `found`: null when it couldn't be looked for.
type Answer<T> = { typed: string; found: T[] | null };

// What a search for `typed` finds: asked a moment after the last letter, and again when something changes in the chats,
// so what it shows stays true. The last answer stays until the next one is here, or until that takes long; null: none
// is here yet. `limit`: how much is asked for. A search still running stops as soon as something else is asked for.
export const useAnswer = <T>(
  typed: string,
  limit: number,
  ask: (typed: string, limit: number, signal: AbortSignal) => AppThunk<Promise<T[]>>,
): Answer<T> | null => {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const [answer, setAnswer] = useState<Answer<T> | null>(null);

  const look = useEffectEvent((signal: AbortSignal) => dispatch(ask(typed, limit, signal)).catch((err: unknown) => {
    console.warn('The search failed', err);

    return null;
  }));

  useEffect(() => {
    const stopping = new AbortController();
    let busy = false;
    let changed = false;
    let timer = 0;

    const run = async () => {
      timer = 0;
      busy = true;
      changed = false;

      const found = await look(stopping.signal);

      busy = false;

      if (stopping.signal.aborted) {
        return;
      }

      window.clearTimeout(slow);
      setAnswer({ typed, found });

      if (changed) {
        timer = window.setTimeout(run, SEARCH_AGAIN_MS);
      }
    };

    timer = window.setTimeout(run, SEARCH_DELAY_MS);

    const slow = window.setTimeout(
      () => setAnswer(last => (last?.typed === typed ? last : null)),
      SEARCH_DELAY_MS + SEARCH_SLOW_MS,
    );

    let { chat } = store.getState();
    const stop = store.subscribe(() => {
      const now = store.getState().chat;

      if (now === chat) {
        return;
      }

      chat = now;
      changed = true;

      if (!busy && !timer) {
        timer = window.setTimeout(run, SEARCH_AGAIN_MS);
      }
    });

    return () => {
      stopping.abort();
      window.clearTimeout(timer);
      window.clearTimeout(slow);
      stop();
    };
  }, [typed, limit, store]);

  return answer;
};
