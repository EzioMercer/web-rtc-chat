import { ENGLISH, LANGUAGES } from '../../../core/i18n/languageFiles.ts';
import { languageName } from '../../../core/i18n/languageName.ts';
import { pickLanguage } from '../../../core/i18n/pickLanguage.ts';
import { useT } from '../../../hooks/useT.ts';
import { deleteLanguage } from '../../../store/thunks/app/deleteLanguage.ts';
import { setLanguage } from '../../../store/thunks/app/setLanguage.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import styles from './LanguageDialog.module.css';
import { LanguageRow } from './LanguageRow.tsx';

type Props = {
  onClose: () => void;
  // Opened from Settings: back to it.
  onBack?: () => void;
};

// The app's languages in two groups, so the list says what a tap does: those on this device switch at once (and can
// be removed, except English, built in, and the one shown); the others are downloaded first, while the app goes on
// in the language shown. Each by its own name, with its name in the language shown under it. First, the device's.
export const LanguageDialog = ({ onClose, onBack }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const { language, chosenLanguage, languages, languageLoading, languageFailed, online } = useAppSelector(
    state => state.app,
  );
  const collator = new Intl.Collator(language);

  const sorted = (codes: string[]) => codes
    .map(code => ({ code, name: languageName(code), here: languageName(code, language) }))
    .sort((a, b) => collator.compare(a.here, b.here));

  const onDevice = [ENGLISH, ...languages];
  const device = pickLanguage(navigator.languages);
  const deviceOnDevice = onDevice.includes(device);

  const choose = (code: string | null) => void dispatch(setLanguage(code));

  const row = ({ code, name, here }: { code: string; name: string; here: string }) => {
    const there = onDevice.includes(code);

    return (
      <LanguageRow
        key={code}
        name={name}
        nameHere={here === name ? undefined : here}
        lang={code}
        current={chosenLanguage === code && language === code}
        toDownload={!there}
        loading={languageLoading === code}
        failed={languageFailed === code}
        disabled={!there && !online}
        onChoose={() => choose(code)}
        onDelete={there && code !== ENGLISH && code !== language
          ? () => void dispatch(deleteLanguage(code))
          : undefined}
      />
    );
  };

  return (
    <Dialog title={t('language.label')} onClose={onClose} onBack={onBack}>
      <section className={styles.group}>
        <h3>{t('language.onDevice')}</h3>
        <ul className={styles.list}>
          <LanguageRow
            name={t('language.device', { language: languageName(device) })}
            current={chosenLanguage === null}
            toDownload={!deviceOnDevice}
            loading={chosenLanguage !== null && languageLoading === device}
            failed={chosenLanguage !== null && languageFailed === device}
            disabled={!deviceOnDevice && !online}
            onChoose={() => choose(null)}
          />
          {sorted(onDevice).map(row)}
        </ul>
      </section>
      {onDevice.length < LANGUAGES.length && (
        <section className={styles.group}>
          <h3>{t('language.download')}</h3>
          {!online && <p className={styles.note}>{t('language.needsInternet')}</p>}
          <ul className={styles.list}>
            {sorted(LANGUAGES.filter(code => !onDevice.includes(code))).map(row)}
          </ul>
        </section>
      )}
    </Dialog>
  );
};
