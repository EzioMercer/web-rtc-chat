import { useState } from 'react';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { pinMessage } from '../../../store/thunks/pin/pinMessage.ts';
import { unpinMessage } from '../../../store/thunks/pin/unpinMessage.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';

type Props = {
  convKey: string;
  id: string;
  // Unpinning it, or pinning it.
  unpin: boolean;
  onClose: () => void;
};

type Words = Record<'title' | 'confirm' | 'option' | 'text' | 'textEveryone', PlainKey>;

const PIN: Words = {
  title: 'chat.pin.title',
  confirm: 'chat.pin.confirm',
  option: 'chat.pin.everyone',
  text: 'chat.pin.text',
  textEveryone: 'chat.pin.textEveryone',
};

const UNPIN: Words = {
  title: 'chat.unpin.title',
  confirm: 'chat.unpin.confirm',
  option: 'chat.unpin.everyone',
  text: 'chat.unpin.text',
  textEveryone: 'chat.unpin.textEveryone',
};

// Whether a message is pinned, or a shared pin taken away, for everyone or on this device only (see Pins).
export const PinDialog = ({ convKey, id, unpin, onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const [everyone, setEveryone] = useState(false);
  const words = unpin ? UNPIN : PIN;

  return (
    <ConfirmDialog
      title={t(words.title)}
      confirmLabel={t(words.confirm)}
      option={<Checkbox checked={everyone} onChange={setEveryone}>{t(words.option)}</Checkbox>}
      onConfirm={() => {
        onClose();
        dispatch((unpin ? unpinMessage : pinMessage)(convKey, id, everyone));
      }}
      onCancel={onClose}
    >
      {t(everyone ? words.textEveryone : words.text)}
    </ConfirmDialog>
  );
};
