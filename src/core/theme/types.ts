// The numbers are saved: never change one.
export enum ThemeChoice {
  // As the device is set.
  System = 0,
  Light = 1,
  Dark = 2,
}

export enum ContrastChoice {
  // As the device is set.
  System = 0,
  On = 1,
  Off = 2,
}

export type ThemeSettings = {
  theme: ThemeChoice;
  contrast: ContrastChoice;
};

// The themes, by the value of the page's data-theme (see src/styles/themes: one file each).
export enum Look {
  Light = 'light',
  Dark = 'dark',
  LightContrast = 'light-contrast',
  DarkContrast = 'dark-contrast',
}

// What the device asks for.
export type DeviceLook = {
  dark: boolean;
  contrast: boolean;
};
