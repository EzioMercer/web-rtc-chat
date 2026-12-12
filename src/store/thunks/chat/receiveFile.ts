import { createInflater } from '../../../core/compression/createInflater.ts';
import { attachReceived } from '../../../core/history/attachReceived.ts';
import { attachSaved } from '../../../core/history/attachSaved.ts';
import { ContentSink } from '../../../core/history/ContentSink.ts';
import { createContentWriter } from '../../../core/history/createContentWriter.ts';
import { fileIndex } from '../../../core/history/fileIndex.ts';
import { historyState } from '../../../core/history/historyState.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { memoryFileKey } from '../../../core/history/memoryFileKey.ts';
import { memoryFiles } from '../../../core/history/memoryFiles.ts';
import { fileAdded, fileCompleted, fileFailed, fileProgress, fileRestarted } from '../../chat/chatSlice.ts';
import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import type { AppDispatch } from '../../store.ts';
import { noteUnread } from './noteUnread.ts';
import { findMessage } from './findMessage.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { FILE_DONE, FILE_GO, FILE_HAVE, RESEND_MS } from '../../../core/webrtc/config.ts';
import { fileTransfers } from '../../../core/webrtc/fileTransfers.ts';
import { overRelayLimit } from '../../../core/webrtc/overRelayLimit.ts';
import { parseFileMeta } from '../../../core/webrtc/parseFileMeta.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import type { FileMeta } from '../../../core/webrtc/types.ts';
import { FileError, MessageAuthor, FileStatus, MessageKind } from '../../../core/chat/types.ts';
import { now } from '../../../core/time/now.ts';

// Progress is reported to the store at most this often (as a fraction of the file).
const PROGRESS_STEP = 0.01;

// Bytes that travel: the zipped size when it was sent zipped.
const wireSize = (file: FileMeta) => file.packed ?? file.size;

// Receives a file sent by the peer over `channel` and adds it to `key`'s conversation, where its time belongs if it
// waited on their side. Its bytes are unzipped as they come (when it was sent zipped) and saved piece by piece (see
// createContentWriter), so a big file never fills the memory; it must be exactly the size they announced and match
// its fingerprint, or it arrives damaged and what was saved of it goes. They send a file again when the connection
// broke before we confirmed it: one that broke here comes again into the same message, and one we have (or deleted)
// is just confirmed.
// With its fingerprint, content this device keeps once (see saveFileBytes): content we and this contact already
// exchanged isn't sent (FILE_HAVE); content we have from elsewhere comes like any file, but its bytes are only
// checked against the fingerprint and thrown away, and the message points to our copy. Bytes that don't match their
// fingerprint arrive damaged.
// A big file is refused while the connection goes through the TURN relay, also if the path changes mid-way: the
// sender stops it too, but the relay's traffic is ours to pay for, so this side doesn't rely on that.
export const receiveFile = (key: string, channel: RTCDataChannel, dispatch: AppDispatch) => {
  let meta: FileMeta | null = null;
  // Our id for it (see peerMessageId).
  let id = '';
  let received = 0;
  let reported = 0;
  let done = false;
  // We deleted it while it was coming, or a newer copy of it took over.
  let deleted = false;
  // A copy of a file we have: confirmed, and the rest of it ignored.
  let ignoring = false;
  // Its first message came and is being looked at.
  let starting = false;
  let error: FileError | undefined;
  // We have its content: the bytes are only checked against the fingerprint.
  let discard = false;
  let writer: ReturnType<typeof createContentWriter> | null = null;
  let inflater: ReturnType<typeof createInflater> | null = null;

  const drop = () => {
    writer?.cancel();
    inflater?.abort();
  };

  const stop = () => {
    deleted = true;
    drop();
    channel.close();
  };

  // A contact's file is saved as it comes; one of a temporary identity or the manual connection stays in memory.
  const storing = () => isSaving() && historyState.loaded
    && dispatch((_, getState) => getState().contacts.list.some(contact => contact.id === key));

  // Where its bytes go, ready before they come.
  const begin = (file: FileMeta) => {
    const sink = discard ? ContentSink.Discard : storing() ? ContentSink.Store : ContentSink.Memory;
    const output = createContentWriter(file.size, sink, file.mime);

    writer = output;
    inflater = file.packed === undefined ? null : createInflater(bytes => output.add(bytes));
  };

  // The bytes matched content we have: the message points to it. Gone meanwhile: not confirmed, so it comes again.
  const finishKnown = async (file: FileMeta, hash: string) => {
    if (deleted) {
      return;
    }

    if (!await attachSaved(key, id, hash, file.size)) {
      done = false;
      channel.close();

      return;
    }

    dispatch(fileCompleted({ key, id, url: null }));
    channel.send(FILE_DONE);
  };

  const finish = async (file: FileMeta) => {
    const output = writer;

    done = true;

    try {
      if (!output || received !== wireSize(file)) {
        throw new Error('Not the size they announced');
      }

      // Unzipped, it must be exactly the size they announced too: no more (a "zip bomb") and no less.
      await inflater?.end();

      const { hash, row, content } = await output.finish();

      if (file.hash && hash !== file.hash) {
        throw new Error('Not what its fingerprint says');
      }

      if (discard) {
        await finishKnown(file, hash);

        return;
      }

      // Deleted meanwhile.
      if (deleted) {
        output.cancel();

        return;
      }

      if (row) {
        // Nothing is saved any more (the identity went temporary or was deleted): it stops here.
        if (!await attachReceived(key, id, row)) {
          return;
        }

        dispatch(fileCompleted({ key, id, url: null }));
      } else if (content) {
        memoryFiles.set(memoryFileKey(key, id), content);
        dispatch(fileCompleted({ key, id, url: URL.createObjectURL(content) }));
      }

      channel.send(FILE_DONE);
    } catch {
      drop();
      dispatch(fileFailed({ key, id, error: output?.saveFailed() ? FileError.NotSaved : FileError.Damaged }));
      channel.close();
    }
  };

  const refuseIfTooBig = (file: FileMeta) => {
    if (!overRelayLimit(sessions.get(key), wireSize(file))) {
      return false;
    }

    error = FileError.TooBigToReceive;
    channel.close();

    return true;
  };

  // Content this contact and we already exchanged: a file of this chat with it that arrived or went. Only the chat's
  // messages with that content are looked at (see fileIndex), never the whole chat.
  const exchanged = (hash: string, size: number) => dispatch((_, getState) => {
    const list = getState().chat.conversations[key];

    return fileIndex.messagesWith(key, hash, size).some((message) => {
      const file = messageById(list, message);

      return file?.kind === MessageKind.File && file.status === FileStatus.Done;
    });
  });

  // The answer to a file with a fingerprint (see the top).
  const answer = async (file: FileMeta, hash: string) => {
    if (exchanged(hash, file.size) && await attachSaved(key, id, hash, file.size)) {
      done = true;
      ignoring = true;
      dispatch(fileCompleted({ key, id, url: null }));
      channel.send(FILE_HAVE);

      return;
    }

    discard = fileIndex.find(hash, file.size) !== undefined;

    if (deleted || channel.readyState !== 'open') {
      return;
    }

    begin(file);
    channel.send(FILE_GO);

    if (wireSize(file) === 0) {
      void finish(file);
    }
  };

  // The first message, then our answer. The copy we may have, or the message it answers, may be saved but not
  // loaded: they are read first.
  const first = async (data: unknown) => {
    const parsed = parseFileMeta(data);
    const ours = parsed && peerMessageId(parsed.id);

    if (parsed && ours) {
      await dispatch(loadMessages(key, [ours, parsed.replyTo]));
    }

    // start() sets meta (TypeScript can't see that through the call).
    const file = start(parsed) ? meta as FileMeta | null : null;

    if (file && !refuseIfTooBig(file)) {
      await answer(file, file.hash);
    }
  };

  channel.binaryType = 'arraybuffer';

  // Its first message: what file it is.
  const start = (parsed: FileMeta | null) => {
    meta = parsed;
    id = (meta && peerMessageId(meta.id)) ?? '';

    const known = id ? dispatch(findMessage(key, id)) : undefined;

    if (!meta || !id) {
      meta = null;
      channel.close();

      return false;
    }

    // We have it (only our confirmation was lost), or deleted it: they need only the confirmation.
    if (known && (known.kind === MessageKind.Deleted
      || (known.kind === MessageKind.File && known.from === MessageAuthor.Peer && known.status === FileStatus.Done))) {
      meta = null;
      ignoring = true;
      channel.send(FILE_DONE);

      return false;
    }

    // Any other message with this id would be replaced: refused.
    if (known && (known.kind !== MessageKind.File || known.from !== MessageAuthor.Peer)) {
      meta = null;
      channel.close();

      return false;
    }

    // Before it shows: it can be deleted from then on. An older copy still coming stops.
    fileTransfers.get(memoryFileKey(key, id))?.();
    fileTransfers.set(memoryFileKey(key, id), stop);

    if (known) {
      dispatch(fileRestarted({ key, id, packed: meta.packed }));

      return true;
    }

    const { name, size, mime, note, caption, packed, waited, replyTo } = meta;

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
        ...(note ? { note } : {}),
        ...(caption === undefined ? {} : { caption }),
        ...(packed ? { packed } : {}),
        ...(replyTo === undefined ? {} : { replyTo }),
        // They stop sending it again after RESEND_MS: a longer wait counts as sent now (see receivePeerText).
        at: now() - (typeof waited === 'number' && waited > 0 && waited <= RESEND_MS ? waited : 0),
      },
    }));
    dispatch(noteUnread(key, id));

    return true;
  };

  channel.onmessage = (e: MessageEvent) => {
    if (ignoring) {
      return;
    }

    if (!meta) {
      // Nothing else comes before our answer (the sender waits for it).
      if (!starting) {
        starting = true;
        void first(e.data);
      }

      return;
    }

    if (!(e.data instanceof ArrayBuffer) || done || deleted || error || refuseIfTooBig(meta)) {
      return;
    }

    received += e.data.byteLength;

    try {
      // Bytes before we said "go", or more than they announced: wrong from here on.
      if (!writer || received > wireSize(meta)) {
        throw new Error('Not the size they announced');
      }

      if (inflater) {
        inflater.push(e.data);
      } else {
        writer.add(new Uint8Array(e.data));
      }
    } catch {
      done = true;
      drop();
      dispatch(fileFailed({ key, id, error: FileError.Damaged }));
      channel.close();

      return;
    }

    if (received >= wireSize(meta)) {
      void finish(meta);
    } else if (received - reported >= wireSize(meta) * PROGRESS_STEP) {
      reported = received;
      dispatch(fileProgress({ key, id, transferred: received }));
    }
  };

  channel.onclose = () => {
    // Only our own entry: a refused copy has the id of another file, and a deleted or replaced one has none.
    const mine = fileTransfers.get(memoryFileKey(key, id)) === stop;

    if (mine) {
      fileTransfers.delete(memoryFileKey(key, id));
    }

    if (mine && meta && !done) {
      drop();
      dispatch(fileFailed({ key, id, error }));
    }
  };
};
