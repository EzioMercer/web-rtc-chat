import type { Message, ReplyPart } from '../../../core/chat/types.ts';
import { MessageAuthor } from '../../../core/chat/types.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { cx } from '../../../utils/cx.ts';
import { quotePreview } from './quotePreview.ts';
import styles from './ReplyQuote.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // The message answered, as it is now.
  message: Message;
  peerName: string;
  // The words of it answered, if only some: shown instead of the whole message.
  part?: ReplyPart;
  // Answered before it was edited (see ReplyLinks.version): it shows as it is now, so the quote says so.
  earlier?: boolean;
  // In the reply bar: the words answered on one line too, as the message field needs the room.
  oneLine?: boolean;
  // Drawn on our own bubble's colour.
  onMine?: boolean;
  // Inside a bubble: a tap shows the message answered. In the reply bar there is nothing to tap.
  onOpen?: () => void;
};

// Who wrote the message answered and what it says, in one line each. Words of it answered get a quote mark in the
// corner, so a reply to some of a message's words is told apart from a reply to all of it, and in a bubble up to three
// lines.
export const ReplyQuote = ({ message, peerName, part, earlier, oneLine, onMine, onOpen }: Props) => {
  const t = useT();
  const body = (
    <>
      <span className={styles.author}>
        {message.from === MessageAuthor.Me ? t('quote.you') : peerName}
        {earlier && <span className={styles.earlier}>{t('quote.earlier')}</span>}
      </span>
      {part
        ? <span className={oneLine ? styles.preview : styles.part} dir="auto">{part.text}</span>
        : <span className={styles.preview}>{quotePreview(t, message)}</span>}
      {part && (
        <span className={styles.mark} aria-hidden="true">
          <Icon name="quote" size={18} />
        </span>
      )}
    </>
  );
  const className = cx(styles.quote, part && styles.withPart, onMine && styles.onMine);

  if (!onOpen) {
    return <div className={className}>{body}</div>;
  }

  return (
    <button
      className={cx(className, styles.button)}
      type="button"
      // Holding it, a swipe or the right button still work as on the rest of the bubble; a tap is the quote's.
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
    >
      {body}
    </button>
  );
};
