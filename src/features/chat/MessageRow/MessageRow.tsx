import { useId } from 'react';
import { canReact } from '../../../core/chat/canReact.ts';
import { fitsPart } from '../../../core/chat/fitsPart.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import { type Message, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { canReply } from '../../../store/chat/canReply.ts';
import { ChatReach } from '../../../store/contacts/ChatReach.ts';
import { Hidden } from '../../../ui/Hidden/Hidden.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { cx } from '../../../utils/cx.ts';
import { quotePreview } from '../ReplyQuote/quotePreview.ts';
import { authorOf } from './authorOf.ts';
import { isFileCard } from './isFileCard.ts';
import { MessageBubble } from './MessageBubble.tsx';
import styles from './MessageRow.module.css';
import { MessageSide } from './MessageSide.tsx';
import type { Goal, RowActs, ShownMessage } from './types.ts';
import { useRowPress } from './useRowPress.ts';

type Props = {
  convKey: string;
  message: ShownMessage;
  // The message it answers, if it is a reply and that one is loaded.
  original?: Message;
  reach: ChatReach;
  peerName: string;
  // While messages are being selected (see PickBar), a tap on the line ticks or unticks its message, and nothing else:
  // no menu, reply, swipe, playing or opening.
  picking: boolean;
  ticked: boolean;
  menuOpen: boolean;
  // Just gone to: it stands out for a moment, or the words of it do, if they are still there.
  gone: Goal | null;
  acts: RowActs;
};

// One message's line in the chat. A list draws hundreds of them, so everything given to it is either simple or the same
// object until it really changes: a line whose own things didn't change is not drawn again when another's do.
export const MessageRow = ({
  convKey,
  message,
  original,
  reach,
  peerName,
  picking,
  ticked,
  menuOpen,
  gone,
  acts,
}: Props) => {
  const t = useT();
  // For ids on the page: a message's own can hold anything (theirs come from the other side).
  const nameId = useId();
  const { id } = message;
  const answerable = reach !== ChatReach.Closed && !picking && canReply(message);
  const reactable = reach === ChatReach.Everyone && !picking && canReact(message);
  const { ref, swipe, row, bubble } = useRowPress({ message, answerable, reactable, picking, acts });
  const lit = gone?.part && fitsPart(textOf(message), gone.part) ? gone.part : undefined;
  const words = message.kind === MessageKind.Text;
  const author = authorOf(t, convKey, message, peerName);

  // The message in a line: "You: Meet tomorrow at 5".
  const inShort = () => {
    const text = quotePreview(t, message);

    return author ? t('announce.message', { name: author, text }) : text;
  };

  return (
    // The whole width of the chat: a swipe can start anywhere on the message's line, also beside it, so the thumb
    // needn't reach the bubble.
    <div className={cx(styles.row, picking && styles.picking, ticked && styles.ticked)} {...row}>
      {picking && (
        <span className={styles.tick} aria-hidden="true">
          {ticked && <Icon name="check" size={14} />}
        </span>
      )}
      <div
        ref={ref}
        data-id={id}
        // Read as who wrote it, then everything in the bubble: words, reactions, when, and how far it got.
        role={picking ? 'checkbox' : 'article'}
        aria-checked={picking ? ticked : undefined}
        aria-labelledby={picking ? undefined : `${nameId}-by ${nameId}`}
        aria-label={picking ? inShort() : undefined}
        className={cx(
          styles.msg,
          styles[message.from],
          words ? styles.tappable : styles.holdable,
          isFileCard(message) && styles.tappable,
          gone && !lit && styles.flash,
          swipe && styles.swiping,
        )}
        {...bubble}
      >
        <Hidden id={`${nameId}-by`}>{author}</Hidden>
        <MessageBubble
          id={nameId}
          convKey={convKey}
          message={message}
          original={original}
          reach={reach}
          peerName={peerName}
          reactable={reactable}
          inert={picking}
          lit={lit}
          acts={acts}
        />
        {!picking && message.from !== MessageAuthor.System && (
          <MessageSide
            menuOpen={menuOpen}
            onMenu={() => acts.toggleMenu(id)}
            onReply={answerable ? () => acts.reply(id) : undefined}
          />
        )}
        {swipe && (
          <span className={cx(styles.swipeArrow, swipe.ready && styles.ready)}>
            <Icon name="reply" size={18} />
          </span>
        )}
      </div>
    </div>
  );
};
