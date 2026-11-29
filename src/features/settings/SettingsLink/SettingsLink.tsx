import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './SettingsLink.module.css';

type Props = {
  title: string;
  // What is set now, shown before the arrow (the language's name).
  value?: string;
  onOpen: () => void;
};

// A row of Settings that opens its own window (Profile info, Language): the whole row tappable.
export const SettingsLink = ({ title, value, onOpen }: Props) => (
  <button className={styles.row} type="button" onClick={onOpen}>
    <span className={styles.title}>{title}</span>
    <span className={styles.end}>
      {value && <span className={styles.value}>{value}</span>}
      <Icon name="chevronRight" />
    </span>
  </button>
);
