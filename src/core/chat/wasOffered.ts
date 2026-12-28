import { type FileMessage, FileStatus } from './types.ts';

// Whether a file of ours was offered to them, so they may show it: it is going, or went once and broke.
export const wasOffered = ({ status, tried }: Pick<FileMessage, 'status' | 'tried'>): boolean => (
  tried === true || status === FileStatus.Transferring
);
