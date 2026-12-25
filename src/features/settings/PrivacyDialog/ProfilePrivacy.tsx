import { useState } from 'react';
import { isExcepted } from '../../../core/profile/isExcepted.ts';
import { isHidden } from '../../../core/profile/isHidden.ts';
import type { ProfilePart } from '../../../core/profile/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import settingsStyles from '../SettingsDialog/SettingsDialog.module.css';
import { SettingsLink } from '../SettingsLink/SettingsLink.tsx';
import { PartPrivacy } from './PartPrivacy.tsx';
import { profileParts } from './profileParts.ts';

// Who sees each part of our profile: a row per part saying My contacts or Nobody, and how many are an exception to
// that, opening a small window to choose.
export const ProfilePrivacy = () => {
  const t = useT();
  const profile = useAppSelector(state => state.profile);
  const contacts = useAppSelector(state => state.contacts.list);
  const [open, setOpen] = useState<ProfilePart | null>(null);
  const opened = profileParts.find(p => p.part === open);

  const whoSees = (part: ProfilePart) => {
    const hidden = isHidden(profile, part);
    const count = contacts.filter(contact => isExcepted(contact, part, hidden)).length;

    if (count) {
      return t(hidden ? 'privacy.nobodyExcept' : 'privacy.contactsExcept', { count });
    }

    return t(hidden ? 'privacy.nobody' : 'privacy.contacts');
  };

  return (
    <section className={settingsStyles.section}>
      <h3>{t('profile.title')}</h3>
      <div>
        {profileParts.map(({ part, label }) => (
          <SettingsLink key={part} title={t(label)} value={whoSees(part)} onOpen={() => setOpen(part)} />
        ))}
      </div>
      <p>{t('privacy.note')}</p>
      {opened && <PartPrivacy part={opened.part} title={t(opened.label)} onClose={() => setOpen(null)} />}
    </section>
  );
};
