import { isAbout } from '../profile/isAbout.ts';
import { isBirthday } from '../profile/isBirthday.ts';
import { isEmoji } from '../emoji/isEmoji.ts';
import { isName } from '../profile/isName.ts';
import { isPhone } from '../profile/isPhone.ts';
import { isPicture } from '../profile/isPicture.ts';
import { isPermission } from '../privacy/isPermission.ts';
import { NOTES_KEY } from '../chat/config.ts';
import { NO_END } from '../contacts/config.ts';
import type { Contact } from '../contacts/types.ts';

const isText = (value: unknown) => typeof value === 'string';

const isPermissions = (value: unknown) => value === undefined || (Array.isArray(value) && value.every(isPermission));

const isId = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{1,64}$/.test(value);

// A time (ms since 1970) that can be written: no date is later than NO_END.
const isMoment = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0 && Number(value) <= NO_END;

// A contact from a backup has every field a contact needs, and an id that is safe to use in storage keys (never the key
// of Notes).
export const validContact = (contact: unknown): contact is Contact => {
  const c = contact as Partial<Contact> | null;

  return Boolean(c)
    && isId(c?.id) && c.id !== NOTES_KEY
    && isText(c.name) && isText(c.safety) && isText(c.identity) && isText(c.myKey) && isText(c.sendSecret)
    && typeof c.favourite === 'boolean' && typeof c.blocked === 'boolean'
    && typeof c.archived === 'boolean' && typeof c.verified === 'boolean'
    && Array.isArray(c.secrets) && c.secrets.every(isText)
    && (c.picture === undefined || isPicture(c.picture))
    && (c.firstName === undefined || isName(c.firstName)) && (c.lastName === undefined || isName(c.lastName))
    && (c.mood === undefined || isEmoji(c.mood))
    && (c.phone === undefined || isPhone(c.phone))
    && (c.about === undefined || isAbout(c.about))
    && (c.birthday === undefined || isBirthday(c.birthday))
    && (c.snoozedUntil === undefined || isMoment(c.snoozedUntil))
    && isPermissions(c.denied) && isPermissions(c.allowed)
    && (c.clearChat === undefined || isId(c.clearChat)) && (c.clearedBy === undefined || isId(c.clearedBy))
    && (c.letsDelete === undefined || c.letsDelete === true)
    && (c.lastConnected === null || (Number.isSafeInteger(c.lastConnected) && Number(c.lastConnected) >= 0));
};
