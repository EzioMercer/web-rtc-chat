import { useState } from 'react';
import type { Message } from '../../../core/chat/types.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { quotePreview } from '../ReplyQuote/quotePreview.ts';
import styles from './PinBar.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // The pinned messages, newest first (see pinnedMessages).
  messages: Message[];
  onGoTo: (id: string) => void;
  onUnpin: (id: string) => void;
};

// Under the chat's header while it has pinned messages: one at a time, the newest first, with which one of how many it
// is (a short line for each, the one shown lit). A tap goes to it in the chat and the bar moves on to the next older
// one, after the oldest back to the newest; the crossed pin beside it unpins the one shown. Drawn anew when the pins
// change (its key), so a new one shows first.
export const PinBar = ({ messages, onGoTo, onUnpin }: Props) => {
  const t = useT();
  const [at, setAt] = useState(0);
  const index = at < messages.length ? at : 0;
  const shown = messages[index];

  if (!shown) {
    return null;
  }

  return (
    <div className={styles.bar}>
      {messages.length > 1 && (
        <span className={styles.marks} aria-hidden="true">
          {messages.map((message, i) => (
            <span key={message.id} className={i === index ? styles.current : undefined} />
          ))}
        </span>
      )}
      <button
        className={styles.open}
        type="button"
        onClick={() => {
          onGoTo(shown.id);
          setAt((index + 1) % messages.length);
        }}
      >
        <span className={styles.title}>
          {messages.length > 1
            ? t('pinned.titleOf', { index: index + 1, total: messages.length })
            : t('pinned.title')}
        </span>
        <span className={styles.preview} dir="auto">{quotePreview(t, shown)}</span>
      </button>
      <IconButton icon="pushPinOff" label={t('pinned.unpin')} onClick={() => onUnpin(shown.id)} />
    </div>
  );
};
