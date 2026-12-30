import { languageName } from '../../../core/i18n/languageName.ts';
import { modelFor } from '../../../core/speech/modelFor.ts';
import { WriteOut } from '../../../core/settings/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { writingPaused } from '../../../store/speech/speechSlice.ts';
import { getSpeechLanguage } from '../../../store/thunks/speech/getSpeechLanguage.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { useSpeechProgress } from '../../speech/useSpeechProgress.ts';
import dialog from '../SettingsDialog/SettingsDialog.module.css';
import styles from './SpeechDialog.module.css';

type Props = {
  onFailed: (err: unknown) => void;
};

// How far the writing out by itself is, with a pause, and the languages it lacks, each with its download.
export const WritingSection = ({ onFailed }: Props) => {
  const t = useT();
  const format = useFormat();
  const dispatch = useAppDispatch();
  const { writeOut } = useAppSelector(state => state.settings.speech);
  const { paused, list, downloads } = useAppSelector(state => state.speech);
  const progress = useSpeechProgress(writeOut !== WriteOut.Voice);

  if (!progress?.all) {
    return null;
  }

  const { all, done, missing } = progress;
  const waiting = Object.values(missing).reduce((sum, count) => sum + count, 0);
  const goesOn = writeOut !== WriteOut.Off && done + waiting < all;

  return (
    <section className={dialog.section}>
      <h3 id="speech-progress">{t('speech.progress', { done: format.number(done), all: format.number(all) })}</h3>
      <div
        className={styles.track}
        role="progressbar"
        aria-labelledby="speech-progress"
        aria-valuemin={0}
        aria-valuemax={all}
        aria-valuenow={done}
      >
        <div className={styles.bar} style={{ width: `${(done / all) * 100}%` }} />
      </div>
      {goesOn && (
        <div>
          <Button variant={ButtonVariant.Secondary} onClick={() => dispatch(writingPaused(!paused))}>
            {t(paused ? 'speech.goOn' : 'speech.pause')}
          </Button>
        </div>
      )}
      {Object.entries(missing).map(([code, count]) => {
        const model = modelFor(code, list?.models ?? [], new Set());
        const language = languageName(code, format.language);

        return (
          <div key={code} className={styles.missing}>
            <p>{t('speech.inLanguage', { count: format.number(count), language })}</p>
            {model && (
              <Button
                variant={ButtonVariant.Secondary}
                disabled={model.name in downloads}
                onClick={() => {
                  dispatch(getSpeechLanguage(model.name)).catch(onFailed);
                }}
              >
                {t('speech.get', { size: { bytes: model.size } })}
              </Button>
            )}
          </div>
        );
      })}
    </section>
  );
};
