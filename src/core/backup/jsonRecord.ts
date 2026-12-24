import { utf8 } from '../crypto/utf8.ts';
import type { RecordType } from './RecordType.ts';
import { zipBytes } from './zipBytes.ts';

// A record of JSON, zipped, ready to be encrypted. `work`: how much it counts in the progress (see backupWork).
export type JsonRecord = { type: RecordType; plain: Uint8Array<ArrayBuffer>; work: number };

export const jsonRecord = async (type: RecordType, value: unknown, work = 0): Promise<JsonRecord> => ({
  type,
  plain: await zipBytes(utf8(JSON.stringify(value))),
  work,
});
