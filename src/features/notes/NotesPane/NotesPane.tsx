import { useState } from 'react';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { useT } from '../../../hooks/useT.ts';
import { hasMessages } from '../../../store/chat/hasMessages.ts';
import { clearNotes } from '../../../store/thunks/chat/clearNotes.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { ChatHeader } from '../../chat/ChatHeader/ChatHeader.tsx';
import { Conversation } from '../../chat/Conversation/Conversation.tsx';
import { chatOf } from '../../../core/chat/chatOf.ts';

// Notes, the chat with yourself (see NOTES_KEY): a conversation with nobody on the other side, so no calls, status or
// safety code. Everything in it can be deleted at once, asked first.
export const NotesPane = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const filled = useAppSelector(state => hasMessages(chatOf(state.chat, NOTES_KEY)));
  const [asking, setAsking] = useState(false);

  const header = (
    <ChatHeader
      convKey={NOTES_KEY}
      title={t('notes.title')}
      subtitle={t('notes.subtitle')}
      connected={false}
      noCalls
      avatar={<Avatar icon="bookmark" size={36} />}
      actions={filled && <IconButton icon="trash" label={t('notes.clear')} onClick={() => setAsking(true)} />}
    />
  );

  return (
    <>
      <Conversation convKey={NOTES_KEY} connected header={header} />
      {asking && (
        <ConfirmDialog
          title={t('notes.clear.title')}
          confirmLabel={t('chat.delete.confirm')}
          danger
          onConfirm={() => {
            setAsking(false);
            dispatch(clearNotes());
          }}
          onCancel={() => setAsking(false)}
        >
          {t('notes.clear.text')}
        </ConfirmDialog>
      )}
    </>
  );
};
