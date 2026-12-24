import { useT } from '../../../hooks/useT.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './MessageRow.module.css';

type Props = {
  menuOpen: boolean;
  onMenu: () => void;
  // Missing where it can't be answered.
  onReply?: () => void;
};

// Reply and the options beside the bubble while a mouse is over it or the keyboard is on the message; a phone's screen
// reader finds them too, where a long press isn't at hand.
export const MessageSide = ({ menuOpen, onMenu, onReply }: Props) => {
  const t = useT();

  return (
    <div className={styles.side} onPointerDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
      {onReply && (
        <button
          className={styles.sideButton}
          type="button"
          title={t('chat.reply')}
          aria-label={t('chat.reply')}
          onClick={onReply}
        >
          <span className={styles.sideCircle}><Icon name="reply" size={16} /></span>
        </button>
      )}
      <button
        className={styles.sideButton}
        type="button"
        title={t('chat.options')}
        aria-label={t('chat.options')}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={onMenu}
      >
        <span className={styles.sideCircle}><Icon name="more" size={16} /></span>
      </button>
    </div>
  );
};
