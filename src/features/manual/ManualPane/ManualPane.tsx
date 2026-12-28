import { useState } from 'react';
import { startOver } from '../../../store/thunks/manual/startOver.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { getStatusLabel } from '../getStatusLabel.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { ChatHeader } from '../../chat/ChatHeader/ChatHeader.tsx';
import { Conversation } from '../../chat/Conversation/Conversation.tsx';
import { ManualSetup } from '../ManualSetup/ManualSetup.tsx';
import { SafetyPanel } from '../../contacts/SafetyPanel/SafetyPanel.tsx';
import styles from './ManualPane.module.css';
import { ManualStatus } from '../../../store/manual/types.ts';
import { useT } from '../../../hooks/useT.ts';

// The manual connection: code exchange first, then a normal conversation (not saved as a contact).
export const ManualPane = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const manual = useAppSelector(state => state.manual);
  const [showSafety, setShowSafety] = useState(true);
  const { status, safetyCode } = manual;

  if (status !== ManualStatus.Connected && status !== ManualStatus.Disconnected) {
    return (
      <section className={styles.pane}>
        <ChatHeader
          convKey={MANUAL_KEY}
          title={t('manual.title')}
          subtitle={t(getStatusLabel(manual))}
          connected={false}
          searchable={false}
        />
        <ManualSetup />
      </section>
    );
  }

  const header = (
    <ChatHeader
      convKey={MANUAL_KEY}
      title={t('manual.connected')}
      subtitle={t(getStatusLabel(manual))}
      connected={status === ManualStatus.Connected}
      actions={[
        { icon: 'shield', label: t('manual.safety'), on: showSafety, onPick: () => setShowSafety(!showSafety) },
        { icon: 'close', label: t('manual.close'), onPick: () => dispatch(startOver()) },
      ]}
    />
  );

  return (
    <Conversation convKey={MANUAL_KEY} connected={status === ManualStatus.Connected} header={header}>
      {showSafety && <SafetyPanel code={safetyCode} />}
    </Conversation>
  );
};
