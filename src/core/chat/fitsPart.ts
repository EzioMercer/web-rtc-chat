import type { ReplyPart } from './types.ts';

// Whether `part` is a part of `text` (the answered message's text or caption): its words exactly at its place, and not
// all of it (that is a reply to the whole message). One without a place (see ReplyPart) has none to check.
export const fitsPart = (text: string | undefined, part: ReplyPart): boolean => text !== undefined
  && part.at !== undefined && part.text.length < text.length && text.startsWith(part.text, part.at);
