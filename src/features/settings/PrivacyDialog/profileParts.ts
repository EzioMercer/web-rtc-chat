import type { PlainKey } from '../../../core/i18n/types.ts';
import { ProfilePart } from '../../../core/profile/types.ts';

// Each part of our profile that can be hidden, in the order Privacy shows them, with its name.
export const profileParts: { part: ProfilePart; label: PlainKey }[] = [
  { part: ProfilePart.Picture, label: 'picture.title' },
  { part: ProfilePart.Name, label: 'privacy.name' },
  { part: ProfilePart.Mood, label: 'info.mood' },
  { part: ProfilePart.Phone, label: 'phone.label' },
  { part: ProfilePart.About, label: 'info.description' },
  { part: ProfilePart.Birthday, label: 'birthday.label' },
];
