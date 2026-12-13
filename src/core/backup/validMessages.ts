import type { StoredMessage } from '../history/types.ts';
import {
  type ForwardMark,
  FileStatus,
  type LocationMessage,
  MessageAuthor,
  MessageKind,
  type ReplyLinks,
} from '../chat/types.ts';
import { parsePart } from '../chat/parsePart.ts';
import { validPoint } from '../location/validPoint.ts';
import { isUnsure } from '../time/isUnsure.ts';

const AUTHORS = new Set<string>(Object.values(MessageAuthor));

// A reply's link and the list of its replies are ids, and a part answered goes only with a link (see ReplyLinks).
const validLinks = (m: Partial<ReplyLinks>) => (m.replyTo === undefined || typeof m.replyTo === 'string')
  && (m.replies === undefined || (Array.isArray(m.replies) && m.replies.every(id => typeof id === 'string')))
  && (m.part === undefined || (m.replyTo !== undefined && parsePart(m.part) !== undefined));

// Keeps the messages from a backup that look like messages (with an id safe to use in storage keys); the rest is
// dropped. Kinds this version doesn't know are kept as they are (see MessageList).
export const validMessages = (messages: unknown): StoredMessage[] => (Array.isArray(messages) ? messages : [])
  .filter((m: Partial<StoredMessage> | null) => Boolean(m)
    && typeof m?.id === 'string' && /^[\w.-]{1,70}$/.test(m.id)
    && typeof m.kind === 'number' && AUTHORS.has(String(m.from))
    && validLinks(m as Partial<ReplyLinks>)
    && ((m as ForwardMark).forwarded === undefined || (m as ForwardMark).forwarded === true)
    && ((m as { unsure?: unknown }).unsure === undefined || isUnsure((m as { unsure?: unknown }).unsure))
    && (m.kind !== MessageKind.Text || typeof m.text === 'string')
    && (m.kind !== MessageKind.Location || validPoint(m as Partial<LocationMessage>))
    && (m.kind !== MessageKind.File || (typeof m.name === 'string' && typeof m.mime === 'string'
      && Number.isSafeInteger(m.size) && (m.size ?? -1) >= 0 && FileStatus[m.status as FileStatus] !== undefined
      && (m.caption === undefined || typeof m.caption === 'string'))));
