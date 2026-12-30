import type { Message, ReplyPart } from '../../../core/chat/types.ts';
import { MessageAuthor } from '../../../core/chat/types.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { cx } from '../../../utils/cx.ts';
import { QuoteTime } from '../QuoteTime/QuoteTime.tsx';
import { quotedPart } from './quotedPart.ts';
import { quotePreview } from './quotePreview.ts';
import styles from './ReplyQuote.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  chat: string;
  // The message answered, as it is now.
  message: Message;
  peerName: string;
  // The words of it answered, if only some: shown instead of the whole message.
  part?: ReplyPart;
  // Answered before it was edited (see ReplyLinks.version): it shows as it is now, so the quote says so.
  earlier?: boolean;
  // In the reply bar: the words answered on one line too, as the message field needs the room.
  oneLine?: boolean;
  // Inside a bubble: a tap shows the message answered. In the reply bar there is nothing to tap.
  onOpen?: () => void;
};

// Who wrote the message answered and what it says, in one line each. Words of it answered get a quote mark in the
// corner, so a reply to some of a message's words is told apart from a reply to all of it, and in a bubble up to three
// lines. A part of a sound says when it is, and what is said then if this device has it as text (see quotedPart).
export const ReplyQuote = ({ chat, message, peerName, part, earlier, oneLine, onOpen }: Props) => {
  const t = useT();
  const { words, sound } = quotedPart(message, part);
  // Of written words: a time says by itself that it is only a part.
  const isWords = part !== undefined && !sound;
  const time = sound && <QuoteTime chat={chat} {...sound} />;
  const body = (
    <>
      <span className={styles.author}>
        {message.from === MessageAuthor.Me ? t('quote.you') : peerName}
        {earlier && ' '}
        {earlier && <span className={styles.earlier}>{t('quote.earlier')}</span>}
        {words !== undefined && time && <span className={styles.when}>{time}</span>}
      </span>
      {' '}
      {words !== undefined
        ? <span className={oneLine ? styles.preview : styles.part} dir="auto">{words}</span>
        : <span className={styles.preview}>{time ?? quotePreview(t, message)}</span>}
      {isWords && (
        <span className={styles.mark} aria-hidden="true">
          <Icon name="quote" size={18} />
        </span>
      )}
    </>
  );
  const className = cx(styles.quote, isWords && styles.withPart);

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
