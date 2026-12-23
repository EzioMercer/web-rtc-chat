import { MAX_TEXT_CHARS } from '../chat/config.ts';
import { isMessageText } from '../chat/isMessageText.ts';
import { parsePart } from '../chat/parsePart.ts';
import { parseReplyTo } from '../chat/parseReplyTo.ts';
import { peerMessageId } from '../chat/peerMessageId.ts';
import { validPoint } from '../location/validPoint.ts';
import { isEmoji } from '../emoji/isEmoji.ts';
import { isPicture } from '../profile/isPicture.ts';
import { isProfileInfo } from '../profile/isProfileInfo.ts';
import { isSecret } from '../signaling/isSecret.ts';
import { MAX_CONTROL_CHARS, MAX_FILE_NAME_CHARS, MAX_MIME_CHARS } from './config.ts';
import { parseNote } from './parseNote.ts';
import { TrackKind } from './TrackKind.ts';
import { type ControlMessage, AckOf, CallAction, ControlType, MoveStep } from './types.ts';
import type { EditChange } from '../chat/types.ts';

type Fields = Record<string, unknown>;

// Ids of the other side's messages and of call moves, and the profile's hashes, are short (see peerMessageId).
const ID = /^[\w-]{1,64}$/;
const MAX_HASH_CHARS = 64;
const MAX_KINDS = 16;
const DESCRIPTIONS = new Set(['offer', 'answer', 'pranswer', 'rollback']);
const CALL_ACTIONS = new Set(Object.values(CallAction).filter(value => typeof value === 'number'));
const MOVE_STEPS = new Set(Object.values(MoveStep).filter(value => typeof value === 'number'));
const TRACK_KINDS = new Set<unknown>(Object.values(TrackKind));
const ACKS_OF = new Set<unknown>(Object.values(AckOf).filter(value => typeof value === 'number'));

const isId = (value: unknown): value is string => typeof value === 'string' && ID.test(value);

const isPeerId = (value: unknown): value is string => peerMessageId(value) !== null;

const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;

const isHash = (value: unknown): value is string => isText(value, MAX_HASH_CHARS);

// An edit number (see Edits): 1 for the first edit.
const isEditNumber = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 1;

// How many times a message was edited, sent with it (see Edits): kept only when it was.
const edited = (fields: Fields) => (isEditNumber(fields.edited) ? { edited: fields.edited } : {});

// One change of an edit (see EditChange): a place and words inside the longest text.
const isChange = (value: unknown) => {
  const { at, cut, add } = (typeof value === 'object' && value !== null ? value : {}) as Fields;

  return Number.isSafeInteger(at) && (at as number) >= 0 && isText(cut, MAX_TEXT_CHARS) && isText(add, MAX_TEXT_CHARS)
    && (at as number) + cut.length <= MAX_TEXT_CHARS && (cut !== '' || add !== '');
};

// A reaction as it travels (see ReactSignal): one emoji, or '' for none.
const isReaction = (value: unknown): value is string => value === '' || isEmoji(value);

// A time or length in ms: kept only when it is a real one (they are checked against limits where used).
const duration = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0
  ? value
  : undefined);

// The forwarded mark: only ever true (see ForwardMark). Anything else is a message this app doesn't send.
const isMark = (value: unknown) => value === undefined || value === true;

const mark = (fields: Fields) => (fields.forwarded === true ? { forwarded: true as const } : {});

const optional = <K extends string, T>(key: K, value: T | undefined) => (
  value === undefined ? {} : { [key]: value } as Record<K, T>
);

// The message a text, location or file answers, the part of it, if only some of its words, and its edit number then
// (only with the message: a part or number alone is dropped).
const reply = (fields: Fields) => {
  const replyTo = parseReplyTo(fields.replyTo);

  return replyTo === undefined
    ? {}
    : {
        replyTo,
        ...optional('part', parsePart(fields.part)),
        ...(isEditNumber(fields.version) ? { version: fields.version } : {}),
      };
};

const edit = (fields: Fields): ControlMessage | null => {
  const changes = fields.changes as unknown[];

  // Each change is somewhere in the text, so there are never more than its length.
  return isPeerId(fields.id) && isEditNumber(fields.v) && Array.isArray(changes) && changes.length > 0
    && changes.length <= MAX_TEXT_CHARS && changes.every(isChange)
    ? {
        t: ControlType.Edit,
        id: fields.id,
        v: fields.v,
        changes: (changes as Fields[]).map(({ at, cut, add }) => ({ at, cut, add }) as EditChange),
      }
    : null;
};

const place = (fields: Fields) => ({
  lat: fields.lat as number,
  lng: fields.lng as number,
  ...optional('accuracy', fields.accuracy as number | undefined),
});

const description = (value: unknown): RTCSessionDescriptionInit | null => {
  const fields = value as Fields | null;

  if (typeof fields !== 'object' || fields === null || !DESCRIPTIONS.has(fields.type as string)
    || (fields.sdp !== undefined && typeof fields.sdp !== 'string')) {
    return null;
  }

  return { type: fields.type as RTCSdpType, ...optional('sdp', fields.sdp as string | undefined) };
};

const candidate = (value: unknown): RTCIceCandidateInit | null => {
  const fields = value as Fields | null;

  const textOrNull = (field: unknown) => field === undefined || field === null || typeof field === 'string';

  if (typeof fields !== 'object' || fields === null
    || (fields.candidate !== undefined && typeof fields.candidate !== 'string')
    || !textOrNull(fields.sdpMid) || !textOrNull(fields.usernameFragment)
    || (fields.sdpMLineIndex !== undefined && fields.sdpMLineIndex !== null
      && !Number.isSafeInteger(fields.sdpMLineIndex))) {
    return null;
  }

  return {
    ...optional('candidate', fields.candidate as string | undefined),
    ...optional('sdpMid', fields.sdpMid as string | null | undefined),
    ...optional('sdpMLineIndex', fields.sdpMLineIndex as number | null | undefined),
    ...optional('usernameFragment', fields.usernameFragment as string | null | undefined),
  };
};

const call = (fields: Fields): ControlMessage | null => {
  const action = fields.action as CallAction;

  if (!CALL_ACTIONS.has(action)) {
    return null;
  }

  if (action === CallAction.Invite) {
    return typeof fields.video === 'boolean' ? { t: ControlType.Call, action, video: fields.video } : null;
  }

  if (action === CallAction.State) {
    return typeof fields.mic === 'boolean' && typeof fields.cam === 'boolean'
      ? { t: ControlType.Call, action, mic: fields.mic, cam: fields.cam, screen: fields.screen === true }
      : null;
  }

  return { t: ControlType.Call, action };
};

const move = (fields: Fields): ControlMessage | null => {
  const kinds = fields.kinds as unknown[] | undefined;

  if (!MOVE_STEPS.has(fields.step as MoveStep) || !isId(fields.id)
    || (fields.sdp !== undefined && typeof fields.sdp !== 'string')
    || (kinds !== undefined && (!Array.isArray(kinds) || kinds.length > MAX_KINDS
      || !kinds.every(kind => TRACK_KINDS.has(kind))))) {
    return null;
  }

  return {
    t: ControlType.Move,
    step: fields.step as MoveStep,
    id: fields.id,
    ...optional('sdp', fields.sdp as string | undefined),
    ...optional('kinds', kinds as TrackKind[] | undefined),
  };
};

const profile = (fields: Fields): ControlMessage | null => {
  if (fields.t === ControlType.ProfileAsk) {
    return (fields.pictureHash === undefined || isHash(fields.pictureHash))
      && (fields.infoHash === undefined || isHash(fields.infoHash))
      ? {
          t: ControlType.ProfileAsk,
          ...optional('pictureHash', fields.pictureHash as string | undefined),
          ...optional('infoHash', fields.infoHash as string | undefined),
        }
      : null;
  }

  // A part that isn't what this app sends makes the whole message wrong: dropping only that part would have them
  // asked for it again and again.
  if (!isHash(fields.pictureHash) || !isHash(fields.infoHash)
    || (fields.picture !== undefined && !isPicture(fields.picture))
    || (fields.info !== undefined && !isProfileInfo(fields.info))) {
    return null;
  }

  const info = fields.info === undefined
    ? undefined
    : (({ firstName, lastName, mood, phone, about, birthday }) => (
        { firstName, lastName, mood, phone, about, birthday }
      ))(fields.info);

  return {
    t: ControlType.Profile,
    pictureHash: fields.pictureHash,
    infoHash: fields.infoHash,
    ...optional('picture', fields.picture as string | undefined),
    ...optional('info', info),
  };
};

const location = (fields: Fields): ControlMessage | null => {
  if (!isPeerId(fields.id) || !validPoint(fields)) {
    return null;
  }

  if (fields.t === ControlType.LocationMove || fields.t === ControlType.LocationStop) {
    return { t: fields.t, id: fields.id, ...place(fields) };
  }

  if (!isMark(fields.forwarded)) {
    return null;
  }

  const live = duration(fields.live);

  return {
    t: ControlType.Location,
    id: fields.id,
    ...place(fields),
    ...optional('live', live),
    ...(live !== undefined && fields.open === true ? { open: true } : {}),
    ...reply(fields),
    ...mark(fields),
  };
};

const fileOffer = (fields: Fields): ControlMessage | null => {
  const valid = isPeerId(fields.id)
    && isText(fields.name, MAX_FILE_NAME_CHARS)
    // A whole number of bytes: a size like Infinity would never finish.
    && Number.isSafeInteger(fields.size) && (fields.size as number) >= 0
    && isText(fields.mime, MAX_MIME_CHARS)
    // Like a text: ours never sends one too long or of only spaces (see sendFiles).
    && (fields.caption === undefined || isMessageText(fields.caption))
    && isMark(fields.forwarded);

  if (!valid) {
    return null;
  }

  const note = parseNote(fields.note);

  return {
    t: ControlType.FileOffer,
    id: fields.id as string,
    name: fields.name as string,
    size: fields.size as number,
    mime: fields.mime as string,
    ...optional('note', note),
    // Voice and video messages show none.
    ...(note || fields.caption === undefined ? {} : { caption: fields.caption as string, ...edited(fields) }),
    ...reply(fields),
    ...mark(fields),
  };
};

// A message from the other side's control channel, checked as a whole: anything this app doesn't send is dropped
// here, so what handles a message gets only what it expects, with nothing extra. Ids of their messages are checked
// (see peerMessageId) but not yet turned into ours.
export const parseControl = (data: unknown): ControlMessage | null => {
  let fields: Fields;

  try {
    fields = typeof data === 'string' && data.length <= MAX_CONTROL_CHARS ? JSON.parse(data) as Fields : {};
  } catch {
    return null;
  }

  if (typeof fields !== 'object' || fields === null) {
    return null;
  }

  switch (fields.t) {
    case ControlType.Text:
      return isPeerId(fields.id) && isMessageText(fields.text) && isMark(fields.forwarded)
        ? {
            t: ControlType.Text,
            id: fields.id,
            text: fields.text,
            ...edited(fields),
            ...reply(fields),
            ...mark(fields),
          }
        : null;
    case ControlType.Ack:
      // What it confirms: one of ours, or nothing (a message); an unknown one is a message this app doesn't send. An
      // edit's says which edit. A pin's and a reaction's name the message as we sent it, in their terms (see
      // PinSignal); a reaction's says which reaction.
      if (fields.of === AckOf.Pin || fields.of === AckOf.Unpin) {
        const id = parseReplyTo(fields.id);

        return id === undefined ? null : { t: ControlType.Ack, id, of: fields.of };
      }

      if (fields.of === AckOf.React) {
        const id = parseReplyTo(fields.id);

        return id === undefined || !isReaction(fields.e)
          ? null
          : { t: ControlType.Ack, id, of: AckOf.React, e: fields.e };
      }

      if (!isId(fields.id) || !(fields.of === undefined || ACKS_OF.has(fields.of))
        || (fields.of === AckOf.Edit && !isEditNumber(fields.v))) {
        return null;
      }

      if (fields.of === AckOf.Edit) {
        return { t: ControlType.Ack, id: fields.id, of: AckOf.Edit, v: fields.v as number };
      }

      return fields.of === undefined || fields.of === AckOf.Message
        ? { t: ControlType.Ack, id: fields.id }
        : { t: ControlType.Ack, id: fields.id, of: fields.of as AckOf };
    case ControlType.Sdp: {
      const value = description(fields.description);

      return value ? { t: ControlType.Sdp, description: value } : null;
    }
    case ControlType.Ice: {
      const value = candidate(fields.candidate);

      return value ? { t: ControlType.Ice, candidate: value } : null;
    }
    case ControlType.Call:
      return call(fields);
    case ControlType.Rotate:
    case ControlType.RotateAck:
    case ControlType.RotateDone:
      return isSecret(fields.secret) ? { t: fields.t, secret: fields.secret } : null;
    case ControlType.Move:
      return move(fields);
    case ControlType.Route:
      return { t: ControlType.Route, relay: fields.relay === true };
    case ControlType.Profile:
    case ControlType.ProfileAsk:
      return profile(fields);
    case ControlType.Location:
    case ControlType.LocationMove:
    case ControlType.LocationStop:
      return location(fields);
    case ControlType.FileOffer:
      return fileOffer(fields);
    case ControlType.FileStop:
      return isPeerId(fields.id) ? { t: ControlType.FileStop, id: fields.id } : null;
    case ControlType.Delete:
      return isPeerId(fields.id) ? { t: ControlType.Delete, id: fields.id } : null;
    case ControlType.Edit:
      return edit(fields);
    case ControlType.Pin:
    case ControlType.Unpin: {
      const id = parseReplyTo(fields.id);

      return id === undefined ? null : { t: fields.t, id };
    }
    case ControlType.React: {
      const id = parseReplyTo(fields.id);

      return id === undefined || !isReaction(fields.e) ? null : { t: ControlType.React, id, e: fields.e };
    }
    case ControlType.Seen:
      return isId(fields.id) ? { t: ControlType.Seen, id: fields.id } : null;
    case ControlType.ChatDelete:
      return isId(fields.id) ? { t: ControlType.ChatDelete, id: fields.id } : null;
    default:
      return null;
  }
};
