import { describe, expect, it } from 'vitest';
import { validContact } from '../../src/core/backup/validContact.ts';
import { NO_END } from '../../src/core/contacts/config.ts';
import { isSnoozed } from '../../src/core/contacts/isSnoozed.ts';
import type { Contact } from '../../src/core/contacts/types.ts';
import { contactAdded, contactsReducer, snoozedSet } from '../../src/store/contacts/contactsSlice.ts';

const contact = (extra: Partial<Contact> = {}): Contact => ({
  id: 'a',
  name: 'Ann',
  favourite: false,
  blocked: false,
  archived: false,
  verified: false,
  safety: '',
  identity: '',
  myKey: '',
  secrets: [],
  sendSecret: '',
  lastConnected: null,
  ...extra,
});

describe('a snoozed chat', () => {
  it('is snoozed until its end, not at it', () => {
    expect(isSnoozed(contact(), 0)).toBe(false);
    expect(isSnoozed(contact({ snoozedUntil: 100 }), 99)).toBe(true);
    expect(isSnoozed(contact({ snoozedUntil: 100 }), 100)).toBe(false);
  });

  it('without an end stays so, also once saved and read again', () => {
    const saved = JSON.parse(JSON.stringify(contact({ snoozedUntil: NO_END }))) as Contact;

    expect(isSnoozed(saved, Date.UTC(9999, 0))).toBe(true);
    expect(validContact(saved)).toBe(true);
  });

  it('ends by hand with nothing left of it', () => {
    let state = contactsReducer(undefined, contactAdded(contact()));

    state = contactsReducer(state, snoozedSet({ id: 'a', until: 100 }));
    expect(state.list[0].snoozedUntil).toBe(100);
    state = contactsReducer(state, snoozedSet({ id: 'a', until: null }));
    expect(state.list[0]).toEqual(contact());
  });

  it('comes from a backup only with a moment in it', () => {
    expect(validContact(contact({ snoozedUntil: 100 }))).toBe(true);
    expect([-1, 1.5, NO_END + 1000, Infinity, '100', null].filter(
      until => validContact({ ...contact(), snoozedUntil: until }),
    )).toEqual([]);
  });
});
