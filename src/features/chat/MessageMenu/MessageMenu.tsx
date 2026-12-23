import { type MouseEvent, useEffect, useRef } from 'react';
import { cx } from '../../../utils/cx.ts';
import { MessageAction } from './MessageAction.ts';
import styles from './MessageMenu.module.css';
import { useT } from '../../../hooks/useT.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { MENU_SETTLE_MS, QUICK_REACTIONS } from '../config.ts';

type Props = {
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
  // A tap that was meant for the message (see MENU_SETTLE_MS).
  onEarlyTap: (e: MouseEvent) => void;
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
};

// Actions for one message, opened by tapping it (beside the file, for files; holding it, for voice and video
// messages and locations), with the quick reactions above them: ours stands out, and choosing it again takes it away.
export const MessageMenu = ({
  actions,
  text,
  mine,
  reaction,
  onReact,
  onMoreReactions,
  onClose,
  onEarlyTap,
  onAction,
}: Props) => {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const openedAt = useRef(0);
  const early = useRef(false);

  // Keep it in view when the message is at the bottom of the list.
  useEffect(() => {
    openedAt.current = performance.now();
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  // Tapping anywhere else, or Escape, closes it. (Tapping the message itself closes it there.)
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.parentElement?.contains(e.target as Node)) {
        onClose();
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const choose = async (action: MessageAction) => {
    onClose();

    if (action === MessageAction.Copy) {
      await navigator.clipboard.writeText(text ?? '').catch(() => undefined);
    } else {
      onAction(action);
    }
  };

  return (
    <div
      ref={ref}
      className={cx(styles.menu, mine ? styles.right : styles.left)}
      role="menu"
      onPointerDownCapture={(e) => {
        early.current = e.pointerType === 'touch' && e.timeStamp - openedAt.current < MENU_SETTLE_MS;
      }}
      onClickCapture={(e) => {
        if (early.current) {
          early.current = false;
          e.preventDefault();
          e.stopPropagation();
          onEarlyTap(e);
        }
      }}
      onClick={e => e.stopPropagation()}
    >
      {reaction !== null && (
        <div className={styles.reactions} role="group" aria-label={t('reactions.label')}>
          {QUICK_REACTIONS.map(emoji => (
            <button
              key={emoji}
              className={cx(styles.reaction, emoji === reaction && styles.chosen)}
              type="button"
              aria-pressed={emoji === reaction}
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
      {actions.map((action, index) => (
        <button
          key={action}
          className={cx(styles.item, action === MessageAction.Delete && styles.danger)}
          type="button"
          role="menuitem"
          autoFocus={index === 0}
          onClick={() => void choose(action)}
        >
          {t(LABELS[action])}
        </button>
      ))}
    </div>
  );
};
