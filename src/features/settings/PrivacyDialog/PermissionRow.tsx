import type { Permission } from '../../../core/privacy/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { SettingsLink } from '../SettingsLink/SettingsLink.tsx';
import { permissionTexts } from './permissionTexts.ts';
import { useExceptions } from './useExceptions.ts';

type Props = {
  permission: Permission;
  onOpen: () => void;
};

// Who may, in a row: My contacts or Nobody, and how many are an exception to that.
export const PermissionRow = ({ permission, onOpen }: Props) => {
  const t = useT();
  const { everyone, excepted } = useExceptions(permission);
  const count = excepted.length;

  const who = count
    ? t(everyone ? 'privacy.contactsExcept' : 'privacy.nobodyExcept', { count })
    : t(everyone ? 'privacy.contacts' : 'privacy.nobody');

  return <SettingsLink title={t(permissionTexts[permission].title)} value={who} onOpen={onOpen} />;
};
