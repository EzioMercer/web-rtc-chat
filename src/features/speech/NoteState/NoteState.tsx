import type { ReactNode } from 'react';
import { languageName } from '../../../core/i18n/languageName.ts';
import { modelFor } from '../../../core/speech/modelFor.ts';
import type { Speech } from '../../../core/speech/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { languageAsked, workMoved } from '../../../store/speech/speechSlice.ts';
import { type NoteRef, SpeechStep, type SpeechTrouble, type SpeechWork } from '../../../store/speech/types.ts';
import { downloads } from '../../../store/thunks/speech/downloads.ts';
import { noteKey } from '../../../store/thunks/speech/noteKey.ts';
import { showText } from '../../../store/thunks/speech/showText.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { LineButton } from './LineButton.tsx';
import styles from './NoteState.module.css';

type Props = {
  note: NoteRef;
  speech?: Speech;
  work?: SpeechWork;
  trouble?: SpeechTrouble;
  // Keeps its end clear of the time in the bubble's corner.
  room: ReactNode;
};

// The line under what is said in a message: its language, quiet, which a tap changes (the text is then written again);
// or how far the writing is; or what is missing, with what can be done about it.
export const NoteState = ({ note, speech, work, trouble, room }: Props) => {
  const t = useT();
  const format = useFormat();
  const dispatch = useAppDispatch();
  const list = useAppSelector(state => state.speech.list);
  // Its files come one after another.
  const coming = useAppSelector(state => Object.values(state.speech.downloads).at(-1));

  const choose = () => dispatch(languageAsked(note));

  const nameOf = (code: string) => languageName(code, format.language);

  const other = <LineButton onClick={choose}>{t('speech.otherLanguage')}</LineButton>;

  const line = () => {
    if (work?.step === SpeechStep.Downloading) {
      return (
        <>
          {t('speech.downloading', { percent: Math.round((coming ?? 0) * 100) })}
          {' '}
          <LineButton
            onClick={() => {
              downloads.forEach(({ stop }) => stop());
              dispatch(workMoved({ key: noteKey(note), work: null }));
            }}
          >
            {t('speech.stop')}
          </LineButton>
        </>
      );
    }

    if (work?.step === SpeechStep.AfterCall) {
      return t('speech.afterCall');
    }

    if (work) {
      return t('speech.writing', { percent: Math.round(work.part * 100) });
    }

    if (trouble && 'missing' in trouble) {
      const model = modelFor(trouble.missing, list?.models ?? [], new Set());
      const language = nameOf(trouble.missing);

      return model
        ? (
            <>
              {t('speech.missing', { language })}
              {' '}
              <LineButton onClick={() => void dispatch(showText(note, { language: trouble.missing, download: true }))}>
                {t('speech.get', { size: { bytes: model.size } })}
              </LineButton>
              {' '}
              {other}
            </>
          )
        : (
            <>
              {t('speech.unsupported', { language })}
              {' '}
              {other}
            </>
          );
    }

    if (trouble) {
      return (
        <>
          <span className={styles.failed}>{t(trouble.error)}</span>
          {' '}
          <LineButton onClick={() => void dispatch(showText(note))}>{t('connect.tryAgain')}</LineButton>
        </>
      );
    }

    if (speech?.text === '') {
      return (
        <>
          {t('speech.silence')}
          {' '}
          {other}
        </>
      );
    }

    return speech && (
      <button
        className={styles.language}
        type="button"
        title={t('speech.changeLanguage')}
        aria-label={`${nameOf(speech.language)}. ${t('speech.changeLanguage')}`}
        onClick={(e) => {
          e.stopPropagation();
          choose();
        }}
      >
        {nameOf(speech.language)}
      </button>
    );
  };

  return (
    <div className={styles.line}>
      {line()}
      {room}
    </div>
  );
};
