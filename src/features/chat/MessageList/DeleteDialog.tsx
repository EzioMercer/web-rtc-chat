import { useState } from 'react';
import type { Message } from '../../../core/chat/types.ts';
import { useT } from '../../../hooks/useT.ts';
import type { ChatReach } from '../../../store/contacts/ChatReach.ts';
import { deleteMessage } from '../../../store/thunks/chat/deleteMessage.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import { deleteQuestion } from './deleteQuestion.ts';
import { deletesForEveryone } from './deletesForEveryone.ts';

type Props = {
  convKey: string;
  message: Message;
  reach: ChatReach;
  // When it was asked.
  at: number;
  onClose: () => void;
};

// "Delete message?", with "Delete for everyone" where it can go from their device too (see deletesForEveryone).
export const DeleteDialog = ({ convKey, message, reach, at, onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const [ticked, setTicked] = useState(false);
  // Ticked only counts where it is offered: the message may have changed under the question.
  const offered = deletesForEveryone(message, reach);
  const everyone = offered && ticked;

  return (
    <ConfirmDialog
      title={t('chat.delete.title')}
      confirmLabel={t('chat.delete.confirm')}
      danger
      option={offered && (
        <Checkbox checked={everyone} onChange={setTicked}>{t('chat.delete.everyone')}</Checkbox>
      )}
      onConfirm={() => {
        onClose();
        void dispatch(deleteMessage(convKey, message.id, everyone));
      }}
      onCancel={onClose}
    >
      {t(everyone ? 'chat.delete.textEveryone' : deleteQuestion(message, at, reach))}
    </ConfirmDialog>
  );
};
