import { describe, expect, it } from 'vitest';
import { mergeContacts } from '../../src/core/backup/mergeContacts.ts';
import { restoredPermissions } from '../../src/core/backup/restoredPermissions.ts';
import { validContact } from '../../src/core/backup/validContact.ts';
import type { Contact } from '../../src/core/contacts/types.ts';
import { isExcepted } from '../../src/core/privacy/isExcepted.ts';
import { Permission } from '../../src/core/privacy/types.ts';
import { EMPTY_PROFILE, PROFILE_PARTS } from '../../src/core/profile/config.ts';
import { parseProfile } from '../../src/core/profile/parseProfile.ts';
import { restoredProfile } from '../../src/core/profile/restoredProfile.ts';
import { shownProfile } from '../../src/core/profile/shownProfile.ts';
import type { ProfileState } from '../../src/core/profile/types.ts';
import { contactsLoaded, contactsReducer, exceptionsChosen } from '../../src/store/contacts/contactsSlice.ts';
import { hiddenChosen, profileReducer } from '../../src/store/profile/profileSlice.ts';

const PICTURE = 'data:image/jpeg;base64,AAAA';

const full: ProfileState = {
  picture: PICTURE,
  firstName: 'Mary',
  lastName: 'Smith',
  mood: '🙂',
  phone: '+994501234567',
  about: 'Hello',
  birthday: '2000-02-29',
  hidden: [],
};

const parts = ({ picture, firstName, lastName, mood, phone, about, birthday }: ProfileState) => (
  { picture, firstName, lastName, mood, phone, about, birthday }
);

describe('shownProfile', () => {
  it('sends everything when nothing is hidden', () => {
    expect(shownProfile(full, {})).toEqual(parts(full));
  });

  it('sends each hidden part as none', () => {
    expect(shownProfile({ ...full, hidden: [Permission.Picture] }, {}).picture).toBeNull();
    expect(shownProfile({ ...full, hidden: [Permission.Name] }, {})).toMatchObject({ firstName: '', lastName: '' });
    expect(shownProfile({ ...full, hidden: [Permission.Mood] }, {}).mood).toBe('');
    expect(shownProfile({ ...full, hidden: [Permission.Phone] }, {}).phone).toBe('');
    expect(shownProfile({ ...full, hidden: [Permission.About] }, {}).about).toBe('');
    expect(shownProfile({ ...full, hidden: [Permission.Birthday] }, {}).birthday).toBe('');
    expect(shownProfile({ ...full, hidden: [Permission.Phone] }, {})).toMatchObject({ mood: '🙂', about: 'Hello' });
  });

  it('sends nothing with every part hidden', () => {
    expect(shownProfile({ ...full, hidden: PROFILE_PARTS }, {})).toEqual(parts(EMPTY_PROFILE));
  });
});

describe('exceptions', () => {
  const { Picture, Phone, Mood } = Permission;

  it('hides a part from one contact that the others see', () => {
    expect(shownProfile(full, { denied: [Phone] })).toEqual({ ...parts(full), phone: '' });
    expect(shownProfile(full, { denied: [Picture] }).picture).toBeNull();
  });

  it('shows a part to one contact that nobody else sees', () => {
    const hidden: ProfileState = { ...full, hidden: [Picture, Phone] };

    expect(shownProfile(hidden, { allowed: [Phone] })).toEqual({ ...parts(full), picture: null });
  });

  it('counts only those of the choice made', () => {
    const contact = { denied: [Phone], allowed: [Mood] };

    expect(shownProfile(full, contact)).toMatchObject({ phone: '', mood: '🙂' });
    expect(shownProfile({ ...full, hidden: [Phone, Mood] }, contact)).toMatchObject({ phone: '', mood: '🙂' });
    expect(isExcepted(contact, Phone, true)).toBe(true);
    expect(isExcepted(contact, Phone, false)).toBe(false);
  });
});

// Enough of a contact to be one in a backup.
const contact = (id: string, more: Partial<Contact> = {}): Contact => ({
  id,
  name: id,
  favourite: false,
  blocked: false,
  archived: false,
  verified: false,
  safety: 's',
  identity: 'i',
  myKey: 'k',
  secrets: ['x'],
  sendSecret: 'x',
  lastConnected: null,
  ...more,
});

describe('exceptionsChosen', () => {
  const { Phone, Mood } = Permission;

  it('makes exactly these contacts the exceptions, of that permission and that choice', () => {
    let state = contactsReducer(undefined, contactsLoaded([
      contact('a', { denied: [Phone], allowed: [Phone] }),
      contact('b', { denied: [Phone, Permission.Birthday] }),
      contact('c'),
    ]));

    state = contactsReducer(state, exceptionsChosen({ permission: Phone, everyone: true, ids: ['b', 'c'] }));
    expect(state.list).toEqual([
      contact('a', { allowed: [Phone] }),
      contact('b', { denied: [Phone, Permission.Birthday] }),
      contact('c', { denied: [Phone] }),
    ]);

    state = contactsReducer(state, exceptionsChosen({ permission: Mood, everyone: true, ids: ['b'] }));
    expect(state.list[1].denied).toEqual([Mood, Phone, Permission.Birthday]);
    state = contactsReducer(state, exceptionsChosen({ permission: Phone, everyone: false, ids: [] }));
    expect('allowed' in state.list[0]).toBe(false);
  });
});

describe('a restore and who may', () => {
  const { Picture, Phone, Mood, ReadMarks, DeleteOurs } = Permission;

  // Both tell what was seen, unless said otherwise (`off`: the backup doesn't, `quiet`: we don't).
  const merge = (
    here: Contact[],
    back: Contact[],
    ours: ProfileState,
    backup: ProfileState,
    { off = false, quiet = false } = {},
  ) => mergeContacts(here, back, new Set(), restoredPermissions(
    { profile: ours, tellSeen: !quiet },
    { profile: backup, tellSeen: !off },
  ));

  it('keeps this device\'s exceptions with this device\'s profile', () => {
    const here = [contact('a', { denied: [Phone] }), contact('b'), contact('c', { allowed: [Mood] })];
    const back = [contact('a', { allowed: [Phone] }), contact('b', { denied: [Mood] }), contact('c')];

    expect(merge(here, back, full, full)).toEqual(here);
  });

  it('takes the backup\'s with the parts it brings', () => {
    const here = [contact('a', { denied: [Picture, Mood], allowed: [Mood] })];
    const back = [contact('a', { denied: [Picture, Phone], allowed: [Picture, Phone] })];
    const ours = { ...EMPTY_PROFILE, picture: PICTURE };

    // Our own picture, the backup's phone and mood.
    expect(merge(here, back, ours, full)).toEqual([
      contact('a', { denied: [Picture, Phone], allowed: [Phone] }),
    ]);
  });

  it('a contact only in the backup keeps what is hidden from them, and isn\'t shown a part of ours', () => {
    const back = [contact('a', { denied: [Phone], allowed: [Picture, Mood] })];

    expect(merge([], back, full, full)).toEqual([contact('a', { denied: [Phone] })]);
    expect(merge([], back, EMPTY_PROFILE, full)).toEqual(back);
  });

  it('a contact only on this device keeps what is hidden from them, and isn\'t shown a part of the backup', () => {
    const here = [contact('a', { denied: [Phone], allowed: [Mood] })];

    expect(merge(here, [], EMPTY_PROFILE, full)).toEqual([contact('a', { denied: [Phone] })]);
    expect(merge(here, [], full, full)).toEqual(here);
  });

  it('takes the exceptions to read marks with the backup\'s Nobody', () => {
    const here = [contact('a'), contact('b', { allowed: [ReadMarks] })];
    const back = [contact('a', { allowed: [ReadMarks] }), contact('c', { allowed: [ReadMarks] })];

    // Nobody is told now, but for those the backup named.
    expect(merge(here, back, full, full, { off: true })).toEqual([
      contact('a', { allowed: [ReadMarks] }),
      contact('b'),
      contact('c', { allowed: [ReadMarks] }),
    ]);
  });

  it('still doesn\'t tell whoever isn\'t told here, whatever the backup says', () => {
    const here = [contact('a', { denied: [ReadMarks] }), contact('b', { denied: [ReadMarks], allowed: [ReadMarks] })];
    const back = [contact('a', { allowed: [ReadMarks] }), contact('b', { denied: [ReadMarks] })];

    expect(merge(here, back, full, full, { off: true }))
      .toEqual([contact('a', { denied: [ReadMarks] }), contact('b', { denied: [ReadMarks] })]);
  });

  it('tells nobody new what was seen when the choice is this device\'s', () => {
    const here = [contact('a', { denied: [ReadMarks] })];
    const back = [contact('a'), contact('b', { denied: [ReadMarks] }), contact('c', { allowed: [ReadMarks] })];
    const kept = [...here, contact('b', { denied: [ReadMarks] }), contact('c')];

    expect(merge(here, back, full, full)).toEqual(kept);
    expect(merge(here, back, full, full, { off: true, quiet: true })).toEqual(kept);
    expect(merge(here, back, full, full, { quiet: true })).toEqual(kept);
  });

  it('lets nobody delete our messages who may not here', () => {
    const here = [contact('a', { allowed: [DeleteOurs] }), contact('b')];
    const back = [
      contact('a', { denied: [DeleteOurs] }),
      contact('b', { allowed: [DeleteOurs] }),
      contact('c', { allowed: [DeleteOurs] }),
      contact('d', { denied: [DeleteOurs] }),
    ];

    expect(merge(here, back, EMPTY_PROFILE, full, { off: true }))
      .toEqual([...here, contact('c'), contact('d', { denied: [DeleteOurs] })]);
  });

  it('takes no contact with exceptions to what it doesn\'t know', () => {
    expect(validContact(contact('a', { denied: [Phone, DeleteOurs], allowed: [ReadMarks] }))).toBe(true);
    expect(validContact({ ...contact('a'), denied: [99] })).toBe(false);
    expect(validContact({ ...contact('a'), allowed: 'all' })).toBe(false);
  });
});

describe('hiddenChosen', () => {
  it('keeps the parts once each, in order', () => {
    const state = profileReducer(full, hiddenChosen([Permission.Birthday, Permission.Picture, Permission.Birthday]));

    expect(state.hidden).toEqual([Permission.Picture, Permission.Birthday]);
    expect(profileReducer(state, hiddenChosen([])).hidden).toEqual([]);
  });
});

describe('parseProfile', () => {
  it('reads a saved profile with what is hidden', () => {
    const saved: ProfileState = { ...full, hidden: [Permission.Phone, Permission.Picture] };

    expect(parseProfile(JSON.parse(JSON.stringify(saved)))).toEqual({
      ...saved,
      hidden: [Permission.Picture, Permission.Phone],
    });
  });

  it('takes anything missing or wrong as none, with nothing hidden', () => {
    expect(parseProfile(undefined)).toEqual(EMPTY_PROFILE);
    expect(parseProfile('text')).toEqual(EMPTY_PROFILE);
    expect(parseProfile({ firstName: 'Mary' })).toEqual({ ...EMPTY_PROFILE, firstName: 'Mary' });
    expect(parseProfile({ hidden: 'all' })).toEqual(EMPTY_PROFILE);
    expect(parseProfile({ phone: '12', mood: 'happy', picture: 'http://x' })).toEqual(EMPTY_PROFILE);
  });

  it('drops parts it doesn\'t know and repeats', () => {
    // 6 is one of what contacts may, but no part of a profile.
    expect(parseProfile({ hidden: [5, 99, 6, -1, '1', 1.5, 0, 5, null] }).hidden)
      .toEqual([Permission.Picture, Permission.Birthday]);
  });
});

describe('restoredProfile', () => {
  it('keeps ours when we have our own parts', () => {
    const ours: ProfileState = { ...full, hidden: [Permission.Mood] };

    const backup: ProfileState = { ...full, picture: 'data:image/jpeg;base64,BBBB', hidden: [Permission.Phone] };

    expect(restoredProfile(ours, backup)).toBe(ours);
  });

  it('takes the backup\'s parts and how they were hidden when we have none', () => {
    const backup: ProfileState = { ...full, hidden: [Permission.Picture, Permission.Phone] };

    expect(restoredProfile(EMPTY_PROFILE, backup)).toEqual(backup);
  });

  it('takes only the picture\'s hiding with the picture alone', () => {
    const ours: ProfileState = { ...full, picture: null, hidden: [Permission.Mood] };
    const backup: ProfileState = { ...full, hidden: [Permission.Picture, Permission.Phone] };

    expect(restoredProfile(ours, backup)).toEqual({
      ...full,
      hidden: [Permission.Picture, Permission.Mood],
    });
  });

  it('takes the info\'s hiding with the info alone, and keeps the picture\'s as ours', () => {
    const ours: ProfileState = { ...EMPTY_PROFILE, picture: PICTURE, hidden: [Permission.Picture] };
    const backup: ProfileState = { ...full, picture: null, hidden: [Permission.Name, Permission.Birthday] };

    expect(restoredProfile(ours, backup)).toEqual({
      ...full,
      hidden: [Permission.Picture, Permission.Name, Permission.Birthday],
    });
  });
});
