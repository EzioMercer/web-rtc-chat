// The device's time zone, told by how far its winter and summer clocks are from UTC (minutes): read without making a
// date formatter (see keepIntl), and the same all year, whether its clocks are changed or not.
export const deviceZone = (): string => [0, 6].map(month => new Date(2026, month, 1).getTimezoneOffset()).join(' ');
