import type { Contact } from '../contacts/types.ts';
import { Permission } from '../privacy/types.ts';

type Exceptions = Pick<Contact, 'denied' | 'allowed'>;

// The exceptions a contact is to what our contacts may, after a restore: `here` and `back` are the contact on this
// device and in the backup (either may not have them), `taken` the permissions that come from the backup (see
// restoredPermissions). A permission's exceptions come from where the choice for everyone does. For a contact unknown
// there, only what the other side denied them stays: a restore never allows anyone what nobody chose to allow them
// there. Read marks it only ever turns off: whoever isn't told here still isn't, whatever the backup says.
export const restoredExceptions = (
  here: Exceptions | undefined,
  back: Exceptions | undefined,
  taken: Set<Permission>,
): Exceptions => {
  const untold: Permission[] = here?.denied?.filter(permission => permission === Permission.ReadMarks) ?? [];

  const choose = (ours: Permission[] = [], theirs: Permission[] = []) => {
    const chosen = [
      ...ours.filter(permission => !taken.has(permission)),
      ...theirs.filter(permission => taken.has(permission)),
    ];

    return chosen.length ? chosen.sort((a, b) => a - b) : undefined;
  };

  return {
    denied: choose((here ?? back)?.denied, [...new Set([...(back ?? here)?.denied ?? [], ...untold])]),
    allowed: choose(here?.allowed, back?.allowed?.filter(permission => !untold.includes(permission))),
  };
};
