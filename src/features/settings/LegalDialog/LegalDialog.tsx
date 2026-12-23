import { useState } from 'react';
import { ENGLISH } from '../../../core/i18n/languageFiles.ts';
import { translate } from '../../../core/i18n/translate.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { LEGAL } from './LEGAL.ts';
import styles from './LegalDialog.module.css';

type Props = {
  onClose: () => void;
  // Opened in place of Settings: back to it.
  onBack?: () => void;
};

// The English text applies; in another language it is a translation, said at the top, with the original a tap away.
export const LegalDialog = ({ onClose, onBack }: Props) => {
  const t = useT();
  const language = useAppSelector(state => state.app.language);
  const [original, setOriginal] = useState(false);
  const translated = language !== ENGLISH;
  const english = original || !translated;

  const text = (key: PlainKey) => (english ? translate(ENGLISH, key) : t(key));

  return (
    <Dialog title={t('legal.title')} onClose={onClose} onBack={onBack}>
      {translated && (
        <p className={styles.translated}>
          {t('legal.translated')}
          {' '}
          <button className={styles.toggle} type="button" onClick={() => setOriginal(!original)}>
            {t(original ? 'legal.showTranslation' : 'legal.showOriginal')}
          </button>
        </p>
      )}
      {/* The original keeps its own language and direction, so it is read out and laid out as English. */}
      <div
        className={styles.text}
        // Nothing in it to stop at, so it takes the focus itself: the keyboard scrolls what the focus is in.
        tabIndex={0}
        role="group"
        aria-label={t('legal.title')}
        lang={english ? ENGLISH : undefined}
        dir={english ? 'ltr' : undefined}
      >
        {LEGAL.map(section => (
          <section key={section.title} className={styles.section}>
            <h3>{text(section.title)}</h3>
            {section.paragraphs.map(key => <p key={key}>{text(key)}</p>)}
            {section.list && (
              <ul>
                {section.list.map(key => <li key={key}>{text(key)}</li>)}
              </ul>
            )}
            {section.after?.map(key => <p key={key}>{text(key)}</p>)}
          </section>
        ))}
      </div>
    </Dialog>
  );
};
