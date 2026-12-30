import { DAMAGED } from './config.ts';
import { isKeptSpeech } from './isKeptSpeech.ts';
import type { BackupContent, ContentsRecord, FilesRecord, SpeechRecord } from './types.ts';
import { AppError } from '../i18n/AppError.ts';
import { SpeechState } from '../speech/SpeechState.ts';
import type { SpeechRow } from '../speech/types.ts';

const HASH = /^[0-9a-f]{64}$/;
const ID = /^[\w.-]{1,70}$/;

const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

// The contents and files listed in a backup's text, checked as they are read: anything that isn't what writeText
// writes means a damaged file.
export const readContents = () => {
  const contents = new Map<number, BackupContent>();
  // Each chat's file messages with content, and its number.
  const files = new Map<string, Map<string, number>>();
  // What is said in some of them.
  const speech = new Map<number, SpeechRow>();

  return {
    contents,
    files,
    speech,
    addContents: (record: Partial<ContentsRecord>) => {
      if (!Array.isArray(record.contents)) {
        throw new AppError(DAMAGED);
      }

      record.contents.forEach(({ id, size, hash }) => {
        if (!isCount(id) || contents.has(id) || !isCount(size) || typeof hash !== 'string' || !HASH.test(hash)) {
          throw new AppError(DAMAGED);
        }

        contents.set(id, { id, size, hash });
      });
    },
    addFiles: ({ chat, files: list }: FilesRecord) => {
      const ofChat = files.get(chat) ?? new Map<string, number>();

      if (!Array.isArray(list)) {
        throw new AppError(DAMAGED);
      }

      list.forEach(([id, content]) => {
        if (typeof id !== 'string' || !ID.test(id) || ofChat.has(id) || !isCount(content)) {
          throw new AppError(DAMAGED);
        }

        ofChat.set(id, content);
      });
      files.set(chat, ofChat);
    },
    addSpeech: (record: Partial<SpeechRecord>) => {
      if (!Array.isArray(record.speech)) {
        throw new AppError(DAMAGED);
      }

      record.speech.forEach(([id, row]) => {
        if (!isCount(id) || speech.has(id) || !isKeptSpeech(row)) {
          throw new AppError(DAMAGED);
        }

        speech.set(id, row.state === SpeechState.Written ? row : { state: row.state, language: '', data: '' });
      });
    },
    // Once the text is complete: every file's content, and every text's, is one of those listed.
    check: () => {
      const used = [...speech.keys(), ...[...files.values()].flatMap(ofChat => [...ofChat.values()])];

      if (used.some(content => !contents.has(content))) {
        throw new AppError(DAMAGED);
      }
    },
  };
};
