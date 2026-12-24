import { Icon } from '../../../ui/Icon/Icon.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { Spinner } from '../../../ui/Spinner/Spinner.tsx';
import { cx } from '../../../utils/cx.ts';
import { useT } from '../../../hooks/useT.ts';
import styles from './LanguageDialog.module.css';

type Props = {
  // The row's name, in its own language, and its name in the language shown (when different).
  name: string;
  nameHere?: string;
  // The language the name is written in, so it is read (and drawn) right.
  lang?: string;
  current: boolean;
  // Not on this device: choosing it downloads it first.
  toDownload: boolean;
  loading: boolean;
  failed: boolean;
  disabled: boolean;
  onChoose: () => void;
  // Removes it from this device; absent for English and the language shown.
  onDelete?: () => void;
};

// One language in the list: tap it to switch (after downloading it, if needed). The right side says what a tap does
// or did: a check for the one shown, a download arrow, a spinner while it downloads.
export const LanguageRow = (props: Props) => {
  const { name, nameHere, lang, current, toDownload, loading, failed, disabled, onChoose, onDelete } = props;
  const t = useT();

  return (
    <li className={styles.row}>
      <button
        className={cx(styles.choose, current && styles.current)}
        type="button"
        aria-current={current || undefined}
        aria-busy={loading || undefined}
        disabled={disabled}
        onClick={onChoose}
      >
        <span className={styles.names}>
          <span lang={lang}>{name}</span>
          {nameHere && <span className={styles.nameHere}>{nameHere}</span>}
          {failed && <span className={styles.failed} role="alert">{t('language.failed')}</span>}
        </span>
        {loading && <Spinner label={t('language.downloading')} />}
        {!loading && current && <Icon name="check" />}
        {!loading && !current && toDownload && <Icon name="download" />}
      </button>
      {onDelete && (
        <IconButton icon="trash" label={t('language.delete', { language: nameHere ?? name })} onClick={onDelete} />
      )}
    </li>
  );
};
