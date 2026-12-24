import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TURN_VIDEO_BITRATE } from '../../src/core/webrtc/config.ts';
import { parseControl } from '../../src/core/webrtc/parseControl.ts';
import { SessionRoute } from '../../src/core/webrtc/SessionRoute.ts';
import { sessions } from '../../src/core/webrtc/state.ts';
import { tuneSenders } from '../../src/core/webrtc/tuneSenders.ts';
import { CallAction, ControlType, type Session } from '../../src/core/webrtc/types.ts';
import { videoWanted } from '../../src/core/webrtc/videoWanted.ts';
import { callEnded, callReducer, callStarted, watchingTold } from '../../src/store/call/callSlice.ts';
import { CallStatus } from '../../src/store/call/types.ts';
import type { AppDispatch, RootState } from '../../src/store/store.ts';
import { receiveCallSignal } from '../../src/store/thunks/call/receiveCallSignal.ts';
import { tellWatching } from '../../src/store/thunks/call/tellWatching.ts';
import { handleControlMessage } from '../../src/store/thunks/session/handleControlMessage.ts';

const KEY = 'a';

type Encoding = { active?: boolean; maxBitrate?: number; priority?: string };

// A sender as the browser's: its settings are read as a copy, only one change may be under way at a time, and it takes
// a moment. `encoding` null: the call isn't set up yet.
const createSender = (kind: 'audio' | 'video', set = true) => {
  const sender = {
    kind,
    track: { kind },
    encoding: (set ? { active: true } : null) as Encoding | null,
    busy: false,
    changes: 0,
    getParameters: () => ({ encodings: sender.encoding ? [{ ...sender.encoding }] : [] }),
    setParameters: async ({ encodings }: { encodings: Encoding[] }) => {
      if (sender.busy) {
        throw new Error('InvalidModificationError');
      }

      sender.busy = true;
      await Promise.resolve();
      await Promise.resolve();
      sender.busy = false;
      sender.encoding = { ...encodings[0] };
      sender.changes += 1;
    },
  };

  return sender;
};

type Sender = ReturnType<typeof createSender>;

const createSession = (senders: Sender[], more: object = {}) => {
  const sent: unknown[] = [];
  const log: string[] = [];
  const session = {
    key: KEY,
    peer: { getTransceivers: () => senders.map(sender => ({ sender, receiver: { track: { kind: sender.kind } } })) },
    channel: { readyState: 'open', send: (text: string) => sent.push(JSON.parse(text)) },
    senders,
    route: SessionRoute.Direct,
    unwatched: false,
    move: null,
    log: (text: string) => log.push(text),
    ...more,
  } as unknown as Session;

  sessions.set(KEY, session);

  return { session, sent, log };
};

afterEach(() => sessions.clear());

describe('videoWanted', () => {
  it('is wanted while somebody may look', () => {
    for (const video of [true, false]) {
      for (const told of [true, false]) {
        expect(videoWanted(false, video, told)).toBe(true);
      }
    }
  });

  it('is not once nobody looks, if they send some', () => {
    expect(videoWanted(true, true, true)).toBe(false);
    expect(videoWanted(true, true, false)).toBe(false);
  });

  it('says nothing new while they send none', () => {
    expect(videoWanted(true, false, true)).toBe(true);
    expect(videoWanted(true, false, false)).toBe(false);
  });
});

describe('parseControl: looking or not', () => {
  const parse = (more: object) => (
    parseControl(JSON.stringify({ t: ControlType.Call, action: CallAction.Watch, ...more }))
  );

  it('takes only yes or no', () => {
    expect(parse({ watching: false, extra: 1 })).toEqual({
      t: ControlType.Call,
      action: CallAction.Watch,
      watching: false,
    });
    expect(parse({ watching: true })).toMatchObject({ watching: true });

    for (const watching of [undefined, 0, 'false', null]) {
      expect(parse({ watching })).toBeNull();
    }
  });
});

describe('tuneSenders', () => {
  it('stops only the video while they do not look, and sends it again after', async () => {
    const [voice, camera, screen] = [createSender('audio'), createSender('video'), createSender('video')];
    const { session, log } = createSession([voice, camera, screen]);

    session.unwatched = true;
    await tuneSenders(session);
    expect([voice, camera, screen].map(s => s.encoding?.active)).toEqual([true, false, false]);

    session.unwatched = false;
    await tuneSenders(session);
    expect([voice, camera, screen].map(s => s.encoding?.active)).toEqual([true, true, true]);
    // Our log must not tell that they looked away.
    expect(log).toEqual([]);
  });

  it('stops a video whose camera is off or being switched', async () => {
    const camera = createSender('video');
    const { session } = createSession([Object.assign(camera, { track: null })], { unwatched: true });

    await tuneSenders(session);
    expect(camera.encoding?.active).toBe(false);
  });

  it('keeps the relay\'s limit apart from it', async () => {
    const camera = createSender('video');
    const { session } = createSession([camera], { unwatched: true, route: SessionRoute.Relay });

    await tuneSenders(session);
    expect(camera.encoding).toEqual({ active: false, maxBitrate: TURN_VIDEO_BITRATE });
    session.unwatched = false;
    await tuneSenders(session);
    expect(camera.encoding).toEqual({ active: true, maxBitrate: TURN_VIDEO_BITRATE });
    session.route = SessionRoute.Direct;
    await tuneSenders(session);
    expect(camera.encoding).toEqual({ active: true });
  });

  it('ends as things are now, however fast they change', async () => {
    const camera = createSender('video');
    const { session, log } = createSession([createSender('audio'), camera]);
    const runs = [true, false, true, false, true].map((unwatched) => {
      session.unwatched = unwatched;

      return tuneSenders(session);
    });

    await Promise.all(runs);
    expect(camera.encoding?.active).toBe(false);
    // One change at a time: none was refused, none made for nothing.
    expect(log).toEqual([]);
    expect(camera.changes).toBe(1);
  });

  it('does nothing before the call is set up', async () => {
    const camera = createSender('video', false);
    const { session } = createSession([camera], { unwatched: true });

    await tuneSenders(session);
    expect(camera.changes).toBe(0);
  });

  it('reaches the connection the call moves to as well', async () => {
    const [voice, camera, nextVoice, nextCamera] = [
      createSender('audio'),
      createSender('video'),
      createSender('audio'),
      createSender('video'),
    ];
    const { session } = createSession([voice, camera], {
      unwatched: true,
      move: { pairs: [[voice, nextVoice], [camera, nextCamera]] },
    });

    await tuneSenders(session);
    expect(nextCamera.encoding?.active).toBe(false);
    expect(nextVoice.encoding?.active).toBe(true);
  });
});

describe('tellWatching', () => {
  let call = callReducer(undefined, { type: '' });
  let pauseUnseenVideo = true;

  const dispatch = (action: unknown): unknown => {
    if (typeof action === 'function') {
      const state = { call, settings: { pauseUnseenVideo }, contacts: { list: [] } };

      return (action as (...args: unknown[]) => unknown)(dispatch, () => state);
    }

    call = callReducer(call, action as { type: string });

    return action;
  };

  const start = (more: Partial<RootState['call']> = {}) => {
    call = {
      ...callReducer(undefined, callStarted({
        key: KEY,
        status: CallStatus.Outgoing,
        video: true,
        echoGuard: false,
      })),
      status: CallStatus.Active,
      ...more,
    };
  };

  const watch = (watching: boolean) => ({ t: ControlType.Call, action: CallAction.Watch, watching });

  beforeEach(() => {
    pauseUnseenVideo = true;
    start();
  });

  it('tells once that nobody looks, and once that somebody does again', () => {
    const { sent } = createSession([]);

    dispatch(tellWatching(false));
    expect(sent).toEqual([]);
    dispatch(tellWatching(true));
    dispatch(tellWatching(true));
    expect(sent).toEqual([watch(false)]);
    dispatch(tellWatching(false));
    dispatch(tellWatching(false));
    expect(sent).toEqual([watch(false), watch(true)]);
  });

  it('tells nothing with the setting off, and takes it back when it is turned off meanwhile', () => {
    const { sent } = createSession([]);

    pauseUnseenVideo = false;
    dispatch(tellWatching(true));
    expect(sent).toEqual([]);
    pauseUnseenVideo = true;
    dispatch(tellWatching(true));
    pauseUnseenVideo = false;
    dispatch(tellWatching(true));
    expect(sent).toEqual([watch(false), watch(true)]);
  });

  it('tells nothing in an audio call, until they turn their camera or screen on', () => {
    const { sent } = createSession([]);

    start({ remoteCam: false });
    dispatch(tellWatching(true));
    expect(sent).toEqual([]);
    start({ remoteCam: false, remoteScreen: true });
    dispatch(tellWatching(true));
    expect(sent).toEqual([watch(false)]);
  });

  it('waits until the call is on, and says it again when it couldn\'t be sent', () => {
    const { session, sent } = createSession([]);

    start({ status: CallStatus.Outgoing });
    dispatch(tellWatching(true));
    expect(sent).toEqual([]);
    start();

    const { channel } = session;

    session.channel = null;
    dispatch(tellWatching(true));
    expect(call.watching).toBe(true);
    session.channel = channel;
    dispatch(tellWatching(true));
    expect(sent).toEqual([watch(false)]);
  });

  it('starts every call anew', () => {
    call = callReducer(callReducer(call, watchingTold(false)), callEnded());
    expect(call.watching).toBe(true);
  });

  it('leaves nothing in the connection log of the one who sends the video', () => {
    const { session, log } = createSession([]);

    handleControlMessage(session, JSON.stringify(watch(false)), dispatch as AppDispatch);
    expect(session.unwatched).toBe(true);
    handleControlMessage(session, JSON.stringify(watch(true)), dispatch as AppDispatch);
    expect(session.unwatched).toBe(false);
    expect(log).toEqual([]);
  });

  it('is heard only from who we are in a call with', () => {
    const { session } = createSession([]);

    dispatch(receiveCallSignal('b', { t: ControlType.Call, action: CallAction.Watch, watching: false }));
    expect(session.unwatched).toBe(false);
    dispatch(receiveCallSignal(KEY, { t: ControlType.Call, action: CallAction.Watch, watching: false }));
    expect(session.unwatched).toBe(true);
    dispatch(receiveCallSignal(KEY, { t: ControlType.Call, action: CallAction.Watch, watching: true }));
    expect(session.unwatched).toBe(false);
  });
});
