import { describe, expect, it } from 'vitest';
import { mergeContacts } from '../../src/core/backup/mergeContacts.ts';
import { validContact } from '../../src/core/backup/validContact.ts';
import type { Contact } from '../../src/core/contacts/types.ts';
import { EMPTY_PROFILE } from '../../src/core/profile/config.ts';
import { parseProfile } from '../../src/core/profile/parseProfile.ts';
import { isExcepted } from '../../src/core/profile/isExcepted.ts';
import { restoredParts } from '../../src/core/profile/restoredParts.ts';
import { restoredProfile } from '../../src/core/profile/restoredProfile.ts';
import { shownProfile } from '../../src/core/profile/shownProfile.ts';
import { type ProfileState, ProfilePart } from '../../src/core/profile/types.ts';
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
    expect(shownProfile({ ...full, hidden: [ProfilePart.Picture] }, {}).picture).toBeNull();
    expect(shownProfile({ ...full, hidden: [ProfilePart.Name] }, {})).toMatchObject({ firstName: '', lastName: '' });
    expect(shownProfile({ ...full, hidden: [ProfilePart.Mood] }, {}).mood).toBe('');
    expect(shownProfile({ ...full, hidden: [ProfilePart.Phone] }, {}).phone).toBe('');
    expect(shownProfile({ ...full, hidden: [ProfilePart.About] }, {}).about).toBe('');
    expect(shownProfile({ ...full, hidden: [ProfilePart.Birthday] }, {}).birthday).toBe('');
    expect(shownProfile({ ...full, hidden: [ProfilePart.Phone] }, {})).toMatchObject({ mood: '🙂', about: 'Hello' });
  });

  it('sends nothing with every part hidden', () => {
    const every = [
      ProfilePart.Picture,
      ProfilePart.Name,
      ProfilePart.Mood,
      ProfilePart.Phone,
      ProfilePart.About,
      ProfilePart.Birthday,
    ];

    expect(shownProfile({ ...full, hidden: every }, {})).toEqual(parts(EMPTY_PROFILE));
  });
});

describe('exceptions', () => {
  const { Picture, Phone, Mood } = ProfilePart;

  it('hides a part from one contact that the others see', () => {
    expect(shownProfile(full, { hiddenParts: [Phone] })).toEqual({ ...parts(full), phone: '' });
    expect(shownProfile(full, { hiddenParts: [Picture] }).picture).toBeNull();
  });

  it('shows a part to one contact that nobody else sees', () => {
    const hidden = { ...full, hidden: [Picture, Phone] };

    expect(shownProfile(hidden, { shownParts: [Phone] })).toEqual({ ...parts(full), picture: null });
  });

  it('counts only those of the choice made', () => {
    const contact = { hiddenParts: [Phone], shownParts: [Mood] };

    expect(shownProfile(full, contact)).toMatchObject({ phone: '', mood: '🙂' });
    expect(shownProfile({ ...full, hidden: [Phone, Mood] }, contact)).toMatchObject({ phone: '', mood: '🙂' });
    expect(isExcepted(contact, Phone, false)).toBe(true);
    expect(isExcepted(contact, Phone, true)).toBe(false);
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
  const { Phone, Mood } = ProfilePart;

  it('makes exactly these contacts the exceptions, of that part and that choice', () => {
    let state = contactsReducer(undefined, contactsLoaded([
      contact('a', { hiddenParts: [Phone], shownParts: [Phone] }),
      contact('b', { hiddenParts: [Phone, ProfilePart.Birthday] }),
      contact('c'),
    ]));

    state = contactsReducer(state, exceptionsChosen({ part: Phone, hidden: false, ids: ['b', 'c'] }));
    expect(state.list).toEqual([
      contact('a', { shownParts: [Phone] }),
      contact('b', { hiddenParts: [Phone, ProfilePart.Birthday] }),
      contact('c', { hiddenParts: [Phone] }),
    ]);

    state = contactsReducer(state, exceptionsChosen({ part: Mood, hidden: false, ids: ['b'] }));
    expect(state.list[1].hiddenParts).toEqual([Mood, Phone, ProfilePart.Birthday]);
    state = contactsReducer(state, exceptionsChosen({ part: Phone, hidden: true, ids: [] }));
    expect('shownParts' in state.list[0]).toBe(false);
  });
});

describe('a restore and who sees what', () => {
  const { Picture, Phone, Mood } = ProfilePart;

  const merge = (here: Contact[], back: Contact[], ours: ProfileState, backup: ProfileState) => (
    mergeContacts(here, back, new Set(), restoredParts(ours, backup)));

  it('keeps this device\'s exceptions with this device\'s profile', () => {
    const here = [contact('a', { hiddenParts: [Phone] }), contact('b'), contact('c', { shownParts: [Mood] })];
    const back = [contact('a', { shownParts: [Phone] }), contact('b', { hiddenParts: [Mood] }), contact('c')];

    expect(merge(here, back, full, full)).toEqual(here);
  });

  it('takes the backup\'s with the parts it brings', () => {
    const here = [contact('a', { hiddenParts: [Picture, Mood], shownParts: [Mood] })];
    const back = [contact('a', { hiddenParts: [Picture, Phone], shownParts: [Picture, Phone] })];
    const ours = { ...EMPTY_PROFILE, picture: PICTURE };

    // Our own picture, the backup's phone and mood.
    expect(merge(here, back, ours, full)).toEqual([
      contact('a', { hiddenParts: [Picture, Phone], shownParts: [Phone] }),
    ]);
  });

  it('a contact only in the backup keeps what is hidden from them, and isn\'t shown a part of ours', () => {
    const back = [contact('a', { hiddenParts: [Phone], shownParts: [Picture, Mood] })];

    expect(merge([], back, full, full)).toEqual([contact('a', { hiddenParts: [Phone] })]);
    expect(merge([], back, EMPTY_PROFILE, full)).toEqual(back);
  });

  it('a contact only on this device keeps what is hidden from them, and isn\'t shown a part of the backup', () => {
    const here = [contact('a', { hiddenParts: [Phone], shownParts: [Mood] })];

    expect(merge(here, [], EMPTY_PROFILE, full)).toEqual([contact('a', { hiddenParts: [Phone] })]);
    expect(merge(here, [], full, full)).toEqual(here);
  });

  it('takes no contact whose exceptions aren\'t parts of a profile', () => {
    expect(validContact(contact('a', { hiddenParts: [Phone], shownParts: [Mood] }))).toBe(true);
    expect(validContact({ ...contact('a'), hiddenParts: [99] })).toBe(false);
    expect(validContact({ ...contact('a'), shownParts: 'all' })).toBe(false);
  });
});

describe('hiddenChosen', () => {
  it('keeps the parts once each, in order', () => {
    const state = profileReducer(full, hiddenChosen([ProfilePart.Birthday, ProfilePart.Picture, ProfilePart.Birthday]));

    expect(state.hidden).toEqual([ProfilePart.Picture, ProfilePart.Birthday]);
    expect(profileReducer(state, hiddenChosen([])).hidden).toEqual([]);
  });
});

describe('parseProfile', () => {
  it('reads a saved profile with what is hidden', () => {
    const saved = { ...full, hidden: [ProfilePart.Phone, ProfilePart.Picture] };

    expect(parseProfile(JSON.parse(JSON.stringify(saved)))).toEqual({
      ...saved,
      hidden: [ProfilePart.Picture, ProfilePart.Phone],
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
    expect(parseProfile({ hidden: [5, 99, -1, '1', 1.5, 0, 5, null] }).hidden)
      .toEqual([ProfilePart.Picture, ProfilePart.Birthday]);
  });
});

describe('restoredProfile', () => {
  it('keeps ours when we have our own parts', () => {
    const ours = { ...full, hidden: [ProfilePart.Mood] };

    const backup = { ...full, picture: 'data:image/jpeg;base64,BBBB', hidden: [ProfilePart.Phone] };

    expect(restoredProfile(ours, backup)).toBe(ours);
  });

  it('takes the backup\'s parts and how they were hidden when we have none', () => {
    const backup = { ...full, hidden: [ProfilePart.Picture, ProfilePart.Phone] };

    expect(restoredProfile(EMPTY_PROFILE, backup)).toEqual(backup);
  });

  it('takes only the picture\'s hiding with the picture alone', () => {
    const ours = { ...full, picture: null, hidden: [ProfilePart.Mood] };
    const backup = { ...full, hidden: [ProfilePart.Picture, ProfilePart.Phone] };

    expect(restoredProfile(ours, backup)).toEqual({
      ...full,
      hidden: [ProfilePart.Picture, ProfilePart.Mood],
    });
  });

  it('takes the info\'s hiding with the info alone, and keeps the picture\'s as ours', () => {
    const ours = { ...EMPTY_PROFILE, picture: PICTURE, hidden: [ProfilePart.Picture] };
    const backup = { ...full, picture: null, hidden: [ProfilePart.Name, ProfilePart.Birthday] };

    expect(restoredProfile(ours, backup)).toEqual({
      ...full,
      hidden: [ProfilePart.Picture, ProfilePart.Name, ProfilePart.Birthday],
    });
  });
});
