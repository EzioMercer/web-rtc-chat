import type { ChatState, Pins } from '../../core/chat/types.ts';

// Changes chat `key`'s pins (see Pins) through `change`, then leaves out what is empty, so a chat without pins has no
// entry. Nothing is written when there were none and none were added.
export const changePins = (state: ChatState, key: string, change: (pins: Pins) => void) => {
  const pins: Pins = state.pins[key] ?? {};

  change(pins);

  const kept: Pins = {
    ...(pins.mine?.length ? { mine: pins.mine } : {}),
    ...(pins.shared?.length ? { shared: pins.shared } : {}),
    ...(pins.sending?.length ? { sending: pins.sending } : {}),
  };

  if (Object.keys(kept).length) {
    state.pins[key] = kept;
  } else if (state.pins[key]) {
    delete state.pins[key];
  }
};
