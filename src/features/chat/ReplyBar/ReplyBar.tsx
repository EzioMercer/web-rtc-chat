import type { Message, ReplyPart } from '../../../core/chat/types.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { ReplyQuote } from '../ReplyQuote/ReplyQuote.tsx';
import styles from './ReplyBar.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  chat: string;
  message: Message;
  // The words of it chosen, if only some (see SelectionReply).
  part?: ReplyPart;
  peerName: string;
  onCancel: () => void;
};

// Above the message field while our next message answers one: what it answers, and X to send a normal one instead.
export const ReplyBar = ({ chat, message, part, peerName, onCancel }: Props) => {
  const t = useT();

  return (
    <div className={styles.bar}>
      <span className={styles.icon}>
        <Icon name="reply" />
      </span>
      <div className={styles.quote}>
        <ReplyQuote chat={chat} message={message} part={part} peerName={peerName} oneLine />
      </div>
      <IconButton icon="close" label={t('chat.cancelReply')} onClick={onCancel} />
    </div>
  );
};
