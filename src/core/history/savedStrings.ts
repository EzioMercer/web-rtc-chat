// The strings of a saved list (anything else in it is left out), or none if it isn't a list.
export const savedStrings = (value: unknown): string[] => (
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
);
