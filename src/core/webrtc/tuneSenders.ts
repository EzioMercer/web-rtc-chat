import { errorText } from './errorText.ts';
import { TURN_VIDEO_BITRATE } from './config.ts';
import { senderKind } from './senderKind.ts';
import { TrackKind } from './TrackKind.ts';
import type { Session } from './types.ts';
import { SessionRoute } from './SessionRoute.ts';

type Change = (encoding: RTCRtpEncodingParameters) => boolean;

// Applies `change` to the sender's settings if it returns true. Returns whether they changed.
const setEncoding = async (session: Session, sender: RTCRtpSender, change: Change) => {
  const params = sender.getParameters();
  const [encoding] = params.encodings;

  // No encodings until the call is set up; this runs again after each offer/answer.
  if (!encoding || !change(encoding)) {
    return false;
  }

  try {
    await sender.setParameters(params);

    return true;
  } catch (err) {
    session.log(`Could not change ${sender.track?.kind ?? 'media'} settings: ${errorText(err)}`);

    return false;
  }
};

const tuneVoice = (session: Session, sender: RTCRtpSender) => setEncoding(session, sender, (encoding) => {
  if (encoding.priority === 'high') {
    return false;
  }

  encoding.priority = 'high';
  encoding.networkPriority = 'high';

  return true;
});

// Not sent at all while they don't look at it: the browser stops making it, without a new offer.
const tuneWatched = (session: Session, sender: RTCRtpSender) => setEncoding(session, sender, (encoding) => {
  if ((encoding.active ?? true) === !session.unwatched) {
    return false;
  }

  encoding.active = !session.unwatched;

  return true;
});

const tuneQuality = async (session: Session, sender: RTCRtpSender) => {
  const maxBitrate = session.route === SessionRoute.Relay ? TURN_VIDEO_BITRATE : undefined;

  const changed = await setEncoding(session, sender, (encoding) => {
    if (encoding.maxBitrate === maxBitrate) {
      return false;
    }

    if (maxBitrate) {
      encoding.maxBitrate = maxBitrate;
    } else {
      delete encoding.maxBitrate;
    }

    return true;
  });

  if (changed) {
    session.log(maxBitrate ? 'Lower video quality while on the TURN relay' : 'Full video quality');
  }
};

const tune = async (session: Session) => {
  const video = session.senders.filter(sender => senderKind(session.peer, sender) === TrackKind.Video);
  // Where the call moves to, or moved from and may go back to (see store/thunks/move).
  const elsewhere = session.move?.pairs.filter(([sender]) => video.includes(sender)).map(([, other]) => other) ?? [];

  for (const sender of session.senders) {
    if (video.includes(sender)) {
      await tuneWatched(session, sender);
      await tuneQuality(session, sender);
    } else {
      await tuneVoice(session, sender);
    }
  }

  for (const sender of elsewhere) {
    await tuneWatched(session, sender);
  }
};

const running = new WeakMap<Session, Promise<void>>();

// Sets how our call goes out, by what is true now. Voice goes first when the network is busy; video quality is lowered
// while the connection goes through the TURN relay (the limit is lifted on a direct path); and video isn't sent while
// they don't look at it. One at a time per connection: a change made during another would be refused or undone.
export const tuneSenders = (session: Session): Promise<void> => {
  const next = (running.get(session) ?? Promise.resolve()).then(() => tune(session)).catch((err: unknown) => (
    session.log(`Could not change the call's settings: ${errorText(err)}`)
  ));

  running.set(session, next);

  return next;
};
