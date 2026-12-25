import { useEffect, useEffectEvent } from 'react';
import { store } from '../../store/store.ts';
import { arrivedSince, type Arrived } from './arrivedSince.ts';
import { GATHER_MS } from './config.ts';

// Calls back with what came in the chats while the app is open (see arrivedSince), what comes together at once. The
// one place that knows what is new: whatever tells it (screen readers, a sound, a notification) gets it from here.
export const useArrivals = (onArrived: (arrived: Arrived) => void) => {
  const tell = useEffectEvent((arrived: Arrived) => {
    if (arrived.size) {
      onArrived(arrived);
    }
  });

  useEffect(() => {
    let chats = store.getState().chat;
    let timer = 0;

    const stop = store.subscribe(() => {
      const { chat, backup } = store.getState();

      // A restore puts whole chats back: nothing new came.
      if (backup.cover) {
        window.clearTimeout(timer);
        timer = 0;
        chats = chat;
      } else if (chat !== chats && !timer) {
        const before = chats;

        timer = window.setTimeout(() => {
          timer = 0;
          chats = store.getState().chat;
          tell(arrivedSince(before, chats));
        }, GATHER_MS);
      }
    });

    return () => {
      stop();
      window.clearTimeout(timer);
    };
  }, []);
};
