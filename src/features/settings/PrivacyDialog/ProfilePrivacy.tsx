import { useId, useState } from 'react';
import { isHidden } from '../../../core/profile/isHidden.ts';
import type { ProfilePart } from '../../../core/profile/types.ts';
import { setHidden } from '../../../store/thunks/profile/setHidden.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import { SettingsLink } from '../SettingsLink/SettingsLink.tsx';
import settingsStyles from '../SettingsDialog/SettingsDialog.module.css';
import { profileParts } from './profileParts.ts';
import { useT } from '../../../hooks/useT.ts';

// Who sees each part of our profile: a row per part saying My contacts or Nobody, opening a small window to choose.
// A choice is taken at once and goes to every connected contact.
export const ProfilePrivacy = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const hidden = useAppSelector(state => state.profile.hidden);
  const [open, setOpen] = useState<ProfilePart | null>(null);
  const opened = profileParts.find(p => p.part === open);
  const questionId = useId();

  return (
    <section className={settingsStyles.section}>
      <h3>{t('profile.title')}</h3>
      <div>
        {profileParts.map(({ part, label }) => (
          <SettingsLink
            key={part}
            title={t(label)}
            value={t(isHidden({ hidden }, part) ? 'privacy.nobody' : 'privacy.contacts')}
            onOpen={() => setOpen(part)}
          />
        ))}
      </div>
      <p>{t('privacy.note')}</p>
      {opened && (
        <Dialog title={t(opened.label)} onClose={() => setOpen(null)}>
          <section className={settingsStyles.section}>
            <p id={questionId}>{t('privacy.whoSees')}</p>
            <SegmentedControl
              labelledBy={questionId}
              wide
              options={[
                { value: 0, label: t('privacy.contacts') },
                { value: 1, label: t('privacy.nobody') },
              ]}
              value={isHidden({ hidden }, opened.part) ? 1 : 0}
              onChange={(value) => {
                void dispatch(setHidden(opened.part, value === 1));
                setOpen(null);
              }}
            />
          </section>
        </Dialog>
      )}
    </section>
  );
};
