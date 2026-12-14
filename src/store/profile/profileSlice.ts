import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { EMPTY_PROFILE } from '../../core/profile/config.ts';
import type { ProfileInfo, ProfilePart, ProfileState } from '../../core/profile/types.ts';

const profileSlice = createSlice({
  name: 'profile',
  initialState: EMPTY_PROFILE,
  reducers: {
    profileLoaded: (_state, { payload }: PayloadAction<ProfileState>) => payload,
    // A backup's profile taken in (see restoredProfile): saved, unlike profileLoaded.
    profileRestored: (_state, { payload }: PayloadAction<ProfileState>) => payload,
    pictureChosen: (state, { payload }: PayloadAction<string | null>) => {
      state.picture = payload;
    },
    infoChosen: (state, { payload }: PayloadAction<ProfileInfo>) => {
      state.firstName = payload.firstName;
      state.lastName = payload.lastName;
      state.mood = payload.mood;
      state.phone = payload.phone;
      state.about = payload.about;
      state.birthday = payload.birthday;
    },
    visibilityChosen: (state, { payload }: PayloadAction<{ hidden: ProfilePart[]; hideAll: boolean }>) => {
      state.hidden = [...new Set(payload.hidden)].sort((a, b) => a - b);
      state.hideAll = payload.hideAll;
    },
  },
});

export const { profileLoaded, profileRestored, pictureChosen, infoChosen, visibilityChosen } = profileSlice.actions;

export const profileReducer = profileSlice.reducer;
