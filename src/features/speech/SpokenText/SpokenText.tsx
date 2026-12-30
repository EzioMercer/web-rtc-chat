import { type RefObject, useRef } from 'react';
import { begunAt } from '../../../core/speech/begunAt.ts';
import type { Speech } from '../../../core/speech/types.ts';
import { useRtl } from '../../../hooks/useRtl.ts';
import type { Lit } from '../../chat/MessageRow/types.ts';
import { MessageText } from '../../chat/MessageText/MessageText.tsx';
import { SaidWord } from './SaidWord.tsx';
import styles from './SpokenText.module.css';
import { wordUnder } from './wordUnder.ts';

type Props = {
  ref: RefObject<HTMLDivElement | null>;
  speech: Speech;
  lit?: Lit;
  // Where the sound is (ms), to light up the word said there; null: none is.
  position: number | null;
  // A word was clicked with a mouse: when it is said (ms). A finger's tap is the menu's, as on any text.
  onWord: (ms: number) => void;
};

// What is said in a sound, as a text like any other (see MessageText).
export const SpokenText = ({ ref, speech, lit, position, onWord }: Props) => {
  const rtl = useRtl();
  const pressedBy = useRef('');
  const word = position === null ? undefined : speech.words[begunAt(speech.words, position)];

  return (
    // By keyboard, the sound's own timeline goes anywhere in it: the words need no stops of their own.
    <div
      ref={ref}
      className={styles.spoken}
      lang={speech.language || undefined}
      onPointerDown={(e) => {
        pressedBy.current = e.pointerType;
      }}
      onClick={(e) => {
        const text = e.currentTarget.querySelector('[data-text]');
        const isSelected = !(document.getSelection()?.isCollapsed ?? true);
        const clicked = pressedBy.current === 'mouse' && text && !isSelected
          ? wordUnder(text, speech.words, e.clientX, e.clientY)
          : undefined;

        if (clicked) {
          onWord(clicked.from);
        }
      }}
    >
      {word && <SaidWord around={ref} at={word.at} length={word.length} />}
      <MessageText key={rtl ? 'rtl' : 'ltr'} text={speech.text} lit={lit} />
    </div>
  );
};
