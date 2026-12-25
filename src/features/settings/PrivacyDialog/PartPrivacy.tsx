import { useId, useState } from 'react';
import { isExcepted } from '../../../core/profile/isExcepted.ts';
import { isHidden } from '../../../core/profile/isHidden.ts';
import type { ProfilePart } from '../../../core/profile/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { setHidden } from '../../../store/thunks/profile/setHidden.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import settingsStyles from '../SettingsDialog/SettingsDialog.module.css';
import { SettingsLink } from '../SettingsLink/SettingsLink.tsx';
import { ExceptDialog } from './ExceptDialog.tsx';

type Props = {
  part: ProfilePart;
  // Its name.
  title: string;
  onClose: () => void;
};

// Who sees a part of our profile: My contacts or Nobody, taken at once, and the contacts who are an exception to that.
// Each of the two has exceptions of its own.
export const PartPrivacy = ({ part, title, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const format = useFormat();
  const hidden = useAppSelector(state => isHidden(state.profile, part));
  const contacts = useAppSelector(state => state.contacts.list);
  const [choosing, setChoosing] = useState(false);
  const questionId = useId();
  const excepted = contacts.filter(contact => isExcepted(contact, part, hidden)).length;

  return (
    <Dialog title={title} onClose={onClose}>
      <section className={settingsStyles.section}>
        <p id={questionId}>{t('privacy.whoSees')}</p>
        <SegmentedControl
          labelledBy={questionId}
          wide
          options={[
            { value: 0, label: t('privacy.contacts') },
            { value: 1, label: t('privacy.nobody') },
          ]}
          value={hidden ? 1 : 0}
          onChange={value => void dispatch(setHidden(part, value === 1))}
        />
      </section>
      {contacts.length > 0 && (
        <SettingsLink
          title={t('privacy.except')}
          value={excepted ? format.number(excepted) : undefined}
          onOpen={() => setChoosing(true)}
        />
      )}
      {choosing && <ExceptDialog part={part} onClose={() => setChoosing(false)} />}
    </Dialog>
  );
};
