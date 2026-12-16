import { Icon } from '../../../ui/Icon/Icon.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import styles from './EditBar.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // The message's words as they are now (its text or caption), on one line.
  text: string;
  onCancel: () => void;
};

// Above the message field while one of our messages is edited, in the reply bar's place: what is edited, and X to
// leave it as it is (see Editing).
export const EditBar = ({ text, onCancel }: Props) => {
  const t = useT();

  return (
    <div className={styles.bar}>
      <span className={styles.icon}>
        <Icon name="edit" />
      </span>
      <div className={styles.quote}>
        <span className={styles.title}>{t('chat.editing')}</span>
        <span className={styles.text} dir="auto">{text}</span>
      </div>
      <IconButton icon="close" label={t('chat.cancelEdit')} onClick={onCancel} />
    </div>
  );
};
