// A moment in one fixed form, whatever the Formats setting: this device's date and time with its difference to UTC,
// "2026-12-15 14:03 +04:00". It says exactly when, so it can be written another way later, and still reads easily.
const two = (value: number) => String(value).padStart(2, '0');

export const stampWithZone = (at: number): string => {
  const date = new Date(at);
  // getTimezoneOffset is UTC minus local time, in minutes: -240 where the clock is 4 hours ahead.
  const offset = -date.getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  const zone = `${sign}${two(Math.floor(Math.abs(offset) / 60))}:${two(Math.abs(offset) % 60)}`;
  const day = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

  return `${day} ${two(date.getHours())}:${two(date.getMinutes())} ${zone}`;
};
