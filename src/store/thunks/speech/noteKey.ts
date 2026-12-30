import { memoryFileKey } from '../../../core/history/memoryFileKey.ts';
import type { NoteRef } from '../../speech/types.ts';

// A message's key in the speech slice's lists.
export const noteKey = ({ chat, id }: NoteRef): string => memoryFileKey(chat, id);
