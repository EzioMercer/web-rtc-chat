import { type FileMessage, FileStatus, MessageAuthor } from '../../../core/chat/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useRestoringText } from '../../../hooks/useRestoringText.ts';
import { useT } from '../../../hooks/useT.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { cx } from '../../../utils/cx.ts';
import { useFileUrl } from '../../chat/FileBubble/useFileUrl.ts';
import { fileStateText } from '../../chat/fileStateText.ts';
import { openFile } from '../../chat/openFile.ts';
import { shortFileName } from '../../chat/shortFileName.ts';
import styles from './ContactShelf.module.css';
import { ShelfLine } from './ShelfLine.tsx';
import type { LineProps } from './types.ts';

type Props = LineProps & {
  file: FileMessage;
};

// A file on the list: a tap on its name opens it, as in the chat (see openFile), once it is here.
export const FileLine = ({ file: message, ...line }: Props) => {
  const t = useT();
  const format = useFormat();
  const restoring = useRestoringText(line.chat, message.id);
  const { ref, error, openable } = useFileUrl(line.chat, message, false);
  const file: FileMessage = error === null ? message : { ...message, status: FileStatus.Failed, error };
  const state = fileStateText(t, file, restoring);
  // How big theirs will be isn't known while they make it smaller.
  const sizeKnown = file.making === undefined || file.from === MessageAuthor.Me;
  const label = (
    <>
      <Icon name="file" size={22} />
      <span className={styles.name} title={file.name} dir="auto">{shortFileName(file.name)}</span>
    </>
  );

  return (
    <ShelfLine {...line} message={file} ref={ref}>
      {openable
        ? (
            <button className={styles.open} type="button" onClick={() => openFile(line.chat, message)}>{label}</button>
          )
        : <span className={styles.open}>{label}</span>}
      <span className={styles.when}>
        {state !== null && (
          <span className={cx(file.status === FileStatus.Failed && restoring === null && styles.failed)}>
            {sizeKnown ? `${state} · ` : state}
          </span>
        )}
        {sizeKnown && format.bytes(file.size)}
      </span>
    </ShelfLine>
  );
};
