import { acceptRequest } from '../../../store/thunks/invite/acceptRequest.ts';
import { rejectRequest } from '../../../store/thunks/invite/rejectRequest.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { ContactNameForm } from '../ContactNameForm/ContactNameForm.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { useT } from '../../../hooks/useT.ts';

// Someone used our invite: name and accept them, or reject.
export const RequestDialog = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const request = useAppSelector(state => state.invites.requests[0]);

  if (!request) {
    return null;
  }

  const reject = () => dispatch(rejectRequest(request.id));

  return (
    <Dialog title={t('request.title')} onClose={reject}>
      <ContactNameForm
        key={request.id}
        submitLabel={t('request.accept')}
        cancelLabel={t('request.reject')}
        onSubmit={(name, replaceId) => void dispatch(acceptRequest(request.id, name, replaceId))}
        onCancel={reject}
      >
        <p>{t('request.text')}</p>
      </ContactNameForm>
    </Dialog>
  );
};
