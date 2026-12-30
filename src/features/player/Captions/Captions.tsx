import { useEffect, useRef } from 'react';
import type { Span } from '../../../core/search/types.ts';
import { captionAt } from '../../../core/speech/captionAt.ts';
import { captionsOf } from '../../../core/speech/captionsOf.ts';
import { SpeechStep, type NoteRef } from '../../../store/speech/types.ts';
import { announce } from '../../../ui/Hidden/announce.ts';
import { Marked } from '../../../ui/Marked/Marked.tsx';
import { cx } from '../../../utils/cx.ts';
import { NoteState } from '../../speech/NoteState/NoteState.tsx';
import type { useCaptions } from '../useCaptions.ts';
import { usePosition } from '../usePosition.ts';
import styles from './Captions.module.css';

type Props = {
  note: NoteRef;
  media: HTMLMediaElement | null;
  captions: ReturnType<typeof useCaptions>;
  // Over the lower edge of the picture rather than under it: it fills the screen or its tab. `raised`: clear of the
  // buttons there.
  over?: boolean;
  raised?: boolean;
  // Words of all that is said that a search found: they stand out.
  found?: Span[];
};

// Those of `spans` in the part of a text from `at` on, counted from there.
const spansIn = (spans: Span[], { at, length }: Span): Span[] => spans
  .map(span => ({ at: Math.max(0, span.at - at), end: Math.min(length, span.at + span.length - at) }))
  .filter(({ at: from, end }) => end > from)
  .map(({ at: from, end }) => ({ at: from, length: end - from }));

const NONE: Span[] = [];

// What is said now in a video or sound, or what keeps it from being shown: it isn't written out as far as that yet, its
// language isn't on this device, nobody speaks (see NoteState). Two lines keep their place, so nothing moves under it
// with every caption.
export const Captions = ({ note, media, captions, over = false, raised = false, found = NONE }: Props) => {
  const { speech, written, work, trouble } = captions;
  const ref = useRef<HTMLDivElement>(null);
  const cut = speech ? captionsOf(speech) : [];
  const i = usePosition(media, seconds => captionAt(cut, seconds * 1000, written));
  const caption = i === null || i < 0 ? null : cut[i];
  const waits = !speech || work?.step === SpeechStep.Downloading || (i === null && work !== undefined);
  const wrong = trouble !== undefined || speech?.text === '';
  const text = speech && caption ? speech.text.slice(caption.at, caption.at + caption.length) : '';

  // What became of it, if there is nothing to read: a screen reader is told, wherever it is.
  useEffect(() => {
    if (wrong && ref.current) {
      announce(ref.current.innerText);
    }
  }, [wrong]);

  return (
    <div ref={ref} className={cx(styles.captions, over && styles.over, raised && styles.raised)}>
      {(waits || wrong) && (
        <div className={styles.state}>
          <NoteState note={note} speech={speech ?? undefined} work={work} trouble={trouble} room={null} />
        </div>
      )}
      {!waits && !wrong && caption && (
        <p className={styles.line} lang={speech?.language || undefined} dir="auto">
          <span><Marked text={text} spans={spansIn(found, caption)} className={styles.found} /></span>
        </p>
      )}
    </div>
  );
};
