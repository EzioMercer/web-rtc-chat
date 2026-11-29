import { echoPromptAnswered } from '../../../store/call/callSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import styles from './EchoPrompt.module.css';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';

// Asks once per call, after the other side told us they hear an echo of themselves (see useEchoDetector). Only its
// buttons answer it (and Escape on a computer): a stray tap must not.
export const EchoPrompt = () => {
  const dispatch = useAppDispatch();
  const t = useT();

  return (
    <Dialog title={t('echo.title')} dismissible={false} onClose={() => dispatch(echoPromptAnswered(false))}>
      <p className={styles.text}>{t('echo.text')}</p>
      <div className={styles.buttons}>
        <Button variant={ButtonVariant.Secondary} onClick={() => dispatch(echoPromptAnswered(false))}>
          {t('echo.no')}
        </Button>
        <Button onClick={() => dispatch(echoPromptAnswered(true))}>{t('echo.turnOn')}</Button>
      </div>
    </Dialog>
  );
};
