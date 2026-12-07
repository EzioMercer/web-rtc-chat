import type { ChatState } from '../../core/chat/types.ts';

// Takes the message at `index` out of chat `key`'s loaded messages. If unloaded messages were right before it (see
// ChatState.gaps), they are now right before the next one.
export const removeMessage = (state: ChatState, key: string, index: number) => {
  const list = state.conversations[key];
  const [removed] = list?.splice(index, 1) ?? [];
  const gaps = state.gaps[key];

  if (!removed || !gaps?.includes(removed.id)) {
    return;
  }

  const next = list?.[index];
  const kept = gaps.filter(id => id !== removed.id);

  if (next && !kept.includes(next.id)) {
    kept.push(next.id);
  }

  if (kept.length) {
    state.gaps[key] = kept;
  } else {
    delete state.gaps[key];
  }
};
