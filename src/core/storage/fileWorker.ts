// The file worker (see fileStore): saves, reads and fingerprints files' content away from the page, where the
// browser's synchronous file access works. Each request is answered on its own; work on one content runs in order.
import { createFileOps } from './fileOps.ts';
import { type FileAnswer, type FileMessage, FileOp, type FileReply, type FileRequest } from './fileTypes.ts';
import { MissingPiece } from './MissingPiece.ts';

const ops = createFileOps();

const handle = (request: FileRequest): Promise<FileAnswer> | FileAnswer => {
  switch (request.op) {
    case FileOp.Open:
      return ops.open(request.key, request.place, request.moving);
    case FileOp.Fingerprint:
      return ops.fingerprint(request.file);
    case FileOp.Write:
      return ops.write(request.blob, request.file);
    case FileOp.WritePiece:
      return ops.writePiece(request.blob, request.n, request.last, request.plain);
    case FileOp.Read:
      return ops.read(request.shape, request.n);
    case FileOp.Have:
      return ops.have(request.shape, request.place);
    case FileOp.Copy:
      return ops.copy(request.shape, request.first, request.count);
    case FileOp.Owners:
      return ops.owners(request.place);
    case FileOp.Remove:
      return ops.remove(request.place, request.blobs);
    case FileOp.Close:
      return ops.close();
    default:
      throw new Error('Saved files: bad request');
  }
};

const scope = self as unknown as {
  postMessage: (reply: FileReply, transfer?: Transferable[]) => void;
  onmessage: ((event: MessageEvent<FileMessage>) => void) | null;
};

scope.onmessage = ({ data: { id, request } }) => {
  void (async () => {
    try {
      const answer = await handle(request);

      scope.postMessage({ id, answer }, answer instanceof Uint8Array ? [answer.buffer] : []);
    } catch (err) {
      scope.postMessage({ id, error: String((err as Error)?.message ?? err), missing: err instanceof MissingPiece });
    }
  })();
};
