import { ContrastChoice, type DeviceLook, Look, ThemeChoice, type ThemeSettings } from './types.ts';

// The theme shown for a choice on a device. The script in index.html decides the same way before the app's code comes
// (tests/unit/theme.test.ts compares the two).
export const lookFor = (
  { theme, contrast }: Pick<ThemeSettings, 'theme' | 'contrast'>,
  device: DeviceLook,
): Look => {
  const dark = theme === ThemeChoice.System ? device.dark : theme === ThemeChoice.Dark;
  const more = contrast === ContrastChoice.System ? device.contrast : contrast === ContrastChoice.On;

  if (dark) {
    return more ? Look.DarkContrast : Look.Dark;
  }

  return more ? Look.LightContrast : Look.Light;
};
