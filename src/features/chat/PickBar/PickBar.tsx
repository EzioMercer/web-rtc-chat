import { chatOf } from '../../../core/chat/chatOf.ts';
import { useEffect, useState } from 'react';
import { canForward } from '../../../core/chat/canForward.ts';
import { copyText } from '../../../core/chat/copyText.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import { messageIndex } from '../../../core/chat/messageIndex.ts';
import { type Message, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { isAwaited } from '../../../store/backup/isAwaited.ts';
import { ChatReach } from '../../../store/contacts/ChatReach.ts';
import { letsDelete } from '../../../store/contacts/letsDelete.ts';
import { reachOf } from '../../../store/contacts/reachOf.ts';
import { ourName } from '../../../store/profile/ourName.ts';
import { deleteMessages } from '../../../store/thunks/chat/deleteMessages.ts';
import { pickEnded } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { deleteQuestion } from '../MessageList/deleteQuestion.ts';
import { deletesForEveryone } from '../MessageList/deletesForEveryone.ts';
import { usePeerName } from '../usePeerName.ts';
import styles from './PickBar.module.css';
import { now } from '../../../core/time/now.ts';
import { laterWindows } from '../../later/laterWindows.ts';
import { LaterWindow } from '../../../ui/LaterWindow/LaterWindow.tsx';

type Props = {
  convKey: string;
};

// In place of the chat's header while messages are selected (see MessageList): how many, and what can be done with
// them all, in their order in the chat. Copy writes them as plain text (see copyText); Forward shows only while each
// can be forwarded; Delete asks first, offering "Delete for everyone" only when each is ours, or theirs while they let
// us (and they can be told), and then deletes from their device those that may have reached it, the others only held
// back. X, Escape and the back gesture (see useBackFromPick) end the selection.
export const PickBar = ({ convKey }: Props) => {
  const t = useT();
  const format = useFormat();
  const dispatch = useAppDispatch();
  const ids = useAppSelector(state => state.ui.picking?.ids);
  const list = useAppSelector(state => chatOf(state.chat, convKey).messages);
  const reach = useAppSelector(state => reachOf(state.contacts, convKey));
  const theirsToo = useAppSelector(state => letsDelete(state.contacts, convKey));
  const me = useAppSelector(state => ourName(state.profile)) || t('copy.me');
  const them = usePeerName(convKey);
  const [forwarding, setForwarding] = useState(false);
  // Delete's question: whether "Delete for everyone" is ticked, and when it was asked.
  const [asking, setAsking] = useState<{ everyone: boolean; at: number } | null>(null);
  // Those still there (one may have been deleted meanwhile), in the chat's order.
  const picked = (ids ?? [])
    .map(id => messageById(list, id))
    .filter((message): message is Message => message !== undefined && message.kind !== MessageKind.Deleted)
    .sort((a, b) => messageIndex(list, a.id) - messageIndex(list, b.id));
  const count = picked.length;
  // One still to come from a backup can't be forwarded yet.
  const awaited = useAppSelector(state => picked.some(({ id }) => isAwaited(state.backup, convKey, id)));
  const forwards = count > 0 && !awaited && picked.every(canForward);
  const copies = picked.some(message => message.from !== MessageAuthor.System);
  const offersEveryone = reach === ChatReach.Everyone && count > 0
    && picked.every(({ from }) => from === MessageAuthor.Me || (theirsToo && from === MessageAuthor.Peer))
    && picked.some(message => deletesForEveryone(message, reach, theirsToo));
  const everyone = offersEveryone && (asking?.everyone ?? false);
  const live = asking !== null
    && picked.some(message => deleteQuestion(message, asking.at, reach) === 'chat.delete.textLive');

  const end = () => dispatch(pickEnded());

  // All of them gone (deleted on the other side, the chat deleted): nothing is selected any more.
  useEffect(() => {
    if (ids && !count) {
      dispatch(pickEnded());
    }
  }, [dispatch, ids, count]);

  // Escape ends it, unless it closes a window over it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        dispatch(pickEnded());
      }
    };

    document.addEventListener('keydown', onKey);

    return () => document.removeEventListener('keydown', onKey);
  }, [dispatch]);

  const copy = async () => {
    await navigator.clipboard.writeText(copyText(picked, { me, them }, t, format)).catch(() => undefined);
    end();
  };

  const remove = () => {
    const choices = picked.map(message => ({
      id: message.id,
      everyone: everyone && deletesForEveryone(message, reach, theirsToo),
    }));

    setAsking(null);
    end();
    void dispatch(deleteMessages(convKey, choices));
  };

  const question = () => {
    if (count === 1 || reach === ChatReach.Here) {
      return t(everyone ? 'chat.delete.textEveryone' : deleteQuestion(picked[0], asking?.at ?? 0, reach));
    }

    return t(everyone ? 'chat.delete.textManyEveryone' : live ? 'chat.delete.textManyLive' : 'chat.delete.textMany');
  };

  return (
    <div className={styles.bar}>
      <IconButton icon="close" label={t('pick.close')} onClick={end} />
      <span className={styles.count} aria-live="polite">{t('pick.count', { count })}</span>
      <div className={styles.actions}>
        {copies && <IconButton icon="copy" label={t('pick.copy')} onClick={() => void copy()} />}
        {forwards && <IconButton icon="forward" label={t('menu.forward')} onClick={() => setForwarding(true)} />}
        <IconButton icon="trash" label={t('menu.delete')} onClick={() => setAsking({ everyone: false, at: now() })} />
      </div>
      {forwarding && (
        <LaterWindow file={laterWindows} onClose={() => setForwarding(false)}>
          {({ ForwardDialog }) => (
            <ForwardDialog convKey={convKey} messages={picked} onClose={() => setForwarding(false)} onSent={end} />
          )}
        </LaterWindow>
      )}
      {asking && (
        <ConfirmDialog
          title={count === 1 ? t('chat.delete.title') : t('chat.delete.titleMany', { count })}
          confirmLabel={t('chat.delete.confirm')}
          danger
          option={offersEveryone && (
            <Checkbox checked={everyone} onChange={value => setAsking({ everyone: value, at: asking.at })}>
              {t('chat.delete.everyone')}
            </Checkbox>
          )}
          onConfirm={remove}
          onCancel={() => setAsking(null)}
        >
          {question()}
        </ConfirmDialog>
      )}
    </div>
  );
};
