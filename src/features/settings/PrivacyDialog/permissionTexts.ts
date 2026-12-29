import type { PlainKey } from '../../../core/i18n/types.ts';
import { Permission } from '../../../core/privacy/types.ts';

type Texts = {
  // What it is about: its row's and its window's name.
  title: PlainKey;
  // Who may: the question My contacts and Nobody answer.
  question: PlainKey;
  // What it means, under the answer, where the question doesn't say it all.
  text?: PlainKey;
  // What ticking a contact does, where all our contacts may, and where nobody else may.
  exceptDenies: PlainKey;
  exceptAllows: PlainKey;
};

// Being ticked for something that is only seen.
const seeing = { exceptDenies: 'privacy.exceptHides', exceptAllows: 'privacy.exceptShows' } as const;

const part = (title: PlainKey): Texts => ({ title, question: 'privacy.whoSees', ...seeing });

// What Privacy says of each permission.
export const permissionTexts: Record<Permission, Texts> = {
  [Permission.Picture]: part('picture.title'),
  [Permission.Name]: part('privacy.name'),
  [Permission.Mood]: part('info.mood'),
  [Permission.Phone]: part('phone.label'),
  [Permission.About]: part('info.description'),
  [Permission.Birthday]: part('birthday.label'),
  [Permission.ReadMarks]: {
    title: 'privacy.seen.title',
    question: 'privacy.seen.who',
    text: 'privacy.seen.text',
    ...seeing,
  },
  [Permission.DeleteOurs]: {
    title: 'privacy.letDelete.title',
    question: 'privacy.letDelete.who',
    text: 'privacy.letDelete.text',
    exceptDenies: 'privacy.letDelete.exceptDenies',
    exceptAllows: 'privacy.letDelete.exceptAllows',
  },
};
