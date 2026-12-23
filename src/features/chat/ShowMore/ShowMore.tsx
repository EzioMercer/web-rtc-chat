import { useT } from '../../../hooks/useT.ts';
import styles from './ShowMore.module.css';

type Props = {
  onShow: () => void;
};

// Shows the rest of something cut short in a bubble: a long text, a long file name. Only that: a tap elsewhere on the
// bubble opens its menu, and a tap on a file's name opens the file.
export const ShowMore = ({ onShow }: Props) => {
  const t = useT();

  return (
    <button
      className={styles.more}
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
