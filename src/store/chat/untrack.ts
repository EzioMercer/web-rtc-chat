import type { ChatState } from '../../core/chat/types.ts';

// Takes message `id` off its chat's waiting list.
export const untrack = (state: ChatState, key: string, id: string) => {
  const list = state.waiting[key];
  const index = list?.indexOf(id) ?? -1;

  if (list && index >= 0) {
    list.splice(index, 1);

    if (!list.length) {
      delete state.waiting[key];
    }
  }
};
