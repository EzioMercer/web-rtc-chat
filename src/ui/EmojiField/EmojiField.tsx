import { type ChangeEvent, useId, useState } from 'react';
import { nextEmoji } from '../../core/emoji/nextEmoji.ts';
import { emojiPanelKeys } from '../../utils/emojiPanelKeys.ts';
import { Rich } from '../Rich/Rich.tsx';
import styles from './EmojiField.module.css';
import { useT } from '../../hooks/useT.ts';

type Props = {
  label: string;
  // One emoji, or '' for none.
  value: string;
  onChange: (emoji: string) => void;
  autoFocus?: boolean;
};

// A small box that only ever holds one emoji (our mood, a reaction). Anything else is refused as it is typed, with a
// note. A word a keyboard is still composing (phone keyboards' emoji suggestions, Japanese or Chinese input) is let in
// until it is done, as it may become an emoji; the computer's emoji panel keys are shown beside the box.
export const EmojiField = ({ label, value, onChange, autoFocus = false }: Props) => {
  const t = useT();
  const id = useId();
  const noteId = useId();
  const keys = emojiPanelKeys();
  // What the keyboard is composing, shown as it is until it is done; null when it isn't composing.
  const [draft, setDraft] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);

  const take = (typed: string) => {
    const emoji = nextEmoji(value, typed);

    setDraft(null);
    setRefused(emoji === null);

    if (emoji !== null && emoji !== value) {
      onChange(emoji);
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
    ? <span className={styles.refused}>{t('emoji.notOne')}</span>
    : keys.length > 0 && (
      <Rich
        text={t(keys.length > 1 ? 'emoji.panelKeysTwo' : 'emoji.panelKeys')}
        parts={{ keys: key(keys[0]), other: key(keys[1]) }}
      />
    );

  // The box; its note on a line of its own under it (across the whole row in a grid), only when there is one.
  return (
    <>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={id}>{label}</label>
        <input
          id={id}
          className={styles.input}
          value={draft ?? value}
          autoComplete="off"
          autoFocus={autoFocus}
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
