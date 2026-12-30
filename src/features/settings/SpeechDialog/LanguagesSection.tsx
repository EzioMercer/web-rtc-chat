import { languageName } from '../../../core/i18n/languageName.ts';
import { HELPER_FILES } from '../../../core/speech/config.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { deleteSpeechLanguage } from '../../../store/thunks/speech/deleteSpeechLanguage.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import dialog from '../SettingsDialog/SettingsDialog.module.css';
import styles from './SpeechDialog.module.css';

type Props = {
  onAdd: () => void;
  onFailed: (err: unknown) => void;
};

// The languages on this device and those coming, by file (some have several), each with its size and a way to delete
// or stop it, and a way to get more.
export const LanguagesSection = ({ onAdd, onFailed }: Props) => {
  const t = useT();
  const format = useFormat();
  const dispatch = useAppDispatch();
  const { here, list, downloads } = useAppSelector(state => state.speech);
  const names = [...new Set([...Object.keys(here ?? {}), ...Object.keys(downloads)])]
    .filter(name => !HELPER_FILES.includes(name));

  const rows = names.map((name) => {
    const languages = list?.models.find(model => model.name === name)?.languages ?? [];

    return {
      name,
      title: languages.map(code => languageName(code, format.language)).join(', ') || name,
      part: downloads[name],
      size: here?.[name],
    };
  });

  return (
    <section className={dialog.section}>
      <h3>{t('speech.languages')}</h3>
      {rows.length > 0 && (
        <ul className={styles.languages}>
          {rows.map(({ name, title, part, size }) => (
            <li key={name}>
              <span className={styles.name}>
                {title}
                <span className={styles.size}>
                  {part === undefined
                    ? size !== undefined && format.bytes(size)
                    : t('speech.downloading', { percent: Math.round(part * 100) })}
                </span>
              </span>
              <IconButton
                icon={part === undefined ? 'trash' : 'close'}
                label={part === undefined
                  ? t('language.delete', { language: title })
                  : t('speech.stopDownload', { language: title })}
                onClick={() => {
                  dispatch(deleteSpeechLanguage(name)).catch(onFailed);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <p>{t('speech.languagesText')}</p>
      <div>
        <Button variant={ButtonVariant.Secondary} onClick={onAdd}>{t('speech.addLanguage')}</Button>
      </div>
      <p>{t('speech.privacy')}</p>
    </section>
  );
};
