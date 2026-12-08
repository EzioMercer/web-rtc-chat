import type { Translate } from '../../../core/i18n/types.ts';
import { type Message, MessageKind, NoteType } from '../../../core/chat/types.ts';
import { shortFileName } from '../shortFileName.ts';

// A message in a few words, for the quote of a reply to it.
export const quotePreview = (t: Translate, message: Message): string => {
  switch (message.kind) {
    case MessageKind.Text:
      return message.notice ? t(message.notice) : message.text;
    case MessageKind.Location:
      return t(message.liveUntil === undefined ? 'quote.location' : 'quote.liveLocation');
    case MessageKind.File:
      // Its caption says more than what kind of file it is.
      if (message.caption !== undefined) {
        return message.caption;
      }

      if (message.note) {
        return t(message.note.type === NoteType.Voice ? 'quote.voice' : 'quote.video');
      }

      if (message.mime.startsWith('image/')) {
        return t('quote.photo');
      }

      return message.mime.startsWith('video/') ? t('quote.videoFile') : shortFileName(message.name);
    default:
      return t('quote.message');
  }
};
