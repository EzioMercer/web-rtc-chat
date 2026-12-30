import type { Power } from './types.ts';

type Battery = EventTarget & Power;

const CHANGES = ['chargingchange', 'levelchange'];

// Tells `onPower` how the battery is, now and whenever it changes; null where the browser doesn't say (only Chromium
// does).
export const watchPower = (onPower: (power: Power | null) => void) => {
  const { getBattery } = navigator as { getBattery?: () => Promise<Battery> };

  if (!getBattery) {
    onPower(null);

    return;
  }

  getBattery.call(navigator).then((battery) => {
    const tell = () => onPower({ level: battery.level, charging: battery.charging });

    CHANGES.forEach(change => battery.addEventListener(change, tell));
    tell();
  }, () => onPower(null));
};
