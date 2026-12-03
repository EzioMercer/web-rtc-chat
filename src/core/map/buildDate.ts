// When a map build was made, from its name ("20261122_124456_pt" -> 22 November 2026, 12:44:56 UTC); null when the
// name isn't one.
export const buildDate = (build: string): number | null => {
  const parts = build.match(/^(\d{4})(\d\d)(\d\d)_(\d\d)(\d\d)(\d\d)/)?.slice(1).map(Number);

  if (!parts) {
    return null;
  }

  const [year, month, day, hour, minute, second] = parts;

  return Date.UTC(year, month - 1, day, hour, minute, second);
};
