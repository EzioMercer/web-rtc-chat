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

export enum AnimationsChoice {
  // As the device is set.
  System = 0,
  On = 1,
  Off = 2,
}

// The app in other colours than its own.
export type ThemeColors = {
  // The one they are made from, as a hex colour ("#d81b60"). Null: they are from a colour file.
  main: string | null;
  // The page's styles with them (see partsCss), kept: the first paint needs them before any of the app's code.
  css: string;
};

export type ThemeSettings = {
  theme: ThemeChoice;
  contrast: ContrastChoice;
  animations: AnimationsChoice;
  // Null: the app's own.
  colors: ThemeColors | null;
};

// The themes, by the value of the page's data-theme (see src/styles/themes: one file each).
export enum Look {
  Light = 'light',
  Dark = 'dark',
  LightContrast = 'light-contrast',
  DarkContrast = 'dark-contrast',
}

// Whether anything moves by itself, by the value of the page's data-motion (see src/styles/motion.css).
export enum Motion {
  On = 'on',
  Off = 'off',
}

// What the device asks for.
export type DeviceLook = {
  dark: boolean;
  contrast: boolean;
  still: boolean;
};
