import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { EMPTY_PROFILE } from '../../core/profile/config.ts';
import type { ProfileInfo, ProfileState } from '../../core/profile/types.ts';

const profileSlice = createSlice({
  name: 'profile',
  initialState: EMPTY_PROFILE,
  reducers: {
    profileLoaded: (_state, { payload }: PayloadAction<ProfileState>) => payload,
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
  },
});

export const { profileLoaded, pictureChosen, infoChosen } = profileSlice.actions;

export const profileReducer = profileSlice.reducer;
