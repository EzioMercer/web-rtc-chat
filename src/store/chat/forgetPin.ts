import type { ChatState } from '../../core/chat/types.ts';
import { changePins } from './changePins.ts';

// Message `id` of chat `key` is no longer pinned anywhere on this device, and its change waiting to be sent goes too:
// it was deleted.
export const forgetPin = (state: ChatState, key: string, id: string) => {
  changePins(state, key, (pins) => {
    pins.mine = pins.mine?.filter(pinned => pinned !== id);
    pins.shared = pins.shared?.filter(pinned => pinned !== id);
    pins.sending = pins.sending?.filter(change => change.id !== id);
  });
};
