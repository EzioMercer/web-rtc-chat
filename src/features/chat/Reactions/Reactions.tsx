import type { Reactions as MessageReactions } from '../../../core/chat/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { cx } from '../../../utils/cx.ts';
import styles from './Reactions.module.css';

type Props = {
  reactions: MessageReactions;
  // Ours changed to `emoji` ('' takes it away); missing where we can't react (a blocked contact): then they are only
  // shown.
  onReact?: (emoji: string) => void;
};

type Chip = {
  emoji: string;
  count: number;
  mine: boolean;
};

// Each emoji once, with how many of us chose it: theirs, then ours.
const chipsOf = ({ mine, theirs }: MessageReactions): Chip[] => {
  if (mine && mine === theirs) {
    return [{ emoji: mine, count: 2, mine: true }];
  }

  return [
    ...(theirs ? [{ emoji: theirs, count: 1, mine: false }] : []),
    ...(mine ? [{ emoji: mine, count: 1, mine: true }] : []),
  ];
};

// The reactions under a message's content, each a small chip: ours stands out. A tap on ours takes it away, a tap on
// theirs reacts with the same.
export const Reactions = ({ reactions, onReact }: Props) => {
  const t = useT();
  const format = useFormat();
  const chips = chipsOf(reactions);

  if (!chips.length) {
    return null;
  }

  return (
    <span
      className={styles.reactions}
      role="group"
      // With the emojis: a message is read with this name in it, not with what is inside.
      aria-label={`${t('reactions.label')} ${chips.map(({ emoji }) => emoji).join(' ')}`}
    >
      {chips.map(chip => (
        <button
          key={chip.emoji}
          type="button"
          className={cx(styles.chip, chip.mine && styles.mine)}
          disabled={!onReact}
          aria-pressed={chip.mine}
          title={onReact ? t(chip.mine ? 'reactions.remove' : 'reactions.same') : undefined}
          onPointerDown={e => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onReact?.(chip.mine ? '' : chip.emoji);
          }}
        >
          <span className={styles.emoji}>{chip.emoji}</span>
          {chip.count > 1 && <span className={styles.count}>{format.number(chip.count)}</span>}
        </button>
      ))}
    </span>
  );
};
