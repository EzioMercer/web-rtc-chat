import type { ComponentProps } from 'react';
import { NoteType } from '../../../core/chat/types.ts';
import { Later } from '../../../ui/Later/Later.tsx';
import { PartBoundary } from '../../../ui/PartBoundary/PartBoundary.tsx';
import type { NoteBubble } from '../NoteBubble/NoteBubble.tsx';
import { notesFile } from '../notesFile.ts';
import styles from './NoteFile.module.css';

// A voice or round video message (see NoteBubble), its place as big until its part of the app is here.
export const NoteFile = (note: ComponentProps<typeof NoteBubble>) => {
  const { file } = note;

  return (
    <PartBoundary of={file.url}>
      <Later
        file={notesFile}
        wait={<div className={file.note?.type === NoteType.Video ? styles.round : styles.voice}>{note.room}</div>}
      >
        {({ NoteBubble: Bubble }) => <Bubble {...note} />}
      </Later>
    </PartBoundary>
  );
};
