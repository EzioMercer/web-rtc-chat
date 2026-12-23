import { useEffect, useEffectEvent, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { MIN_NOTE_MS, RELAY_STOP_MARGIN, VIDEO_NOTE_MAX_MS } from '../../core/media/config.ts';
import { recordErrorText } from '../../core/media/recordErrorText.ts';
import { startRecorder, type Recorder } from '../../core/media/startRecorder.ts';
import { addNotice } from '../../store/chat/chatSlice.ts';
import { NoteType } from '../../core/chat/types.ts';
import { sendNote } from '../../store/thunks/chat/sendNote.ts';
import { useAppDispatch } from '../../store/useAppDispatch.ts';
import { overRelayLimitFor } from '../../core/webrtc/overRelayLimitFor.ts';
import { RecordPhase } from './RecordPhase.ts';
import type { PlainKey } from '../../core/i18n/types.ts';
import { useRtl } from '../../hooks/useRtl.ts';

// The press on the button: the one that started recording, or (when locked) a new one that sends.
enum Press {
  None,
  Hold,
  Send,
}

// A press shorter than this is a tap (it switches between voice and video); holding longer starts recording.
const HOLD_MS = 250;

// With a mouse, a shorter one is a click: it starts recording without holding. Slow clicks are common, so it is longer.
const CLICK_MS = 400;

// While holding: slide this far towards the start of the line to throw the recording away, or this far up to lock it.
export const CANCEL_PX = 110;
export const LOCK_PX = 80;

// How long the "Hold to record…" tip stays after a tap.
const HINT_MS = 2500;

type Live = {
  phase: RecordPhase;
  recorder: Recorder | null;
  // Bumped whenever a recording starts or ends, so a slow start that is no longer wanted is thrown away.
  attempt: number;
  holdTimer: number;
  // The press is a mouse's.
  mouse: boolean;
  maxTimer: number;
  hintTimer: number;
  press: Press;
  startX: number;
  startY: number;
};

// Voice and video messages, like popular chat apps: tap the button to switch between voice and video, hold it to
// record, let go to send. While holding, slide left (right in a right-to-left language) to cancel or up to keep
// recording without holding.
// Nobody has to hold it: a click with a mouse, Enter or Space on it, and the paper clip's Voice message and Video
// message (`start`) record until Send or Cancel. Escape cancels.
export const useRecording = (convKey: string) => {
  const dispatch = useAppDispatch();
  // The slide to cancel goes towards the start of the line.
  const sign = useRtl() ? -1 : 1;
  const [mode, setMode] = useState(NoteType.Voice);
  const [phase, setPhaseState] = useState<RecordPhase>(RecordPhase.Idle);
  const [recorder, setRecorder] = useState<Recorder | null>(null);
  const [slide, setSlide] = useState({ x: 0, y: 0 });
  const [hint, setHint] = useState<PlainKey | null>(null);
  const live = useRef<Live>({
    phase: RecordPhase.Idle,
    recorder: null,
    attempt: 0,
    holdTimer: 0,
    mouse: false,
    maxTimer: 0,
    hintTimer: 0,
    press: Press.None,
    startX: 0,
    startY: 0,
  });

  const setPhase = (next: RecordPhase) => {
    live.current.phase = next;
    setPhaseState(next);
  };

  const showHint = (text: PlainKey | null) => {
    window.clearTimeout(live.current.hintTimer);
    setHint(text);

    if (text) {
      live.current.hintTimer = window.setTimeout(() => setHint(null), HINT_MS);
    }
  };

  // Back to idle; returns the recorder that was running, if any.
  const reset = () => {
    const state = live.current;
    const running = state.recorder;

    window.clearTimeout(state.holdTimer);
    window.clearTimeout(state.maxTimer);
    state.holdTimer = 0;
    state.attempt += 1;
    state.recorder = null;
    setRecorder(null);
    setSlide({ x: 0, y: 0 });
    setPhase(RecordPhase.Idle);

    return running;
  };

  const cancel = () => reset()?.cancel();

  const send = async () => {
    const { phase: current, recorder: going } = live.current;

    // Not held: a second press right after the first (a double-click) must not send what has only begun.
    if (current === RecordPhase.Locked && (!going || performance.now() - going.startedAt < MIN_NOTE_MS)) {
      return;
    }

    const running = reset();

    if (!running) {
      return;
    }

    const recording = await running.stop();

    if (recording.duration < MIN_NOTE_MS) {
      showHint(running.video ? 'record.holdVideo' : 'record.holdVoice');

      return;
    }

    await dispatch(sendNote(convKey, running.video ? NoteType.Video : NoteType.Voice, recording));
  };

  // `held`: by a press that goes on; otherwise it records until Send or Cancel.
  const begin = async (video: boolean, held: boolean) => {
    const state = live.current;

    state.holdTimer = 0;
    state.attempt += 1;

    const attempt = state.attempt;

    setPhase(held ? RecordPhase.Starting : RecordPhase.Locked);
    showHint(null);

    // Through the TURN relay, stop (and send) just before the size limit.
    const onSize = (bytes: number) => {
      if (overRelayLimitFor(convKey, bytes + RELAY_STOP_MARGIN)) {
        void send();
      }
    };

    const started = await startRecorder(video, onSize).catch((err: unknown) => {
      if (attempt === state.attempt) {
        reset();
        dispatch(addNotice({ key: convKey, notice: recordErrorText(err, video) }));
      }

      return null;
    });

    if (!started) {
      return;
    }

    // Let go or cancelled while the microphone was starting (or while the browser asked for permission).
    if (attempt !== state.attempt) {
      started.cancel();

      return;
    }

    state.recorder = started;
    setRecorder(started);
    setPhase(state.press === Press.Hold ? RecordPhase.Recording : RecordPhase.Locked);

    if (video) {
      state.maxTimer = window.setTimeout(() => void send(), VIDEO_NOTE_MAX_MS);
    }
  };

  const start = (type: NoteType) => {
    if (live.current.phase === RecordPhase.Idle) {
      void begin(type === NoteType.Video, false);
    }
  };

  const toggleMode = () => {
    const next = mode === NoteType.Voice ? NoteType.Video : NoteType.Voice;

    setMode(next);
    showHint(next === NoteType.Video ? 'record.holdVideo' : 'record.holdVoice');
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    const state = live.current;

    if (e.button !== 0) {
      return;
    }

    if (state.phase === RecordPhase.Locked) {
      state.press = Press.Send;

      return;
    }

    if (state.phase !== RecordPhase.Idle) {
      return;
    }

    // Keep getting the moves and the release even when the finger leaves the button.
    e.currentTarget.setPointerCapture(e.pointerId);
    state.press = Press.Hold;
    state.startX = e.clientX;
    state.startY = e.clientY;
    state.mouse = e.pointerType === 'mouse';
    state.holdTimer = window.setTimeout(
      () => void begin(mode === NoteType.Video, true),
      state.mouse ? CLICK_MS : HOLD_MS,
    );
  };

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const state = live.current;

    if (state.press !== Press.Hold || (state.phase !== RecordPhase.Recording && state.phase !== RecordPhase.Starting)) {
      return;
    }

    const x = Math.max(0, (state.startX - e.clientX) * sign);
    const y = Math.max(0, state.startY - e.clientY);

    if (x > CANCEL_PX) {
      state.press = Press.None;
      cancel();
    } else if (y > LOCK_PX && state.phase === RecordPhase.Recording) {
      setPhase(RecordPhase.Locked);
      setSlide({ x: 0, y: 0 });
    } else {
      setSlide(x > y ? { x, y: 0 } : { x: 0, y });
    }
  };

  const onPointerUp = () => {
    const state = live.current;
    const press = state.press;

    state.press = Press.None;

    if (state.holdTimer) {
      window.clearTimeout(state.holdTimer);
      state.holdTimer = 0;

      if (state.mouse) {
        start(mode);
      } else {
        toggleMode();
      }
    } else if (press === Press.Send && state.phase === RecordPhase.Locked) {
      void send();
    } else if (press === Press.Hold && state.phase === RecordPhase.Recording) {
      void send();
    } else if (press === Press.Hold && state.phase === RecordPhase.Starting) {
      cancel();
    }
  };

  // The browser took the touch over (e.g. a system gesture): throw away what was being held, keep a locked one.
  const onPointerCancel = () => {
    const state = live.current;

    state.press = Press.None;
    window.clearTimeout(state.holdTimer);
    state.holdTimer = 0;

    if (state.phase === RecordPhase.Recording || state.phase === RecordPhase.Starting) {
      cancel();
    }
  };

  // Keyboard (Enter or Space): starts recording, or sends it.
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail !== 0) {
      return;
    }

    if (live.current.phase === RecordPhase.Locked) {
      void send();
    } else {
      start(mode);
    }
  };

  const cancelNow = useEffectEvent(cancel);

  useEffect(() => {
    if (phase === RecordPhase.Idle) {
      return undefined;
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancelNow();
      }
    };

    window.addEventListener('keydown', onKey);

    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  // Leaving the conversation throws the recording away.
  useEffect(() => () => {
    window.clearTimeout(live.current.hintTimer);
    cancelNow();
  }, [convKey]);

  return {
    mode,
    phase,
    recorder,
    slide,
    hint,
    start,
    cancel,
    buttonProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onClick,
      // A long press must not open the phone's menu.
      onContextMenu: (e: MouseEvent) => e.preventDefault(),
    },
  };
};
