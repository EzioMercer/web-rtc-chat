import { useSyncExternalStore } from 'react';
import { useStore } from 'react-redux';
import { localCallStream } from '../../core/webrtc/localCallStream.ts';
import { remoteStreamOf } from '../../core/webrtc/remoteStreamOf.ts';
import type { RootState } from '../../store/store.ts';

// The call's streams, which live with the connection, not in the store: theirs, and ours (our screen while we share
// it). Read as an outside store, so each one drawn is the current one: a new call with the same contact, or a call
// moved to a new connection, has new streams, and the store's actions (their versions) say when.
export const useCallStreams = (key: string | null, screen: boolean) => {
  const store = useStore<RootState>();
  const remote = useSyncExternalStore(store.subscribe, () => remoteStreamOf(key));
  const local = useSyncExternalStore(store.subscribe, () => localCallStream(screen));

  return { remote, local };
};
