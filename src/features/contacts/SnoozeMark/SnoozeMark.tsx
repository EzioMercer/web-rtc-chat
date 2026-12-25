import { NO_END } from '../../../core/contacts/config.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { useToday } from '../../../hooks/useToday.ts';
import { Hidden } from '../../../ui/Hidden/Hidden.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './SnoozeMark.module.css';

type Props = {
  // Contact.snoozedUntil.
  until: number;
  // Of its words, which say until when: for whoever they describe (aria-describedby).
  id: string;
};

// Beside a snoozed chat's name in the list: until when, a time with its day unless that is today.
export const SnoozeMark = ({ until, id }: Props) => {
  const t = useT();
  const format = useFormat();
  const today = useToday();

  const text = () => {
    if (until === NO_END) {
      return t('contact.snoozed');
    }

    const time = format.time(until);

    return t('contact.snoozedUntil', {
      when: format.startOfDay(until) === today ? time : `${format.date(until, false)} ${time}`,
    });
  };

  return (
    <span className={styles.mark} title={text()}>
      <Icon name="bellOff" size={16} />
      <Hidden id={id}>{text()}</Hidden>
    </span>
  );
};
