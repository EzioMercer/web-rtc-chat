import { Permission } from '../../core/privacy/types.ts';
import { isHidden } from '../../core/profile/isHidden.ts';
import type { RootState } from '../store.ts';

// The choice for everyone about a permission: all our contacts may, or nobody, but for its exceptions (see contactMay).
// It is kept where it belongs: with our profile, or in the settings.
export const everyoneMay = (
  { profile, settings }: Pick<RootState, 'profile' | 'settings'>,
  permission: Permission,
): boolean => {
  switch (permission) {
    case Permission.ReadMarks:
      return settings.tellSeen;
    case Permission.DeleteOurs:
      return settings.letDelete;
    default:
      return !isHidden(profile, permission);
  }
};
