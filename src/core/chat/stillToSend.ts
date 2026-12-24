import type { StoredMessage } from '../history/types.ts';
import { ControlType, type KeptSignal } from '../webrtc/types.ts';
import { fileOffer } from './fileOffer.ts';
import { forwardedField } from './forwardedField.ts';
import { locationSignal } from './locationSignal.ts';
import { replyField } from './replyField.ts';
import { toTheirId } from './toTheirId.ts';
import { type EditStep, FileStatus, MessageAuthor, MessageKind } from './types.ts';

const editSignals = (id: string, edits: EditStep[] = []): KeptSignal[] => edits
  .map(({ v, changes }) => ({ t: ControlType.Edit, id, v, changes }));

// Of a message of ours itself.
const ownSignals = (message: StoredMessage): KeptSignal[] => {
  switch (message.kind) {
    // Edits after the message: they may not have it yet, and skip those made already.
    case MessageKind.Text:
      return [
        ...(message.pending
          ? [{
              t: ControlType.Text as const,
              text: message.text,
              id: message.id,
              ...(message.edited ? { edited: message.edited } : {}),
              ...replyField(message),
              ...forwardedField(message),
            }]
          : []),
        ...editSignals(message.id, message.edits),
      ];
    // Taken back first, if they never heard so: offered again, it comes as new.
    case MessageKind.File:
      return [
        ...(message.withdraw ? [{ t: ControlType.FileStop as const, id: message.id }] : []),
        ...editSignals(message.id, message.edits),
        ...(message.status === FileStatus.Waiting || message.status === FileStatus.Transferring
          ? [fileOffer(message)]
          : []),
      ];
    case MessageKind.Location: {
      const { id, lat, lng, accuracy } = message;

      return [
        ...(message.pending ? [locationSignal(message)] : []),
        ...(message.stopUntil === undefined ? [] : [{ t: ControlType.LocationStop as const, id, lat, lng, accuracy }]),
      ];
    }
    default:
      return [];
  }
};

// What message `message` still has to bring to the other side: everything about it they haven't confirmed, in the
// order it goes, as it is now. The one place that says so: whether it waits (see needsCare), whether we connect for
// it (see connectWaiting) and what goes when a connection opens (see sendPending) all ask it, so nothing can wait
// without ever being sent. A file's bytes follow its offer (see uploadFile).
export const stillToSend = (message: StoredMessage): KeptSignal[] => {
  if (message.kind === MessageKind.Deleted) {
    return [
      ...(message.stop ? [{ t: ControlType.LocationStop as const, id: message.id, ...message.stop }] : []),
      ...(message.withdraw ? [{ t: ControlType.FileStop as const, id: message.id }] : []),
      ...(message.tell ? [{ t: ControlType.Delete as const, id: message.id }] : []),
    ];
  }

  return [
    ...(message.from === MessageAuthor.Me ? ownSignals(message) : []),
    // Either side's message can have our reaction, the whole of it ('' for none).
    ...(message.reactions?.telling
      ? [{ t: ControlType.React as const, id: toTheirId(message.id), e: message.reactions.mine ?? '' }]
      : []),
  ];
};
