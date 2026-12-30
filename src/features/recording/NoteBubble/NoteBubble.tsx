import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { type FileMessage, NoteType } from '../../../core/chat/types.ts';
import type { TimeRange } from '../../../core/speech/types.ts';
import { announce } from '../../../ui/Hidden/announce.ts';
import { hasKeyboard } from '../../../utils/hasKeyboard.ts';
import type { Lit } from '../../chat/MessageRow/types.ts';
import { NoteState } from '../../speech/NoteState/NoteState.tsx';
import { ShowTextButton } from '../../speech/ShowTextButton/ShowTextButton.tsx';
import { SpokenText } from '../../speech/SpokenText/SpokenText.tsx';
import { useNoteSpeech } from '../../speech/useNoteSpeech.ts';
import { VideoNoteBubble } from '../VideoNoteBubble/VideoNoteBubble.tsx';
import { VoiceBubble } from '../VoiceBubble/VoiceBubble.tsx';
import styles from './NoteBubble.module.css';
import { NoteMeta } from './NoteMeta.tsx';
import { useChosenTimes } from './useChosenTimes.ts';
import { useNoteSound } from './useNoteSound.ts';

type Props = {
  chat: string;
  file: FileMessage;
  // Keeps the last line clear of the time in the bubble's corner.
  room?: ReactNode;
  // Words of it, or a part of its sound, gone to.
  lit?: Lit;
  // On a contact's page only the sound shows.
  soundOnly?: boolean;
};

const NONE: TimeRange[] = [];

// A voice or round video message, and under it what is said in it, once it is written out (see core/speech): a text
// like any other, whose words and sound go together. The word being said is lit up; a mouse's click on a word goes
// there; the part of the sound with the words selected, or gone to from a quote or a search, stands out, and the sound
// waits at its beginning.
export const NoteBubble = ({ chat, file, room, lit, soundOnly = false }: Props) => {
  const { id, url, note } = file;
  const round = note?.type === NoteType.Video;
  const duration = note?.duration ?? 0;
  const [media, setMedia] = useState<HTMLMediaElement | null>(null);
  const lines = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const sound = useNoteSound(media, round, duration);
  const { work, trouble } = useNoteSpeech(chat, id);
  const speech = soundOnly ? undefined : file.speech;
  const chosen = useChosenTimes(words, speech, sound.choose);
  const goneTo = lit?.range;
  const from = goneTo?.from;
  const marks = chosen.length ? chosen : goneTo ? [goneTo] : NONE;
  const isLines = !soundOnly && (speech !== undefined || work !== undefined || trouble !== undefined);

  const go = useEffectEvent(sound.go);

  useEffect(() => {
    if (from !== undefined) {
      go(from);
    }
  }, [from]);

  // The user asked for the text: what became of that is said, where no focus goes to it (see ShowTextButton).
  const working = work !== undefined;

  useEffect(() => {
    const element = lines.current;

    if (!working || !element || hasKeyboard()) {
      return undefined;
    }

    return () => {
      if (element.isConnected) {
        announce(element.innerText);
      }
    };
  }, [working]);

  const time = sound.playing || (sound.active && sound.position > 0) ? sound.position : duration;
  const meta = <NoteMeta chat={chat} file={file} time={time} />;
  const button = !soundOnly && url && !speech && !trouble
    ? <ShowTextButton note={{ chat, id }} working={work !== undefined} />
    : null;

  return (
    <div className={round ? styles.round : styles.voice}>
      {round
        ? (
            <VideoNoteBubble
              chat={chat}
              file={file}
              sound={sound}
              marks={marks}
              mediaRef={setMedia}
              meta={meta}
              action={button}
            />
          )
        : (
            <VoiceBubble
              file={file}
              sound={sound}
              marks={marks}
              mediaRef={setMedia}
              meta={(
                <>
                  {meta}
                  {!isLines && room}
                </>
              )}
              action={button}
            />
          )}
      {isLines && (
        <div ref={lines} className={styles.lines}>
          {speech && speech.text !== '' && (
            <SpokenText
              ref={words}
              speech={speech}
              lit={lit}
              position={sound.active && sound.position > 0 && !marks.length ? sound.position : null}
              onWord={sound.go}
            />
          )}
          <NoteState note={{ chat, id }} speech={speech} work={work} trouble={trouble} room={room} />
        </div>
      )}
    </div>
  );
};
