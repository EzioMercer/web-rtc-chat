import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './OtherTabScreen.module.css';
import { useT } from '../../../hooks/useT.ts';

// Shown while the app runs in another tab. It opens here by itself once that tab is closed.
export const OtherTabScreen = () => {
  const t = useT();

  return (
    <section className={styles.screen}>
      <span className={styles.icon}><Icon name="lock" size={32} /></span>
      <h1 className={styles.title}>{t('otherTab.title')}</h1>
      <p className={styles.text}>{t('otherTab.text')}</p>
    </section>
  );
};
