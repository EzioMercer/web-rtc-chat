import type { Contact } from '../contacts/types.ts';
import type { ProfilePart } from '../profile/types.ts';

type Exceptions = Pick<Contact, 'hiddenParts' | 'shownParts'>;

// Who sees which part of our profile, after a restore: `here` and `back` are a contact on this device and in the backup
// (either may not have them), `taken` the parts that come from the backup (see restoredParts). A part's exceptions come
// from where the part does. For a contact unknown there, only what the other side hid from them stays: a restore never
// shows anyone a part that nobody chose to show them there.
export const restoredExceptions = (
  here: Exceptions | undefined,
  back: Exceptions | undefined,
  taken: Set<ProfilePart>,
): Exceptions => {
  const choose = (ours: ProfilePart[] = [], theirs: ProfilePart[] = []) => {
    const parts = [...ours.filter(part => !taken.has(part)), ...theirs.filter(part => taken.has(part))];

    return parts.length ? parts.sort((a, b) => a - b) : undefined;
  };

  return {
    hiddenParts: choose((here ?? back)?.hiddenParts, (back ?? here)?.hiddenParts),
    shownParts: choose(here?.shownParts, back?.shownParts),
  };
};
