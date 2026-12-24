import type { Chat, Pins } from '../../core/chat/types.ts';

// Changes a chat's pins (see Pins) through `change`, then leaves out what is empty. Nothing is written when there were
// none and none were added.
export const changePins = (chat: Chat, change: (pins: Pins) => void) => {
  const pins: Pins = { ...chat.pins };

  change(pins);

  const kept: Pins = {
    ...(pins.mine?.length ? { mine: pins.mine } : {}),
    ...(pins.shared?.length ? { shared: pins.shared } : {}),
    ...(pins.sending?.length ? { sending: pins.sending } : {}),
  };

  if (Object.keys(kept).length || Object.keys(chat.pins).length) {
    chat.pins = kept;
  }
};
