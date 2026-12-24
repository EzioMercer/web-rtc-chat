import type { StoredMessage } from '../history/types.ts';
import {
  type EditChange,
  type Edits,
  type EditStep,
  type ForwardMark,
  FileStatus,
  type Reacted,
  type LocationMessage,
  MessageAuthor,
  MessageKind,
  type ReplyLinks,
  type SeenMark,
} from '../chat/types.ts';
import { parseFrame } from '../chat/parseFrame.ts';
import { isEmoji } from '../emoji/isEmoji.ts';
import { parsePart } from '../chat/parsePart.ts';
import { validPoint } from '../location/validPoint.ts';
import { isUnsure } from '../time/isUnsure.ts';

const AUTHORS = new Set<string>(Object.values(MessageAuthor));

const isCount = (value: unknown) => value === undefined || (Number.isSafeInteger(value) && (value as number) >= 0);

// A reply's link and the list of its replies are ids, and a part answered and the edit number answered go only with a
// link (see ReplyLinks).
const validLinks = (m: Partial<ReplyLinks>) => (m.replyTo === undefined || typeof m.replyTo === 'string')
  && (m.replies === undefined || (Array.isArray(m.replies) && m.replies.every(id => typeof id === 'string')))
  && (m.part === undefined || (m.replyTo !== undefined && parsePart(m.part) !== undefined))
  && isCount(m.version) && (m.version === undefined || m.replyTo !== undefined);

const validChange = (change: Partial<EditChange> | null) => Boolean(change) && Number.isSafeInteger(change?.at)
  && typeof change?.cut === 'string' && typeof change.add === 'string';

// How many times it was edited, when, and the edits not confirmed yet, each with its number and changes (see Edits).
const validStep = (step: Partial<EditStep> | null) => Boolean(step) && Number.isSafeInteger(step?.v)
  && Array.isArray(step?.changes) && step.changes.every(validChange);

const validEdits = (m: Partial<Edits>) => isCount(m.edited)
  && (m.editedAt === undefined || Number.isFinite(m.editedAt))
  && (m.edits === undefined || (Array.isArray(m.edits) && m.edits.every(validStep)));

// Each side's reaction, one emoji each, and whether ours is still to be confirmed (see Reactions).
const validReactions = ({ reactions }: Partial<Reacted>) => reactions === undefined
  || (typeof reactions === 'object' && reactions !== null
    && (reactions.mine === undefined || isEmoji(reactions.mine))
    && (reactions.theirs === undefined || isEmoji(reactions.theirs))
    && (reactions.telling === undefined || reactions.telling === true));

// Keeps the messages from a backup that look like messages (with an id safe to use in storage keys); the rest is
// dropped. Kinds this version doesn't know are kept as they are (see MessageList).
export const validMessages = (messages: unknown): StoredMessage[] => (Array.isArray(messages) ? messages : [])
  .filter((m: Partial<StoredMessage> | null) => Boolean(m)
    && typeof m?.id === 'string' && /^[\w.-]{1,70}$/.test(m.id)
    && typeof m.kind === 'number' && AUTHORS.has(String(m.from))
    && validLinks(m as Partial<ReplyLinks>)
    && validEdits(m as Partial<Edits>)
    && validReactions(m as Partial<Reacted>)
    && ((m as ForwardMark).forwarded === undefined || (m as ForwardMark).forwarded === true)
    && ((m as SeenMark).seen === undefined || (m as SeenMark).seen === true)
    && ((m as { unsure?: unknown }).unsure === undefined || isUnsure((m as { unsure?: unknown }).unsure))
    && (m.kind !== MessageKind.Text || typeof m.text === 'string')
    && (m.kind !== MessageKind.Location || validPoint(m as Partial<LocationMessage>))
    && (m.kind !== MessageKind.File || (typeof m.name === 'string' && typeof m.mime === 'string'
      && Number.isSafeInteger(m.size) && (m.size ?? -1) >= 0 && FileStatus[m.status as FileStatus] !== undefined
      && (m.frame === undefined || parseFrame(m.frame) !== undefined)
      && (m.caption === undefined || typeof m.caption === 'string'))));
