import { Permission } from '../privacy/types.ts';
import { restoredParts } from '../profile/restoredParts.ts';
import type { ProfileState } from '../profile/types.ts';

// What decides what our contacts may (see Permission): our profile and whether they are told what we have seen.
export type PermissionSource = { profile: ProfileState; tellSeen: boolean };

// What our contacts may see or do that a restore takes from the backup, the choice for everyone with its exceptions:
// the parts of our profile it brings back, and read marks if it turns them off (it never turns them on). Whether they
// may delete our messages isn't in backups.
export const restoredPermissions = (ours: PermissionSource, backup: PermissionSource): Set<Permission> => new Set([
  ...restoredParts(ours.profile, backup.profile),
  ...(ours.tellSeen && !backup.tellSeen ? [Permission.ReadMarks] : []),
]);
