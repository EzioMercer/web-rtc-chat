import { type ChangeEvent, useId, useMemo, useState } from 'react';
import { nextMood } from '../../../core/profile/nextMood.ts';
import { emojiPanelKeys } from '../../../utils/emojiPanelKeys.ts';
import { Rich } from '../../../ui/Rich/Rich.tsx';
import styles from './MoodField.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // One emoji, or '' for none.
  value: string;
  onChange: (mood: string) => void;
};

// Our mood: a small box that only ever holds one emoji. Anything else is refused as it is typed, with a note. A word
// a keyboard is still composing (phone keyboards' emoji suggestions, Japanese or Chinese input) is let in until it is
// done, as it may become an emoji; the computer's emoji panel keys are shown beside the box.
export const MoodField = ({ value, onChange }: Props) => {
  const t = useT();
  const id = useId();
  const noteId = useId();
  const keys = useMemo(() => emojiPanelKeys(), []);
  // What the keyboard is composing, shown as it is until it is done; null when it isn't composing.
  const [draft, setDraft] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);

  const take = (typed: string) => {
    const mood = nextMood(value, typed);

    setDraft(null);
    setRefused(mood === null);

    if (mood !== null && mood !== value) {
      onChange(mood);
    }
  };

  const change = (e: ChangeEvent<HTMLInputElement>) => {
    if (draft !== null || (e.nativeEvent as InputEvent).isComposing) {
      setDraft(e.target.value);
    } else {
      take(e.target.value);
    }
  };

  const key = (text: string | undefined) => <kbd className={styles.keys} dir="ltr">{text}</kbd>;

  const note = refused
    ? <span className={styles.refused}>{t('info.moodNotEmoji')}</span>
    : keys.length > 0 && (
      <Rich
        text={t(keys.length > 1 ? 'info.moodKeysTwo' : 'info.moodKeys')}
        parts={{ keys: key(keys[0]), other: key(keys[1]) }}
      />
    );

  // The box beside the names; its note on a line of its own under them, only when there is one.
  return (
    <>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={id}>{t('info.mood')}</label>
        <input
          id={id}
          className={styles.input}
          value={draft ?? value}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={noteId}
          onChange={change}
          onCompositionStart={() => {
            setDraft(draft ?? value);
            setRefused(false);
          }}
          onCompositionEnd={e => take(e.currentTarget.value)}
        />
      </div>
      <span id={noteId} className={styles.note} aria-live="polite" hidden={!note}>{note}</span>
    </>
  );
};
