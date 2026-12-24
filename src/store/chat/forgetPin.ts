import type { Chat } from '../../core/chat/types.ts';
import { changePins } from './changePins.ts';

// Message `id` of a chat is no longer pinned anywhere on this device, and its change waiting to be sent goes too:
// it was deleted.
export const forgetPin = (chat: Chat, id: string) => {
  changePins(chat, (pins) => {
    pins.mine = pins.mine?.filter(pinned => pinned !== id);
    pins.shared = pins.shared?.filter(pinned => pinned !== id);
    pins.sending = pins.sending?.filter(change => change.id !== id);
  });
};
