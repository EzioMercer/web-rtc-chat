import { useT } from '../../../hooks/useT.ts';
import { cx } from '../../../utils/cx.ts';
import styles from './ShowMore.module.css';

type Props = {
  // On our own bubble, whose colour the accent doesn't stand out on.
  mine: boolean;
  onShow: () => void;
};

// Shows the rest of something cut short in a bubble: a long text, a long file name. Only that: a tap elsewhere on the
// bubble opens its menu, and a tap on a file's name opens the file.
export const ShowMore = ({ mine, onShow }: Props) => {
  const t = useT();

  return (
    <button
      className={cx(styles.more, mine && styles.onMine)}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onShow();
      }}
    >
      {t('chat.showMore')}
    </button>
  );
};
