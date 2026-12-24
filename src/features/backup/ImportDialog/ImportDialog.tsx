import { useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { BACKUP_SPEED } from '../../../core/backup/BACKUP_SPEED.ts';
import { openBackup } from '../../../core/backup/openBackup.ts';
import { readBackupPreview } from '../../../core/backup/readBackupPreview.ts';
import type { RestorePlan } from '../../../core/backup/RestorePlan.ts';
import { type ProtectionChoice, ProtectionMode } from '../../../core/identity/types.ts';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { hasMessages } from '../../../store/chat/hasMessages.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import { errorMessage } from '../../../store/thunks/app/errorMessage.ts';
import { bringMissing } from '../../../store/thunks/backup/bringMissing.ts';
import { importBackup } from '../../../store/thunks/backup/importBackup.ts';
import { openRestored } from '../../../store/thunks/backup/openRestored.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import { formatWait } from '../../../utils/formatWait.ts';
import { resultText } from '../resultText.ts';
import { ProtectionPicker } from '../../setup/ProtectionPicker/ProtectionPicker.tsx';
import styles from '../backup.module.css';
import { ButtonType } from '../../../ui/Button/ButtonType.ts';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { CallStatus } from '../../../store/call/types.ts';
import { TextFieldType } from '../../../ui/TextField/TextFieldType.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { Rich } from '../../../ui/Rich/Rich.tsx';
import type { PlainKey, TextRef } from '../../../core/i18n/types.ts';
import { shownName } from '../../../core/contacts/shownName.ts';
import { ErrorText } from '../../../ui/ErrorText/ErrorText.tsx';
import { AutoComplete } from '../../../ui/TextField/AutoComplete.ts';
import { chatOf } from '../../../core/chat/chatOf.ts';

type Props = {
  // On the setup screen: the backup becomes a new identity, protected as chosen here.
  fresh: boolean;
  onClose: () => void;
  // Opened in place of Settings: back to it (also when the restore is done).
  onBack?: () => void;
};

type Preview = Awaited<ReturnType<typeof readBackupPreview>>;

// What to do when a chat from the backup has the same name as a different contact on this device.
enum Clash {
  KeepDevice,
  KeepBackup,
  KeepBoth,
}

const CLASH_OPTIONS: { value: Clash; key: PlainKey }[] = [
  { value: Clash.KeepDevice, key: 'import.keepDevice' },
  { value: Clash.KeepBackup, key: 'import.keepBackup' },
  { value: Clash.KeepBoth, key: 'import.keepBoth' },
];

// Above this, a temporary identity is warned that everything restored has to fit in memory.
const MEMORY_WARNING_BYTES = 500 * 1024 * 1024;

const NONE: Contact[] = [];

// Two contacts shown by the same name (one with none, shown as "New contact", clashes with nobody).
const sameName = (a: string, b: string) => a.trim() !== '' && a.trim().toLowerCase() === b.trim().toLowerCase();

// Restores a backup file: choose the file, open it with its password, choose which chats (and whether with media),
// and answer for chats whose name is already taken here. Chats from the backup replace the same chats here; other
// chats on this device stay. Once the messages are here, the files come in the background (see BackupJob) and the
// window can be closed. A backup restored here before whose files didn't all come can bring only those.
export const ImportDialog = ({ fresh, onClose, onBack }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const clashOptions = CLASH_OPTIONS.map(option => ({ value: option.value, label: t(option.key) }));
  const contacts = useAppSelector(state => state.contacts.list);
  const device = fresh ? NONE : contacts;
  // Notes here would be replaced.
  const notesHere = useAppSelector(state => !fresh && hasMessages(chatOf(state.chat, NOTES_KEY)));
  const temporary = useAppSelector(state => state.app.mode === ProtectionMode.Temporary);
  const inCall = useAppSelector(state => state.call.status !== CallStatus.Idle);
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const questionId = useId();
  const [password, setPassword] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [media, setMedia] = useState(true);
  const [answers, setAnswers] = useState<Record<string, Clash>>({});
  const [sameForAll, setSameForAll] = useState(true);
  const [allAnswer, setAllAnswer] = useState(Clash.KeepBoth);
  const [busy, setBusy] = useState(false);
  // Asking first, when a call would end; holds the protection chosen for the restore.
  const [asking, setAsking] = useState<{ choice: ProtectionChoice | null } | null>(null);
  const [error, setError] = useState<TextRef | null>(null);
  // Restored; on the setup screen, with this protection.
  const [done, setDone] = useState<{ mode: ProtectionMode | null } | null>(null);
  const format = useFormat();
  const missing = useAppSelector(state => state.backup.missing);
  // This backup was restored here before, and some of its files aren't here yet.
  const unfinished = missing.find(({ id }) => id === preview?.info.id);
  // Restore all of it again all the same.
  const [everything, setEverything] = useState(false);
  const filesComing = useAppSelector(state => state.backup.job !== null);
  // Some of its files didn't come.
  const result = useAppSelector(state => state.backup.result);

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;

    e.target.value = '';
    setError(null);

    if (!picked) {
      return;
    }

    try {
      (await openBackup(picked)).reader.cancel();
      setFile(picked);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const open = async (e: FormEvent) => {
    e.preventDefault();

    if (!file) {
      return;
    }

    setBusy(true);
    setError(null);

    try {
      setPreview(await readBackupPreview(file, password));
    } catch (err) {
      setError(errorMessage(err));
    }

    setBusy(false);
  };

  // Notes first, as in the chat list; they have no name of their own, so they clash with nobody.
  const notes = preview?.info.notes;
  const chats = [...(notes ? [{ ...notes, id: NOTES_KEY, name: '' }] : []), ...preview?.info.chats ?? []];
  const included = chats.filter(chat => !skipped.has(chat.id));
  const clashes = included.flatMap((chat) => {
    const other = device.find(contact => contact.id !== chat.id && sameName(shownName(contact), chat.name));

    return other ? [{ chat, other }] : [];
  });

  // One answer for all clashes (also when there is only one), or one per chat.
  const oneAnswer = sameForAll || clashes.length === 1;

  const answerFor = (id: string) => (oneAnswer ? allAnswer : answers[id] ?? Clash.KeepBoth);

  const hasMedia = chats.some(chat => chat.media && chat.mediaBytes > 0);
  const mediaBytes = included.reduce((sum, chat) => sum + (media ? chat.mediaBytes : 0), 0);

  const toggle = (id: string, include: boolean) => setSkipped((current) => {
    const next = new Set(current);

    if (include) {
      next.delete(id);
    } else {
      next.add(id);
    }

    return next;
  });

  const askRestore = (choice: ProtectionChoice | null) => {
    if (inCall) {
      setAsking({ choice });
    } else {
      void restore(choice);
    }
  };

  const restore = async (choice: ProtectionChoice | null) => {
    if (!file || !preview) {
      return;
    }

    setAsking(null);

    const plan: RestorePlan = {
      include: new Set(included.map(chat => chat.id).filter(id => !clashes.some(
        clash => clash.chat.id === id && answerFor(id) === Clash.KeepDevice,
      ))),
      media,
      remove: new Set(clashes.filter(clash => answerFor(clash.chat.id) === Clash.KeepBackup).map(c => c.other.id)),
    };

    setBusy(true);
    setError(null);

    const failed = await dispatch(importBackup(file, preview, plan, choice));

    setBusy(false);

    if (failed) {
      setError(failed);
    } else {
      setDone({ mode: choice?.mode ?? null });
    }
  };

  const bring = async () => {
    if (!file || !preview) {
      return;
    }

    setBusy(true);
    setError(null);

    const failed = await dispatch(bringMissing(file, preview));

    setBusy(false);

    if (failed) {
      setError(failed);
    } else {
      setDone({ mode: null });
    }
  };

  // A new identity opens only now (the setup screen and this dialog go away with it).
  const finish = () => {
    if (done?.mode !== null && done?.mode !== undefined) {
      dispatch(openRestored(done.mode));
    } else {
      (onBack ?? onClose)();
    }
  };

  const chooseFile = (
    <>
      <p className={styles.text}>{t(fresh ? 'import.chooseFresh' : 'import.choose')}</p>
      <input ref={inputRef} type="file" hidden onChange={e => void pick(e)} />
      <Button variant={ButtonVariant.Secondary} onClick={() => inputRef.current?.click()}>
        {t(file ? 'import.chooseAnother' : 'import.chooseFile')}
      </Button>
      {file && (
        <p className={styles.muted}>{t('import.fileInfo', { name: file.name, size: { bytes: file.size } })}</p>
      )}
    </>
  );

  const body = () => {
    if (done) {
      return (
        <>
          {result && !filesComing
            ? <p className={styles.text}>{Object.values(resultText(t, result)).join(' ')}</p>
            : <p className={styles.text}>{t(filesComing ? 'import.filesComing' : 'import.restored')}</p>}
          <p className={styles.notice}>
            <Rich text={t('import.oneDevice')} parts={{ bold: <b>{t('import.oneDeviceBold')}</b> }} />
          </p>
          <Button wide onClick={finish}>{t('import.done')}</Button>
        </>
      );
    }

    if (!preview) {
      return (
        <form className={styles.form} onSubmit={e => void open(e)}>
          {chooseFile}
          {file && (
            <TextField
              label={t('import.password')}
              type={TextFieldType.Password}
              value={password}
              autoFocus
              autoComplete={AutoComplete.CurrentPassword}
              error={error && t(error)}
              onChange={setPassword}
            />
          )}
          {error && !file && <ErrorText>{t(error)}</ErrorText>}
          {file && (
            <Button type={ButtonType.Submit} wide disabled={busy || !password}>
              {t(busy ? 'import.opening' : 'import.open')}
            </Button>
          )}
        </form>
      );
    }

    if (unfinished && !everything) {
      const { files, bytes } = unfinished;

      return (
        <>
          <p className={styles.text}>{t('import.unfinished', { count: files, size: { bytes } })}</p>
          {error && <ErrorText>{t(error)}</ErrorText>}
          <Button wide disabled={busy} onClick={() => void bring()}>{t('import.bringFiles')}</Button>
          <Button variant={ButtonVariant.Ghost} disabled={busy} onClick={() => setEverything(true)}>
            {t('import.everything')}
          </Button>
        </>
      );
    }

    const wait = formatWait(2000 + (file?.size ?? 0) / BACKUP_SPEED);

    return (
      <>
        <p className={styles.text}>
          {t('import.summary', { count: chats.length, size: { bytes: file?.size ?? 0 }, time: wait })}
        </p>
        {missing.length > 0 && !unfinished && (
          <p className={styles.notice}>{t('import.otherBackup', { date: format.date(missing[0].at, true) })}</p>
        )}
        <div className={styles.chats}>
          {chats.map(chat => (
            <div key={chat.id} className={styles.chat}>
              <span className={styles.chatName}>
                <Checkbox checked={!skipped.has(chat.id)} onChange={include => toggle(chat.id, include)}>
                  {chat.id === NOTES_KEY ? t('notes.title') : chat.name || t('contacts.defaultName')}
                </Checkbox>
              </span>
              <span className={styles.chatSize}>
                {chat.media && chat.mediaBytes
                  ? t('import.chatMedia', {
                      messages: { key: 'import.chatMessages', values: { count: chat.messages } },
                      size: { bytes: chat.mediaBytes },
                    })
                  : t('import.chatMessages', { count: chat.messages })}
              </span>
              {(chat.id === NOTES_KEY ? notesHere : device.some(contact => contact.id === chat.id)) && (
                <span className={styles.muted}>{t('import.replaces')}</span>
              )}
            </div>
          ))}
        </div>
        {hasMedia && (
          <Checkbox checked={media} onChange={setMedia}>{t('import.media')}</Checkbox>
        )}
        {clashes.length > 0 && (
          <div className={styles.question}>
            <p id={questionId}>
              {clashes.length === 1
                ? t('import.clashOne', { name: clashes[0].chat.name })
                : t('import.clashMany', { count: clashes.length })}
            </p>
            {clashes.length > 1 && (
              <Checkbox checked={sameForAll} onChange={setSameForAll}>{t('import.sameForAll')}</Checkbox>
            )}
            {oneAnswer
              ? (
                  <SegmentedControl
                    labelledBy={questionId}
                    options={clashOptions}
                    value={allAnswer}
                    wide
                    onChange={setAllAnswer}
                  />
                )
              : clashes.map(({ chat }) => (
                  <div key={chat.id} className={styles.chat}>
                    <span className={styles.chatName}>{chat.name}</span>
                    <SegmentedControl
                      label={chat.name}
                      options={clashOptions}
                      value={answerFor(chat.id)}
                      onChange={value => setAnswers(current => ({ ...current, [chat.id]: value }))}
                    />
                  </div>
                ))}
          </div>
        )}
        {(temporary || fresh) && media && mediaBytes > MEMORY_WARNING_BYTES && (
          <p className={styles.notice}>
            {t(fresh ? 'import.memoryFresh' : 'import.memory')}
          </p>
        )}
        {!fresh && (
          <p className={styles.notice}>
            <Rich
              text={t(inCall ? 'import.offlineCall' : 'import.offline')}
              parts={{ bold: <b>{t('import.offlineBold')}</b> }}
            />
          </p>
        )}
        {fresh
          ? (
              <>
                <p className={styles.text}>{t('import.protect')}</p>
                <ProtectionPicker
                  submitLabel={t('import.restore')}
                  busy={busy}
                  error={error}
                  onSubmit={askRestore}
                />
              </>
            )
          : (
              <>
                {error && <ErrorText>{t(error)}</ErrorText>}
                <Button wide disabled={busy || !included.length} onClick={() => askRestore(null)}>
                  {t('import.restore')}
                </Button>
              </>
            )}
      </>
    );
  };

  return (
    <>
      <Dialog
        title={t('import.title')}
        // Restored on the setup screen, any way out opens the app: the identity is there.
        onClose={done !== null && done.mode !== null ? finish : onClose}
        onBack={onBack}
        busy={busy}
      >
        <div className={styles.form}>{body()}</div>
      </Dialog>
      {asking && (
        <ConfirmDialog
          title={t('import.endCall.title')}
          confirmLabel={t('import.endCall.confirm')}
          onConfirm={() => void restore(asking.choice)}
          onCancel={() => setAsking(null)}
        >
          {t('import.endCall.text')}
        </ConfirmDialog>
      )}
    </>
  );
};
