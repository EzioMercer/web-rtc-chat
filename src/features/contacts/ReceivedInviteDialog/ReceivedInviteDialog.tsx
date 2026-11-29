import { useState } from 'react';
import { receivedInviteDone } from '../../../store/invites/invitesSlice.ts';
import { acceptReceivedInvite } from '../../../store/thunks/invite/acceptReceivedInvite.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { ContactNameForm } from '../ContactNameForm/ContactNameForm.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { useT } from '../../../hooks/useT.ts';

// We opened someone's invite: name them and send the request.
export const ReceivedInviteDialog = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const { received, error } = useAppSelector(state => state.invites);
  const [busy, setBusy] = useState(false);

  if (!received) {
    return null;
  }

  const close = () => dispatch(receivedInviteDone());

  const submit = async (name: string, replaceId: string | null) => {
    setBusy(true);
    await dispatch(acceptReceivedInvite(name, replaceId));
    setBusy(false);
  };

  return (
    <Dialog title={t('received.title')} onClose={close}>
      <ContactNameForm
        submitLabel={t('received.submit')}
        busy={busy}
        error={error}
        onSubmit={submit}
        onCancel={close}
      >
        <p>{t('received.text')}</p>
      </ContactNameForm>
    </Dialog>
  );
};
