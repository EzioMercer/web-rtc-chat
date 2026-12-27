import { Hidden } from '../../../ui/Hidden/Hidden.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './SnoozeMark.module.css';

type Props = {
  // Until when it is snoozed (see useSnoozeText).
  text: string;
  // Of its words: for whoever they describe (aria-describedby).
  id: string;
};

// Beside a snoozed chat's name in the list.
export const SnoozeMark = ({ text, id }: Props) => (
  <span className={styles.mark} title={text}>
    <Icon name="bellOff" size={16} />
    <Hidden id={id}>{text}</Hidden>
  </span>
);
