import { now } from '../../../core/time/now.ts';
import { awaitedFiles } from '../../../core/webrtc/awaitedFiles.ts';
import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import { FileStatus, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { stamp } from '../../../core/time/stamp.ts';
import { forwardedField } from '../../../core/chat/forwardedField.ts';
import type { FileOfferSignal } from '../../../core/webrtc/types.ts';
import { answerOf } from '../../../core/chat/answerOf.ts';
import { fileAdded, fileOfferedAgain, unreadArrived } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { findMessage } from './findMessage.ts';

// Their file, offered before its bytes (see FileOfferSignal): it joins the chat now, at the end, with what it is,
// and its bytes fill it when its own channel comes (see receiveFile). One they offer again (it broke before, or they
// were still making a smaller copy of it) is shown as coming where it is, as this offer says it; one we have needs
// nothing here: its channel is just confirmed. One we deleted is awaited too, so its marker stays until its channel
// came and was confirmed (see markersAfterOpen): otherwise the copy would come again later as new. It, and the
// message it answers, may be saved but not loaded: they are read first.
export const receiveFileOffer = (key: string, offer: FileOfferSignal): AppThunk<Promise<void>> => async (dispatch) => {
  const id = peerMessageId(offer.id);

  if (!id) {
    return;
  }

  await dispatch(loadMessages(key, [id, offer.replyTo]));

  const known = dispatch(findMessage(key, id));

  const awaited = () => {
    const ids = awaitedFiles.get(key) ?? new Set<string>();

    ids.add(id);
    awaitedFiles.set(key, ids);
  };

  if (known) {
    if (known.kind === MessageKind.File && known.from === MessageAuthor.Peer && known.status !== FileStatus.Done) {
      dispatch(fileOfferedAgain({ key, id, offer }));
      awaited();
    }

    if (known.kind === MessageKind.Deleted && known.from === MessageAuthor.Peer) {
      awaited();
    }

    return;
  }

  const { name, size, mime, making, note, frame, caption } = offer;

  dispatch(fileAdded({
    key,
    file: {
      id,
      from: MessageAuthor.Peer,
      name,
      size,
      mime,
      url: null,
      transferred: 0,
      status: FileStatus.Transferring,
      ...stamp(),
      ...(making ? { making: 0 } : {}),
      ...(note ? { note } : {}),
      ...(frame ? { frame } : {}),
      ...(caption === undefined ? {} : { caption }),
      ...(offer.edited ? { edited: offer.edited, editedAt: now() } : {}),
      ...answerOf(offer),
      ...forwardedField(offer),
    },
  }));
  awaited();
  dispatch(unreadArrived({ key, id }));
};
