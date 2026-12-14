import { useId } from 'react';
import { isHidden } from '../../../core/profile/isHidden.ts';
import { ProfilePart } from '../../../core/profile/types.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { setVisibility } from '../../../store/thunks/profile/setVisibility.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import settingsStyles from '../SettingsDialog/SettingsDialog.module.css';
import styles from './HideSection.module.css';
import { useT } from '../../../hooks/useT.ts';

// Each part's box, in the order the window shows them.
const PARTS: { part: ProfilePart; label: PlainKey }[] = [
  { part: ProfilePart.Picture, label: 'picture.title' },
  { part: ProfilePart.Name, label: 'hide.name' },
  { part: ProfilePart.Mood, label: 'info.mood' },
  { part: ProfilePart.Phone, label: 'phone.label' },
  { part: ProfilePart.About, label: 'info.description' },
  { part: ProfilePart.Birthday, label: 'birthday.label' },
];

// Which parts of our profile our contacts don't get, each on its own or all at once; a change goes to them at once.
// Hide all is a switch over the parts' own boxes: while it is on they show ticked and can't be changed, and turning it
// off brings back what they were.
export const HideSection = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const hidden = useAppSelector(state => state.profile.hidden);
  const hideAll = useAppSelector(state => state.profile.hideAll);
  const titleId = useId();

  const hide = (part: ProfilePart, on: boolean) => {
    void dispatch(setVisibility(on ? [...hidden, part] : hidden.filter(p => p !== part), hideAll));
  };

  return (
    <section className={settingsStyles.section}>
      <h3 id={titleId}>{t('hide.title')}</h3>
      <div className={styles.boxes} role="group" aria-labelledby={titleId}>
        <Checkbox checked={hideAll} onChange={on => void dispatch(setVisibility(hidden, on))}>
          {t('hide.all')}
        </Checkbox>
        <div className={styles.parts}>
          {PARTS.map(({ part, label }) => (
            <Checkbox
              key={part}
              checked={isHidden({ hidden, hideAll }, part)}
              disabled={hideAll}
              onChange={on => hide(part, on)}
            >
              {t(label)}
            </Checkbox>
          ))}
        </div>
      </div>
      <p>{t('hide.note')}</p>
    </section>
  );
};
