import { NO_END } from '../../../core/contacts/config.ts';
import { isSnoozed } from '../../../core/contacts/isSnoozed.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useSnoozeTime } from '../../../hooks/useSnoozeTime.ts';
import { useT } from '../../../hooks/useT.ts';
import { useToday } from '../../../hooks/useToday.ts';

// That a contact's chat is snoozed, and until when: a time, with its day unless that is today. Null when it isn't, or
// once it has ended.
export const useSnoozeText = (contact: Contact): string | null => {
  const t = useT();
  const format = useFormat();
  const today = useToday();
  const time = useSnoozeTime([contact]);
  const until = contact.snoozedUntil ?? 0;

  if (!isSnoozed(contact, time)) {
    return null;
  }

  if (until === NO_END) {
    return t('contact.snoozed');
  }

  const end = format.time(until);

  return t('contact.snoozedUntil', {
    when: format.startOfDay(until) === today ? end : `${format.date(until, false)} ${end}`,
  });
};
