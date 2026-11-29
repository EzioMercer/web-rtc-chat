import { Button } from '../../../ui/Button/Button.tsx';
import styles from './SafetyPanel.module.css';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import type { SafetyEmoji } from '../../../core/crypto/types.ts';
import { INVITE_CODE_LENGTH } from '../../../core/signaling/config.ts';
import { useT } from '../../../hooks/useT.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';

type Props = {
  code: SafetyEmoji[] | null;
  verified?: boolean;
  onVerify?: () => void;
  onUnverify?: () => void;
};

// The safety code and what to do with it.
export const SafetyPanel = ({ code, verified, onVerify, onUnverify }: Props) => {
  const t = useT();

  return (
    <div className={styles.panel}>
      <ol className={styles.code} aria-label={t('safety.label')}>
        {(code ?? Array<null>(INVITE_CODE_LENGTH).fill(null)).map((item, i) => (
          <li key={i} className={styles.item}>
            <span className={styles.emoji} aria-hidden="true">{item?.emoji ?? '…'}</span>
            {/* Its word in the language shown, to say it aloud. */}
            <span className={styles.name}>{item ? t(`emoji.${item.name}` as PlainKey) : ' '}</span>
          </li>
        ))}
      </ol>
      <p className={styles.text}>{t('safety.text')}</p>
      {onVerify && !verified && <Button onClick={onVerify}>{t('safety.verify')}</Button>}
      {onUnverify && verified && (
        <Button variant={ButtonVariant.Secondary} onClick={onUnverify}>{t('safety.unverify')}</Button>
      )}
    </div>
  );
};
