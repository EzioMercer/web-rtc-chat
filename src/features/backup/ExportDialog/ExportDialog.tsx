import { useEffect, useEffectEvent, useState } from 'react';
import { type ContentSize, measureBackup } from '../../../core/backup/measureBackup.ts';
import { scanChats } from '../../../core/backup/scanChats.ts';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { hasMessages } from '../../../store/chat/hasMessages.ts';
import { mapStore } from '../../../core/map/mapStore.ts';
import { ProtectionMode } from '../../../core/identity/types.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { exportBackup } from '../../../store/thunks/backup/exportBackup.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import { formatWait } from '../../../utils/formatWait.ts';
import { ConfirmIdentity } from '../ConfirmIdentity/ConfirmIdentity.tsx';
import { NewPasswordFields } from '../NewPasswordFields/NewPasswordFields.tsx';
import styles from '../backup.module.css';
import { CallStatus } from '../../../store/call/types.ts';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { ManualStatus } from '../../../store/manual/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { Rich } from '../../../ui/Rich/Rich.tsx';
import type { TextRef } from '../../../core/i18n/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { ErrorText } from '../../../ui/ErrorText/ErrorText.tsx';
import { chatOf } from '../../../core/chat/chatOf.ts';

type Props = {
  onClose: () => void;
  // Opened in place of Settings: back to it (also Cancel and Done).
  onBack?: () => void;
};

type Estimate = Awaited<ReturnType<typeof measureBackup>>;

type Choice = { include: boolean; media: boolean };

// Opening the file and making the password's key take about this long, whatever the size.
const START_MS = 2000;

// Chooses what goes into a backup and makes it: text only or with media (files, voice and video messages), for
// all chats or each on its own, and the password that locks the file.
export const ExportDialog = ({ onClose, onBack }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const format = useFormat();
  const mode = useAppSelector(state => state.app.mode);
  const contacts = useAppSelector(state => state.contacts.list);
  const loaded = useAppSelector(state => state.chat);
  // Notes first, unless empty: restored empty, they would only delete the other device's.
  const chats = [
    ...(hasMessages(chatOf(loaded, NOTES_KEY)) ? [{ id: NOTES_KEY, name: t('notes.title') }] : []),
    ...contacts.map(contact => ({ id: contact.id, name: contactName(contact, t) })),
  ];
  const inCall = useAppSelector(state => state.call.status !== CallStatus.Idle);
  const manual = useAppSelector(state => state.manual.status === ManualStatus.Connected);
  const [confirmed, setConfirmed] = useState(mode !== ProtectionMode.Passkey && mode !== ProtectionMode.Passphrase);
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  // The saved map's size (0: none), and whether it goes in: off unless chosen, as it is only pictures of places.
  const [mapBytes, setMapBytes] = useState(0);
  const [withMap, setWithMap] = useState(false);
  const [media, setMedia] = useState(true);
  const [perChat, setPerChat] = useState(false);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  // Asking first, when a call or connection would end.
  const [asking, setAsking] = useState(false);
  // undefined: not made yet; null: made; text: what went wrong.
  const [result, setResult] = useState<TextRef | null | undefined>(undefined);

  // Measured once, when the dialog opens: the app goes offline before the backup, so nothing changes meanwhile.
  const measureChats = useEffectEvent(() => {
    void scanChats(chats.map(({ id }) => id), loaded)
      .then(({ scans, sample }) => measureBackup(scans, sample))
      .then(setEstimate, (err: unknown) => console.error('The backup could not be measured', err));
    void mapStore.size().then(setMapBytes, () => setMapBytes(0));
  });

  useEffect(() => {
    measureChats();
  }, []);

  const choiceFor = (id: string): Choice => (perChat ? choices[id] : undefined) ?? { include: true, media };

  const chosen = chats.filter(({ id }) => choiceFor(id).include);

  // Chats' text and content, each content once however many messages of the chosen chats use it.
  const measure = (picks: [string, boolean][]) => {
    const contents = new Map<string, ContentSize>();
    let size = 0;
    let work = 0;

    picks.forEach(([id, withMedia]) => {
      const chat = estimate?.sizes[id];

      size += chat?.text ?? 0;
      work += chat?.textWork ?? 0;

      if (chat && withMedia) {
        Object.entries(chat.contents).forEach(([key, content]) => contents.set(key, content));
      }
    });
    contents.forEach((content) => {
      size += content.size;
      work += content.work;
    });

    return { size, work };
  };

  const total = (pick: (id: string) => boolean | null) => {
    const map = withMap ? mapBytes : 0;
    const { size, work } = measure(chats.map(({ id }) => id).filter(id => pick(id) !== null)
      .map(id => [id, Boolean(pick(id))]));
    const bytes = size + map;
    const time = formatWait(START_MS + (work + map) / (estimate?.speed ?? 1));

    return t('export.estimate', { size: { bytes }, time });
  };

  const sizeLabel = (id: string, choice: Choice) => {
    if (!choice.include) {
      return '—';
    }

    const shown = hasMessages(chatOf(loaded, id));

    return shown ? format.bytes(measure([[id, choice.media]]).size) : t('export.noMessages');
  };

  // Changing the main choice applies it to every chat again.
  const chooseMedia = (value: boolean) => {
    setMedia(value);
    setChoices(current => Object.fromEntries(Object.entries(current).map(([id, c]) => [id, { ...c, media: value }])));
  };

  const setChoice = (id: string, change: Partial<Choice>) => {
    setChoices(current => ({ ...current, [id]: { ...choiceFor(id), ...current[id], ...change } }));
  };

  const start = async () => {
    setAsking(false);
    setBusy(true);
    setResult(await dispatch(exportBackup(
      chosen.map(({ id }) => ({ id, media: choiceFor(id).media })),
      password,
      withMap && mapBytes > 0,
    )));
    setBusy(false);
  };

  const body = () => {
    if (!confirmed) {
      return <ConfirmIdentity onConfirmed={() => setConfirmed(true)} />;
    }

    if (result === null) {
      return (
        <>
          <p className={styles.text}>{t('export.saving')}</p>
          <p className={styles.notice}>
            <Rich text={t('export.oneDevice')} parts={{ bold: <b>{t('export.oneDeviceBold')}</b> }} />
          </p>
          <Button wide onClick={onBack ?? onClose}>{t('export.done')}</Button>
        </>
      );
    }

    return (
      <>
        <p className={styles.text}>{t('export.intro')}</p>
        <SegmentedControl
          label={t('export.title')}
          options={[{ value: 0, label: t('export.textOnly') }, { value: 1, label: t('export.textMedia') }]}
          value={media ? 1 : 0}
          wide
          onChange={value => chooseMedia(value === 1)}
        />
        <dl className={styles.sizes}>
          <dt>{t('export.textOnly')}</dt>
          <dd>{estimate ? total(() => false) : '…'}</dd>
          <dt>{t('export.textMedia')}</dt>
          <dd>{estimate ? total(() => true) : '…'}</dd>
        </dl>
        {mapBytes > 0 && (
          <Checkbox checked={withMap} onChange={setWithMap}>
            {t('export.map', { size: { bytes: mapBytes } })}
          </Checkbox>
        )}
        <Checkbox checked={perChat} onChange={setPerChat}>{t('export.perChat')}</Checkbox>
        {perChat && (
          <div className={styles.chats}>
            {chats.map(({ id, name }) => {
              const choice = choiceFor(id);

              return (
                <div key={id} className={styles.chat}>
                  <span className={styles.chatName}>
                    <Checkbox checked={choice.include} onChange={include => setChoice(id, { include })}>
                      {name}
                    </Checkbox>
                  </span>
                  <SegmentedControl
                    label={name}
                    options={[{ value: 0, label: t('export.text') }, { value: 1, label: t('export.media') }]}
                    value={choice.media ? 1 : 0}
                    onChange={value => setChoice(id, { media: value === 1 })}
                  />
                  <span className={styles.chatSize}>
                    {sizeLabel(id, choice)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
        {perChat && (
          <p className={styles.muted}>
            {t('export.chosen', { total: total(id => (choiceFor(id).include ? choiceFor(id).media : null)) })}
          </p>
        )}
        <NewPasswordFields
          password={password}
          repeat={repeat}
          onChange={(next, again) => {
            setPassword(next);
            setRepeat(again);
          }}
        />
        <p className={styles.notice}>
          <Rich
            text={t(inCall ? 'export.offlineCall' : 'export.offline')}
            parts={{ bold: <b>{t('export.offlineBold')}</b> }}
          />
        </p>
        {result && <ErrorText>{t(result)}</ErrorText>}
        <Button
          wide
          disabled={busy || !estimate || !chosen.length || !password || password !== repeat}
          onClick={() => (inCall || manual ? setAsking(true) : void start())}
        >
          {t('export.make')}
        </Button>
        {!chats.length && <p className={styles.muted}>{t('export.nothing')}</p>}
        {loaded[MANUAL_KEY] && <p className={styles.muted}>{t('export.manual')}</p>}
        <Button variant={ButtonVariant.Ghost} onClick={onBack ?? onClose}>{t('common.cancel')}</Button>
      </>
    );
  };

  return (
    <>
      <Dialog title={t('export.title')} onClose={onClose} onBack={onBack} busy={busy}>
        <div className={styles.form}>{body()}</div>
      </Dialog>
      {asking && (
        <ConfirmDialog
          title={t('export.endCall.title')}
          confirmLabel={t('export.endCall.confirm')}
          onConfirm={() => void start()}
          onCancel={() => setAsking(false)}
        >
          {t('export.endCall.text')}
        </ConfirmDialog>
      )}
    </>
  );
};
