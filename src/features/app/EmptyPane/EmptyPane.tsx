import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './EmptyPane.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  hasContacts: boolean;
};

export const EmptyPane = ({ hasContacts }: Props) => {
  const t = useT();

  return (
    <div className={styles.empty}>
      <Icon name="chat" size={40} />
      <p>{t(hasContacts ? 'empty.choose' : 'empty.first')}</p>
    </div>
  );
};
