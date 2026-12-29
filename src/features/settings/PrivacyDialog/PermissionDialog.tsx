import { useId, useState } from 'react';
import type { Permission } from '../../../core/privacy/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { setEveryoneMay } from '../../../store/thunks/privacy/setEveryoneMay.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import settingsStyles from '../SettingsDialog/SettingsDialog.module.css';
import { SettingsLink } from '../SettingsLink/SettingsLink.tsx';
import { ExceptDialog } from './ExceptDialog.tsx';
import { permissionTexts } from './permissionTexts.ts';
import { useExceptions } from './useExceptions.ts';

type Props = {
  permission: Permission;
  onClose: () => void;
};

// Who may (see Permission): My contacts or Nobody, taken at once, and the contacts who are an exception to that. Each
// of the two has exceptions of its own.
export const PermissionDialog = ({ permission, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const format = useFormat();
  const hasContacts = useAppSelector(state => state.contacts.list.length > 0);
  const { everyone, excepted } = useExceptions(permission);
  const [choosing, setChoosing] = useState(false);
  const questionId = useId();
  const { title, question, text } = permissionTexts[permission];

  return (
    <Dialog title={t(title)} onClose={onClose}>
      <section className={settingsStyles.section}>
        <p id={questionId}>{t(question)}</p>
        <SegmentedControl
          labelledBy={questionId}
          wide
          options={[
            { value: 0, label: t('privacy.contacts') },
            { value: 1, label: t('privacy.nobody') },
          ]}
          value={everyone ? 0 : 1}
          onChange={value => void dispatch(setEveryoneMay(permission, value === 0))}
        />
        {text && <p>{t(text)}</p>}
      </section>
      {hasContacts && (
        <SettingsLink
          title={t('privacy.except')}
          value={excepted.length ? format.number(excepted.length) : undefined}
          onOpen={() => setChoosing(true)}
        />
      )}
      {choosing && <ExceptDialog permission={permission} onClose={() => setChoosing(false)} />}
    </Dialog>
  );
};
