import type { StoredMessage } from '../history/types.ts';
import { ControlType, type FileOfferSignal } from '../webrtc/types.ts';
import { forwardedField } from './forwardedField.ts';
import { replyField } from './replyField.ts';
import type { MessageKind } from './types.ts';

// What we say of a file of ours before its bytes go: what it is, as it is now (see FileOfferSignal).
export const fileOffer = (file: Extract<StoredMessage, { kind: MessageKind.File }>): FileOfferSignal => ({
  t: ControlType.FileOffer,
  id: file.id,
  name: file.name,
  size: file.size,
  mime: file.mime,
  ...(file.making === undefined ? {} : { making: true }),
  ...(file.note ? { note: file.note } : {}),
  ...(file.frame ? { frame: file.frame } : {}),
  ...(file.caption === undefined ? {} : { caption: file.caption }),
  ...(file.edited ? { edited: file.edited } : {}),
  ...replyField(file),
  ...forwardedField(file),
});
