import { useEffect, useState } from 'react';
import type { PlainKey, TextRef } from '../../../core/i18n/types.ts';
import { WriteOut } from '../../../core/settings/types.ts';
import { LOW_BATTERY } from '../../../core/speech/config.ts';
import { useT } from '../../../hooks/useT.ts';
import { speechChosen } from '../../../store/settings/settingsSlice.ts';
import { errorMessage } from '../../../store/thunks/app/errorMessage.ts';
import { deleteTexts } from '../../../store/thunks/speech/deleteTexts.ts';
import { getSpeechLanguage } from '../../../store/thunks/speech/getSpeechLanguage.ts';
import { readModels } from '../../../store/thunks/speech/readModels.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { ErrorText } from '../../../ui/ErrorText/ErrorText.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import licenceUrl from '../../../vendor/tinyasr/tinyasr-LICENSE.txt?url';
import { LanguageList } from '../../speech/LanguageList/LanguageList.tsx';
import { Choices } from '../AppearanceDialog/Choices.tsx';
import dialog from '../SettingsDialog/SettingsDialog.module.css';
import { LanguagesSection } from './LanguagesSection.tsx';
import styles from './SpeechDialog.module.css';
import { WritingSection } from './WritingSection.tsx';

type Props = {
  // Back to Settings.
  onBack: () => void;
  // Settings closes too.
  onClose: () => void;
};

const WRITE_OUT: { value: WriteOut; key: PlainKey }[] = [
  { value: WriteOut.VoiceAndVideo, key: 'speech.writeAll' },
  { value: WriteOut.Voice, key: 'speech.writeVoice' },
  { value: WriteOut.Off, key: 'speech.writeOff' },
];

// What writes them out, and its licence, which goes with it.
const CREDIT = 'TinyASR (Apache 2.0)';

// The texts of voice messages (see core/speech): which are written out by themselves, how fast, how far that is, and
// the languages on this device.
export const SpeechDialog = ({ onBack, onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const { writeOut, saveBattery, onlyCharging } = useAppSelector(state => state.settings.speech);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState<TextRef | null>(null);

  const fail = (err: unknown) => {
    // Stopped by the user.
    if (!(err instanceof DOMException && err.name === 'AbortError')) {
      setFailed(errorMessage(err, 'speech.failed'));
    }
  };

  useEffect(() => {
    dispatch(readModels()).catch((err: unknown) => console.warn('The languages could not be read', err));
  }, [dispatch]);

  if (adding) {
    return (
      <Dialog title={t('speech.addLanguage')} onBack={() => setAdding(false)} onClose={onClose}>
        <LanguageList
          onlyMissing
          onChoose={({ model }) => {
            setAdding(false);
            setFailed(null);
            dispatch(getSpeechLanguage(model.name)).catch(fail);
          }}
        />
      </Dialog>
    );
  }

  return (
    <Dialog title={t('speech.title')} onBack={onBack} onClose={onClose}>
      <section className={dialog.section}>
        <p>{t('speech.about')}</p>
        <Choices
          title={t('speech.writeOut')}
          choices={WRITE_OUT.map(({ value, key }) => ({ value, title: t(key) }))}
          chosen={writeOut}
          note={t('speech.writeOutText')}
          onChoose={value => dispatch(speechChosen({ writeOut: value }))}
        />
      </section>
      <WritingSection onFailed={fail} />
      <section className={dialog.section}>
        <div className={dialog.titleRow}>
          <h3 id="speech-speed">{t('speech.speed')}</h3>
          <SegmentedControl
            labelledBy="speech-speed"
            options={[
              { value: 0, label: t('settings.echoGuard.auto') },
              { value: 1, label: t('speech.saveBattery') },
            ]}
            value={saveBattery ? 1 : 0}
            onChange={value => dispatch(speechChosen({ saveBattery: value === 1 }))}
          />
        </div>
        <p>{t('speech.speedText')}</p>
        {/* Only where the browser says how the battery is. */}
        {'getBattery' in navigator && (
          <>
            <p>{t('speech.lowBattery', { percent: LOW_BATTERY * 100 })}</p>
            <Checkbox checked={onlyCharging} onChange={checked => dispatch(speechChosen({ onlyCharging: checked }))}>
              {t('speech.onlyCharging')}
            </Checkbox>
          </>
        )}
      </section>
      <LanguagesSection
        onAdd={() => setAdding(true)}
        onFailed={fail}
      />
      <ErrorText>{failed && t(failed)}</ErrorText>
      <section className={dialog.section}>
        <div>
          <Button variant={ButtonVariant.Danger} onClick={() => setDeleting(true)}>{t('speech.deleteTexts')}</Button>
        </div>
        <p dir="ltr">
          <a className={styles.credit} href={licenceUrl} target="_blank" rel="noreferrer">{CREDIT}</a>
        </p>
      </section>
      {deleting && (
        <ConfirmDialog
          title={t('speech.deleteTexts')}
          confirmLabel={t('menu.delete')}
          danger
          onCancel={() => setDeleting(false)}
          onConfirm={() => {
            setDeleting(false);
            dispatch(deleteTexts()).catch(fail);
          }}
        >
          {t('speech.deleteTextsText')}
        </ConfirmDialog>
      )}
    </Dialog>
  );
};
