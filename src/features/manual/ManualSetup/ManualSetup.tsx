import { useState } from 'react';
import { submitPeerCode } from '../../../store/thunks/manual/submitPeerCode.ts';
import { startOver } from '../../../store/thunks/manual/startOver.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { getAction } from '../getAction.ts';
import { getHint } from '../getHint.ts';
import { CodeField } from '../../../ui/CodeField/CodeField.tsx';
import { Button } from '../../../ui/Button/Button.tsx';
import { CopyButton } from '../../../ui/CopyButton/CopyButton.tsx';
import styles from './ManualSetup.module.css';
import { ManualRole } from '../../../store/manual/types.ts';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';
import { Rich } from '../../../ui/Rich/Rich.tsx';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { ErrorText } from '../../../ui/ErrorText/ErrorText.tsx';
import { Status } from '../../../ui/Status/Status.tsx';

const PLACEHOLDERS: Record<ManualRole, PlainKey | null> = {
  [ManualRole.None]: 'manual.placeholder.none',
  [ManualRole.Host]: 'manual.placeholder.host',
  [ManualRole.Client]: null,
};

// Connecting without contacts or relays: the two sides copy codes to each other by hand.
export const ManualSetup = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const connection = useAppSelector(state => state.manual);
  const [peerCode, setPeerCode] = useState('');
  const action = getAction(connection, peerCode.trim() !== '');
  const { role, myCode, error } = connection;
  const started = role !== ManualRole.None;
  const hint = getHint(connection);

  return (
    <section className={styles.card}>
      <ol className={styles.steps}>
        <li>
          <Rich
            text={t('manual.stepHost')}
            parts={{
              toHost: <b>{t('manual.toHost')}</b>,
              host: <i>{t('manual.host')}</i>,
              connect: <i>{t('manual.connect')}</i>,
            }}
          />
        </li>
        <li>
          <Rich
            text={t('manual.stepJoin')}
            parts={{ toJoin: <b>{t('manual.toJoin')}</b>, join: <i>{t('manual.join')}</i> }}
          />
        </li>
      </ol>

      <CodeField
        label={t('manual.peerCode')}
        value={peerCode}
        placeholder={PLACEHOLDERS[role] ? t(PLACEHOLDERS[role]) : ''}
        readOnly={role === ManualRole.Client}
        onChange={setPeerCode}
      />

      <button
        className={styles.action}
        type="button"
        disabled={action.disabled}
        onClick={() => dispatch(submitPeerCode(peerCode))}
      >
        {t(action.label)}
      </button>

      <CodeField
        label={t('manual.yourCode')}
        value={myCode}
        placeholder={t('manual.yourCodePlaceholder')}
        readOnly
        action={<CopyButton text={myCode} />}
      />

      {error ? <ErrorText>{t(error)}</ErrorText> : <Status className={styles.hint}>{hint && t(hint)}</Status>}

      {started && (
        <Button variant={ButtonVariant.Ghost} onClick={() => dispatch(startOver())}>{t('manual.startOver')}</Button>
      )}
    </section>
  );
};
