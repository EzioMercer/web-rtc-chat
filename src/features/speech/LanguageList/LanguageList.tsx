import { useEffect, useRef, useState } from 'react';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { errorMessage } from '../../../store/thunks/app/errorMessage.ts';
import { loadSpeechList } from '../../../store/thunks/speech/loadSpeechList.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { Spinner } from '../../../ui/Spinner/Spinner.tsx';
import { Status } from '../../../ui/Status/Status.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import type { TextRef } from '../../../core/i18n/types.ts';
import { cx } from '../../../utils/cx.ts';
import styles from './LanguageList.module.css';
import { type ShownLanguage, shownLanguages } from './shownLanguages.ts';

type Props = {
  // The one chosen now.
  current?: string;
  // Only those that can still be downloaded.
  onlyMissing?: boolean;
  onChoose: (language: ShownLanguage) => void;
};

// The languages speech can be written out in, as the page they come from has them now, with a field that finds one by
// its name: first those on this device, then the others with what each takes.
export const LanguageList = ({ current, onlyMissing = false, onChoose }: Props) => {
  const t = useT();
  const format = useFormat();
  const dispatch = useAppDispatch();
  const { list, here } = useAppSelector(state => state.speech);
  const [typed, setTyped] = useState('');
  const [failed, setFailed] = useState<TextRef | null>(null);
  const currentRef = useRef<HTMLButtonElement>(null);
  const languages = shownLanguages(list?.models ?? [], new Set(Object.keys(here ?? {})), format.language, typed);
  const groups = [
    { title: t('language.onDevice'), languages: onlyMissing ? [] : languages.filter(one => one.here) },
    { title: t('language.download'), languages: languages.filter(one => !one.here) },
  ];

  useEffect(() => {
    dispatch(loadSpeechList()).catch((err: unknown) => setFailed(errorMessage(err, 'speech.down')));
  }, [dispatch]);

  return (
    <>
      <TextField
        label={t('speech.findLanguage')}
        value={typed}
        onChange={setTyped}
      />
      {!list && !failed && <Spinner label={t('language.downloading')} />}
      {groups.filter(group => group.languages.length > 0).map(group => (
        <section key={group.title} className={styles.group}>
          <h3>{group.title}</h3>
          <ul>
            {group.languages.map(language => (
              <li key={language.code}>
                <button
                  ref={language.code === current ? currentRef : undefined}
                  className={cx(styles.language, language.code === current && styles.current)}
                  type="button"
                  aria-current={language.code === current || undefined}
                  onClick={() => onChoose(language)}
                >
                  <span className={styles.name}>{language.name}</span>
                  {language.code === current && <Icon name="check" />}
                  {!language.here && (
                    <span className={styles.size}>
                      {format.bytes(language.model.size)}
                      <Icon name="download" size={18} />
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Status className={styles.none}>
        {failed && !list ? t(failed) : list && !languages.length && t('search.none')}
      </Status>
    </>
  );
};
