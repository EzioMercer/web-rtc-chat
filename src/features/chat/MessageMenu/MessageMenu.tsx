import { cx } from '../../../utils/cx.ts';
import { MessageAction } from './MessageAction.ts';
import styles from './MessageMenu.module.css';
import { useT } from '../../../hooks/useT.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { Menu } from '../../../ui/Menu/Menu.tsx';
import { MenuItem } from '../../../ui/Menu/MenuItem.tsx';
import { QUICK_REACTIONS } from '../config.ts';

type Props = {
  // The message on the screen, and where it was pressed (see Menu).
  anchor: () => HTMLElement | null;
  at?: { x: number; y: number };
  // What it offers, in order; Copy copies `text`.
  actions: MessageAction[];
  text: string | null;
  // Opens on the right for our messages, on the left for theirs.
  mine: boolean;
  // Our reaction now ('' for none) where the message can get one (see canReact); null where it can't.
  reaction: string | null;
  // Our reaction chosen ('' takes it away); the + for any other emoji (see ReactionDialog).
  onReact: (emoji: string) => void;
  onMoreReactions: () => void;
  onClose: () => void;
  // Any action but Copy, which the menu does itself.
  onAction: (action: MessageAction) => void;
};

const LABELS: Record<MessageAction, PlainKey> = {
  [MessageAction.Reply]: 'menu.reply',
  [MessageAction.Edit]: 'menu.edit',
  [MessageAction.Copy]: 'menu.copy',
  [MessageAction.DontSend]: 'menu.dontSend',
  [MessageAction.SendAgain]: 'menu.sendAgain',
  [MessageAction.Delete]: 'menu.delete',
  [MessageAction.Open]: 'menu.open',
  [MessageAction.Download]: 'menu.download',
  [MessageAction.Forward]: 'menu.forward',
  [MessageAction.Select]: 'menu.select',
  [MessageAction.Pin]: 'menu.pin',
  [MessageAction.Unpin]: 'menu.unpin',
  [MessageAction.PinEveryone]: 'menu.pinEveryone',
  [MessageAction.ShowText]: 'speech.show',
  [MessageAction.RemoveText]: 'speech.remove',
  [MessageAction.RemoveCaptions]: 'speech.removeCaptions',
};

// Actions for one message, opened by tapping it (beside the file, for files; holding it, for voice and video
// messages and locations), with the quick reactions above them: ours stands out, and choosing it again takes it away.
export const MessageMenu = ({
  anchor,
  at,
  actions,
  text,
  mine,
  reaction,
  onReact,
  onMoreReactions,
  onClose,
  onAction,
}: Props) => {
  const t = useT();

  const choose = async (action: MessageAction) => {
    onClose();

    if (action === MessageAction.Copy) {
      await navigator.clipboard.writeText(text ?? '').catch(() => undefined);
    } else {
      onAction(action);
    }
  };

  return (
    <Menu label={t('chat.options')} anchor={anchor} at={at} end={mine} onClose={onClose}>
      {reaction !== null && (
        <div className={styles.reactions} role="group" aria-label={t('reactions.label')}>
          {QUICK_REACTIONS.map(emoji => (
            <button
              key={emoji}
              className={cx(styles.reaction, emoji === reaction && styles.chosen)}
              type="button"
              role="menuitemradio"
              aria-checked={emoji === reaction}
              tabIndex={-1}
              onClick={() => {
                onClose();
                onReact(emoji === reaction ? '' : emoji);
              }}
            >
              {emoji}
            </button>
          ))}
          <button
            className={styles.reaction}
            type="button"
            role="menuitem"
            tabIndex={-1}
            title={t('reactions.more')}
            aria-label={t('reactions.more')}
            onClick={() => {
              onClose();
              onMoreReactions();
            }}
          >
            <Icon name="plus" size={18} />
          </button>
        </div>
      )}
      {actions.map(action => (
        <MenuItem key={action} danger={action === MessageAction.Delete} onPick={() => void choose(action)}>
          {t(LABELS[action])}
        </MenuItem>
      ))}
    </Menu>
  );
};
