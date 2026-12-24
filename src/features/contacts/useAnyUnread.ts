import { useAppSelector } from '../../store/useAppSelector.ts';
import { isUnread } from '../../store/chat/isUnread.ts';

// Whether any chat has a count or a dot. Stops at the first one found.
export const useAnyUnread = () => useAppSelector(state => Object.values(state.chat).some(isUnread));
