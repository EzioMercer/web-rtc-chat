import { useState } from 'react';
import type { Permission } from '../../../core/privacy/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { setExceptions } from '../../../store/thunks/privacy/setExceptions.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { ContactTicks } from '../../contacts/ContactTicks/ContactTicks.tsx';
import settingsStyles from '../SettingsDialog/SettingsDialog.module.css';
import { permissionTexts } from './permissionTexts.ts';
import { useExceptions } from './useExceptions.ts';

type Props = {
  permission: Permission;
  onClose: () => void;
};

// The contacts who are an exception to who may: ticked, they may not though our other contacts may, or they alone may.
// Taken only with Save: what a tick by mistake would send can't be taken back.
export const ExceptDialog = ({ permission, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const contacts = useAppSelector(state => state.contacts.list);
  const { everyone, excepted } = useExceptions(permission);
  const [chosen, setChosen] = useState(() => excepted.map(({ id }) => id));
  const { exceptDenies, exceptAllows } = permissionTexts[permission];

  const save = () => {
    void dispatch(setExceptions(permission, chosen));
    onClose();
  };

  return (
    <Dialog title={t('privacy.except')} onClose={onClose}>
      <div className={settingsStyles.section}>
        <p>{t(everyone ? exceptDenies : exceptAllows)}</p>
      </div>
      <ContactTicks contacts={contacts} chosen={chosen} onChange={setChosen} />
      <Button wide onClick={save}>{t('info.save')}</Button>
    </Dialog>
  );
};
