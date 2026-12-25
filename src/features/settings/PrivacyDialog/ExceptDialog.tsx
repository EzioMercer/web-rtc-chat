import { useState } from 'react';
import { isExcepted } from '../../../core/profile/isExcepted.ts';
import { isHidden } from '../../../core/profile/isHidden.ts';
import type { ProfilePart } from '../../../core/profile/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { setExceptions } from '../../../store/thunks/profile/setExceptions.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { ContactTicks } from '../../contacts/ContactTicks/ContactTicks.tsx';
import settingsStyles from '../SettingsDialog/SettingsDialog.module.css';

type Props = {
  part: ProfilePart;
  onClose: () => void;
};

// The contacts who are an exception to who sees a part of our profile: ticked, they don't see it though our other
// contacts do, or they alone see it. Taken only with Save: what a tick by mistake would send can't be taken back.
export const ExceptDialog = ({ part, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const hidden = useAppSelector(state => isHidden(state.profile, part));
  const contacts = useAppSelector(state => state.contacts.list);
  const [chosen, setChosen] = useState(
    () => contacts.filter(contact => isExcepted(contact, part, hidden)).map(({ id }) => id),
  );

  const save = () => {
    void dispatch(setExceptions(part, chosen));
    onClose();
  };

  return (
    <Dialog title={t('privacy.except')} onClose={onClose}>
      <div className={settingsStyles.section}>
        <p>{t(hidden ? 'privacy.exceptShows' : 'privacy.exceptHides')}</p>
      </div>
      <ContactTicks contacts={contacts} chosen={chosen} onChange={setChosen} />
      <Button wide onClick={save}>{t('info.save')}</Button>
    </Dialog>
  );
};
