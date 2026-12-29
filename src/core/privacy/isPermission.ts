import { Permission } from './types.ts';

const PERMISSIONS = new Set<unknown>(Object.values(Permission).filter(value => typeof value === 'number'));

// Whether a saved value is a permission this version knows.
export const isPermission = (value: unknown): value is Permission => PERMISSIONS.has(value);
