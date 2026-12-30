import type { TimeRange } from '../speech/types.ts';
import type { ReplyPart } from './types.ts';

// Whether the part of a message a reply answers is a stretch of its sound, not some of its words (see ReplyPart).
export const isTimePart = (part: ReplyPart): part is TimeRange => 'from' in part;
