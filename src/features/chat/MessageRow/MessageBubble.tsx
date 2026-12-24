import { editedOf } from '../../../core/chat/editedOf.ts';
import { type Message, MessageAuthor, MessageKind, type ReplyPart } from '../../../core/chat/types.ts';
import { useT } from '../../../hooks/useT.ts';
import type { ChatReach } from '../../../store/contacts/ChatReach.ts';
import { ErrorBoundary } from '../../../ui/ErrorBoundary/ErrorBoundary.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { MessageMeta } from '../../../ui/MessageMeta/MessageMeta.tsx';
import { cx } from '../../../utils/cx.ts';
import { Reactions } from '../Reactions/Reactions.tsx';
import { ReplyQuote } from '../ReplyQuote/ReplyQuote.tsx';
import { isRoundVideo } from './isRoundVideo.ts';
import { MessageContent } from './MessageContent.tsx';
import { metaFor } from './metaFor.ts';
import { MetaPlace, metaPlace } from './metaPlace.ts';
import styles from './MessageRow.module.css';
import type { RowActs, ShownMessage } from './types.ts';

type Props = {
  id: string;
  convKey: string;
  message: ShownMessage;
  // The message it answers, if it is a reply and that one is loaded.
  original?: Message;
  reach: ChatReach;
  peerName: string;
  // Whether it can get our reaction.
  reactable: boolean;
  // While messages are selected, the whole message is one box to tick: nothing in it can be used.
  inert: boolean;
  lit?: ReplyPart;
  acts: RowActs;
};

// A message's bubble: the quote of what it answers, what it says, its reactions, its time and where it is.
export const MessageBubble = ({
  id,
  convKey,
  message,
  original,
  reach,
  peerName,
  reactable,
  inert,
  lit,
  acts,
}: Props) => {
  const t = useT();
  const round = isRoundVideo(message);
  const place = metaPlace(message);
  const meta = metaFor(message, reach);
  // The room for the time in the corner, at the end of the reactions when there are any, else of the words.
  const room = place === MetaPlace.Corner && (
    <span className={styles.room} aria-hidden="true">
      <MessageMeta {...meta} />
    </span>
  );

  return (
    <div
      id={id}
      inert={inert}
      className={cx(
        styles.bubble,
        round ? styles.bare : message.from === MessageAuthor.Me && styles.mine,
        message.kind === MessageKind.Location && styles.card,
      )}
    >
      {original && (
        <ReplyQuote
          message={original}
          peerName={peerName}
          part={message.part}
          earlier={!message.part && (message.version ?? 0) < editedOf(original)}
          onOpen={() => acts.goTo(original.id, message.part)}
        />
      )}
      {message.forwarded && (
        <div className={styles.forwarded}>
          <Icon name="forward" size={14} />
          {t('chat.forwarded')}
        </div>
      )}
      {/* One message that can't be drawn takes only its own place, not the whole chat's. */}
      <ErrorBoundary
        of={message}
        fallback={() => (
          <i>
            {t('failed.message')}
            {!message.reactions && room}
          </i>
        )}
      >
        <MessageContent convKey={convKey} message={message} room={!message.reactions && room} lit={lit} />
      </ErrorBoundary>
      {message.reactions && (
        <div className={cx(styles.reactionLine, round && styles.bareReactions)}>
          <Reactions
            reactions={message.reactions}
            onReact={reactable ? emoji => acts.react(message.id, emoji) : undefined}
          />
          {room}
        </div>
      )}
      {place === MetaPlace.Corner && <MessageMeta {...meta} className={styles.corner} />}
      {place === MetaPlace.Line && (
        <div className={styles.metaLine}>
          <MessageMeta {...meta} overlay={round} />
        </div>
      )}
    </div>
  );
};
