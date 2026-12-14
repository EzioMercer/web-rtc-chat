import { describe, expect, it } from 'vitest';
import { EMPTY_PROFILE } from '../../src/core/profile/config.ts';
import { parseProfile } from '../../src/core/profile/parseProfile.ts';
import { shownProfile } from '../../src/core/profile/shownProfile.ts';
import { type ProfileState, ProfilePart } from '../../src/core/profile/types.ts';
import { hiddenChosen, profileReducer } from '../../src/store/profile/profileSlice.ts';
import { restoredProfile } from '../../src/store/profile/restoredProfile.ts';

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
    expect(shownProfile(full)).toEqual(parts(full));
  });

  it('sends each hidden part as none', () => {
    expect(shownProfile({ ...full, hidden: [ProfilePart.Picture] }).picture).toBeNull();
    expect(shownProfile({ ...full, hidden: [ProfilePart.Name] })).toMatchObject({ firstName: '', lastName: '' });
    expect(shownProfile({ ...full, hidden: [ProfilePart.Mood] }).mood).toBe('');
    expect(shownProfile({ ...full, hidden: [ProfilePart.Phone] }).phone).toBe('');
    expect(shownProfile({ ...full, hidden: [ProfilePart.About] }).about).toBe('');
    expect(shownProfile({ ...full, hidden: [ProfilePart.Birthday] }).birthday).toBe('');
    expect(shownProfile({ ...full, hidden: [ProfilePart.Phone] })).toMatchObject({ mood: '🙂', about: 'Hello' });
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

    expect(shownProfile({ ...full, hidden: every })).toEqual(parts(EMPTY_PROFILE));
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
