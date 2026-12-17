import { useState, type CSSProperties } from 'react';
import type { Message } from '../../../core/chat/types.ts';
import { pinMarks } from './pinMarks.ts';
import { quotePreview } from '../ReplyQuote/quotePreview.ts';
import styles from './PinBar.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // The pinned messages, newest first (see pinnedMessages).
  messages: Message[];
  onGoTo: (id: string) => void;
};

// Under the chat's header while it has pinned messages: one at a time, the newest first, with which one of how many it
// is: a line for each, the one shown lit, in a window of at most PIN_MARKS lines that slides along the strip with it
// (pinMarks: in the middle, lines cut at the edges where there are more; flush at the strip's ends). A tap goes to it
// in the chat and the bar moves on to the next older one, after the oldest back to the newest. Unpinning is in a
// message's menu. Drawn anew when the pins change (its key), so a new one shows first.
export const PinBar = ({ messages, onGoTo }: Props) => {
  const t = useT();
  const [at, setAt] = useState(0);
  const index = at < messages.length ? at : 0;
  const shown = messages[index];
  const marks = pinMarks(index, messages.length);

  if (!shown) {
    return null;
  }

  return (
    <div className={styles.bar}>
      {messages.length > 1 && (
        <span
          className={styles.marks}
          style={{ '--shown': marks.count, '--first': marks.first } as CSSProperties}
          aria-hidden="true"
        >
          <span className={styles.strip}>
            {messages.map((message, i) => (
              <span key={message.id} className={i === index ? styles.current : undefined} />
            ))}
          </span>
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
    </div>
  );
};
