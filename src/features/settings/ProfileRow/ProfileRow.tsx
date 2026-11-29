import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './ProfileRow.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  onOpen: () => void;
};

// The first row of Settings: what our contacts see of us, opened in its own window.
export const ProfileRow = ({ onOpen }: Props) => {
  const t = useT();

  return (
    <button className={styles.row} type="button" onClick={onOpen}>
      <span className={styles.title}>{t('profile.title')}</span>
      <Icon name="chevronRight" />
    </button>
  );
};
