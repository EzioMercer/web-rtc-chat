import { type Change, ChangeType, type ValueName } from './engineTypes.ts';

// The change that saves `value` (as JSON) under `name`.
export const setValue = (name: ValueName, value: unknown): Change => ({
  type: ChangeType.SetValue,
  name,
  value: JSON.stringify(value),
});
