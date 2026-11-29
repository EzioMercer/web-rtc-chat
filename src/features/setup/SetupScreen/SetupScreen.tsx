import { useState } from 'react';
import { setupIdentity } from '../../../store/thunks/app/setupIdentity.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { ImportDialog } from '../../backup/ImportDialog/ImportDialog.tsx';
import { LegalDialog } from '../../settings/LegalDialog/LegalDialog.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { LanguageDialog } from '../../../ui/LanguageDialog/LanguageDialog.tsx';
import { languageName } from '../../../core/i18n/languageName.ts';
import { Logo } from '../../../ui/Logo/Logo.tsx';
import { ProtectionPicker } from '../ProtectionPicker/ProtectionPicker.tsx';
import styles from './SetupScreen.module.css';
import { useT } from '../../../hooks/useT.ts';
import { Rich } from '../../../ui/Rich/Rich.tsx';

// First launch: no account, just choose how this device protects your new identity.
export const SetupScreen = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const { busy, error, language } = useAppSelector(state => state.app);
  const [legal, setLegal] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [choosingLanguage, setChoosingLanguage] = useState(false);

  return (
    <section className={styles.screen}>
      {/* First, for someone who can't read the language shown. */}
      <button
        className={styles.language}
        type="button"
        aria-label={`${t('language.label')}: ${languageName(language)}`}
        onClick={() => setChoosingLanguage(true)}
      >
        <Icon name="globe" size={18} />
        <span>{languageName(language)}</span>
        <Icon name="chevronDown" size={16} />
      </button>
      {choosingLanguage && <LanguageDialog onClose={() => setChoosingLanguage(false)} />}
      <h1 className={styles.title}>
        <Logo size={56} />
        P2P Chat
      </h1>
      <p className={styles.lead}>{t('setup.lead')}</p>
      <ProtectionPicker
        submitLabel={t('setup.create')}
        busy={busy}
        error={error}
        onSubmit={choice => dispatch(setupIdentity(choice))}
      />
      <p className={styles.legal}>
        <Rich
          text={t('setup.legal')}
          parts={{
            link: (
              <button type="button" className={styles.legalLink} onClick={() => setLegal(true)}>
                {t('setup.legal.link')}
              </button>
            ),
          }}
        />
      </p>
      <button type="button" className={styles.restore} onClick={() => setRestoring(true)}>
        {t('setup.restore')}
      </button>
      {legal && <LegalDialog onClose={() => setLegal(false)} />}
      {restoring && <ImportDialog fresh onClose={() => setRestoring(false)} />}
    </section>
  );
};
