import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { DateDialog } from '../DateDialog/DateDialog.tsx';
import { Spinner } from '../../../ui/Spinner/Spinner.tsx';
import { useChatPages } from './useChatPages.ts';
import { useToday } from '../../../hooks/useToday.ts';
import { canReply } from '../../../store/chat/canReply.ts';
import { ChatReach } from '../../../store/contacts/ChatReach.ts';
import { reachOf } from '../../../store/contacts/reachOf.ts';
import {
  type DeletedMessage,
  type Message,
  MessageAuthor,
  MessageKind,
  NoteType,
  PinReach,
  type ReplyPart,
} from '../../../core/chat/types.ts';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { fitsPart } from '../../../core/chat/fitsPart.ts';
import { pinReach } from '../../../core/chat/pinReach.ts';
import { canReact } from '../../../core/chat/canReact.ts';
import { pinMessage } from '../../../store/thunks/pin/pinMessage.ts';
import { reactToMessage } from '../../../store/thunks/reaction/reactToMessage.ts';
import { Reactions } from '../Reactions/Reactions.tsx';
import { ReactionDialog } from '../ReactionDialog/ReactionDialog.tsx';
import { DOUBLE_TAP_REACTION } from '../config.ts';
import { doubleTaps } from './doubleTaps.ts';
import { unpinMessage } from '../../../store/thunks/pin/unpinMessage.ts';
import { PinBar } from '../PinBar/PinBar.tsx';
import { pinnedMessages } from '../PinBar/pinnedMessages.ts';
import { deleteMessage } from '../../../store/thunks/chat/deleteMessage.ts';
import { findMessage } from '../../../store/thunks/chat/findMessage.ts';
import { sendAgain } from '../../../store/thunks/chat/sendAgain.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { editStarted, pickStarted, pickToggled, replyStarted } from '../../../store/ui/uiSlice.ts';
import { Hidden } from '../../../ui/Hidden/Hidden.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import { MessageMeta } from '../../../ui/MessageMeta/MessageMeta.tsx';
import { MessageText } from '../MessageText/MessageText.tsx';
import { cx } from '../../../utils/cx.ts';
import { LocationBubble } from '../../location/LocationBubble/LocationBubble.tsx';
import { downloadFile } from '../downloadFile.ts';
import { FileBubble } from '../FileBubble/FileBubble.tsx';
import { ForwardDialog } from '../ForwardDialog/ForwardDialog.tsx';
import { openFile } from '../openFile.ts';
import { MessageAction } from '../MessageMenu/MessageAction.ts';
import { MessageMenu } from '../MessageMenu/MessageMenu.tsx';
import { quotePreview } from '../ReplyQuote/quotePreview.ts';
import { ReplyQuote } from '../ReplyQuote/ReplyQuote.tsx';
import { usePeerName } from '../usePeerName.ts';
import { deleteQuestion } from './deleteQuestion.ts';
import { deletesForEveryone } from './deletesForEveryone.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { messageActions } from './messageActions.ts';
import { canEdit } from '../../../core/chat/canEdit.ts';
import { editedOf } from '../../../core/chat/editedOf.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import { metaFor } from './metaFor.ts';
import styles from './MessageList.module.css';
import { useMessageKeys } from './useMessageKeys.ts';
import { useSeenOnScreen } from './useSeenOnScreen.ts';
import { useSwipeReply } from './useSwipeReply.ts';
import { useRtl } from '../../../hooks/useRtl.ts';
import { useT } from '../../../hooks/useT.ts';
import type { Format } from '../../../core/format/types.ts';
import type { Translate } from '../../../core/i18n/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { now as clock } from '../../../core/time/now.ts';

type Props = {
  convKey: string;
  // The scrolling list, which the conversation shares with what follows the selection in it (see SelectionReply).
  listRef: RefObject<HTMLDivElement | null>;
  // Where the pinned messages' bar goes: under the chat's header (see PinBar).
  pinSlot: HTMLElement | null;
};

const NONE: Message[] = [];

type Point = { x: number; y: number };

const pointOf = (e: MouseEvent | PointerEvent): Point => ({ x: e.clientX, y: e.clientY });

// A message the list draws: a deleted one's marker draws nothing.
type ShownMessage = Exclude<Message, DeletedMessage>;

type DayGroup = {
  // The day's start.
  day: number;
  // The group's key, which stays when more of the day is read: its day, and how many groups of the same day came
  // before it (only a device clock set wrong while the world's time wasn't known can bring a day back).
  key: string;
  // Its first shown message's time, for the label.
  at: number;
  messages: ShownMessage[];
};

// The shown messages by day, a label wherever the day differs from the message above, and where the "Unread
// messages" line goes: before the first shown one from `line` (the message that was the first unread one) on. A
// chat's times only go forward (see pushMessage), so each day shows once and in order; a time that went wrong never
// pulls the messages after it under its label.
const listMarks = (messages: Message[], line: string | null, dayOf: Format['startOfDay']) => {
  const groups: DayGroup[] = [];
  const seen = new Map<number, number>();
  const lineAt = line === null ? -1 : messages.findIndex(message => message.id === line);
  let lineBefore: string | null = null;

  messages.forEach((message, index) => {
    if (message.kind === MessageKind.Deleted) {
      return;
    }

    const day = dayOf(message.at);
    const last = groups.at(-1);

    if (last?.day === day) {
      last.messages.push(message);
    } else {
      const repeats = seen.get(day) ?? 0;

      seen.set(day, repeats + 1);
      groups.push({ day, key: repeats ? `${day}.${repeats}` : String(day), at: message.at, messages: [message] });
    }

    if (lineAt >= 0 && lineBefore === null && index >= lineAt) {
      lineBefore = message.id;
    }
  });

  return { groups, lineBefore };
};

// A touch held longer than this is the phone's text selection, not a tap.
const TAP_MS = 400;

// Holding a file, voice or video message or location this long opens its menu, and holding the line beside a bubble
// starts selecting messages...
const HOLD_MS = 500;
// ...unless the finger moved this far (px): then it is scrolling.
const HOLD_SLOP = 10;

// Chat text opens its menu with a tap; voice and video messages and locations, whose tap plays or opens them, with a
// long press.
const tappable = (message: Message) => message.kind === MessageKind.Text;

// A file: a tap on it (its icon, name or picture) opens it, and a tap beside it, on the bubble, its menu, with a mouse
// too; a long press as well.
const fileCard = (message: Message) => message.kind === MessageKind.File && !message.note;

// Round video messages stand on their own, without a bubble around them.
const bare = (message: Message) => message.kind === MessageKind.File && message.note?.type === NoteType.Video;

// Pressed on a file's caption: its words are chat text, so holding them selects them, as on a text (see MessageText).
const onCaption = (e: SyntheticEvent) => e.target instanceof Element && e.target.closest('[data-text]') !== null;

// On something of its own (a link, a button, a file to open, a player): a double tap there isn't a reaction.
const onControl = (e: SyntheticEvent) => e.target instanceof Element
  && e.target.closest('a, button, input, video, audio') !== null;

// Where the time and mark go: in the corner of a text, a file's caption or a voice message, next to the last line
// of words when there's room (a hidden copy keeps the room free); on a line of its own under a file or round video;
// a location draws its own. The app's own notes have none.
const metaPlace = (message: Message): 'corner' | 'line' | null => {
  if (message.from === MessageAuthor.System) {
    return null;
  }

  const file = message.kind === MessageKind.File ? message : null;

  if (message.kind === MessageKind.Text || file?.caption !== undefined || file?.note?.type === NoteType.Voice) {
    return 'corner';
  }

  return file ? 'line' : null;
};

// A kind this version doesn't know was saved by a newer one: it stays saved as it is, shown as a note. `room` keeps
// the end of the words clear of the time in the corner; `lit`: words of it a reply's quote went to.
const content = (
  t: Translate,
  convKey: string,
  message: Message,
  rtl: boolean,
  room: ReactNode,
  lit: ReplyPart | undefined,
) => {
  // Their own direction: an English message in an Arabic app still reads left to right, its "!" at the end. Made anew
  // when the page's direction turns: Chrome would keep drawing it the old way.
  const words = (text: string) => (
    <MessageText key={rtl ? 'rtl' : 'ltr'} text={text} lit={lit} />
  );

  switch (message.kind) {
    case MessageKind.File:
      return (
        <>
          <FileBubble chat={convKey} file={message} />
          {message.caption !== undefined && (
            <div className={styles.caption}>
              {words(message.caption)}
              {room}
            </div>
          )}
        </>
      );
    case MessageKind.Text:
      return (
        <>
          {words(message.notice ? t(message.notice) : message.text)}
          {room}
        </>
      );
    case MessageKind.Location:
      return <LocationBubble chat={convKey} location={message} />;
    default:
      return <i>{t('chat.newerVersion')}</i>;
  }
};

export const MessageList = ({ convKey, listRef, pinSlot }: Props) => {
  const dispatch = useAppDispatch();
  // A blocked contact's chat can be read, but nothing in it answered or sent again; in Notes nothing is for everyone.
  const reach = useAppSelector(state => reachOf(state.contacts, convKey));
  const canWrite = reach !== ChatReach.Closed;
  const t = useT();
  const rtl = useRtl();
  const format = useFormat();
  const pages = useChatPages(convKey, listRef);
  const { messages, byId, flash } = pages;
  // The day whose label was tapped, to go to a date from.
  const [dating, setDating] = useState<number | null>(null);
  // The open menu: its message, what it offered when it opened (it doesn't change under the finger), and where that
  // was pressed.
  const [menu, setMenu] = useState<{ id: string; actions: MessageAction[]; at?: Point } | null>(null);
  // The message whose delete is being asked about, whether "Delete for everyone" is ticked, and when it was asked.
  const [asking, setAsking] = useState<{ id: string; everyone: boolean; at: number } | null>(null);
  // The message whose Forward window is open.
  const [forwarding, setForwarding] = useState<string | null>(null);
  // The message whose window for any other reaction is open (see ReactionDialog).
  const [choosing, setChoosing] = useState<string | null>(null);
  // The message whose pin or unpin is being asked about (only when it can be for everyone too), and whether "for
  // everyone" is ticked.
  const [pinAsking, setPinAsking] = useState<{ id: string; unpin: boolean; everyone: boolean } | null>(null);
  const pins = useAppSelector(state => state.chat.pins[convKey]);
  const loaded = useAppSelector(state => state.chat.conversations[convKey] ?? NONE);
  const pinned = pinnedMessages(loaded, pins);
  const pinAsked = pinAsking && byId.get(pinAsking.id);
  const press = useRef({ at: 0, touch: false });
  // A long press under way (its timer and where it started), and whether one just opened a menu: the click that
  // follows the finger lifting must not also play or open the item.
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const held = useRef(false);
  // A tap whose menu waits for a second one: a second tap meanwhile is a double tap (see menuTap).
  const firstTap = useRef<{ id: string; timer: number } | null>(null);
  // The last two taps that open or close a menu, to measure a double tap by (see doubleTaps).
  const lastTaps = useRef<{ id: string; at: number }[]>([]);
  // The last press made a double tap: the browser's own double-click for it, which can come late on a busy phone, isn't
  // taken again.
  const doubled = useRef(false);
  const asked = messages.find(message => message.id === asking?.id);
  // Ticked only counts where it is offered: the message may have changed under the question.
  const offersEveryone = asked !== undefined && deletesForEveryone(asked, reach);
  const everyone = offersEveryone && (asking?.everyone ?? false);
  const passing = messages.find(message => message.id === forwarding);
  const peerName = usePeerName(convKey);
  const today = useToday();
  const line = useAppSelector(state => (state.ui.unreadLine?.key === convKey ? state.ui.unreadLine.id : null));
  // The messages selected, to forward, delete or copy together (see PickBar); null while none are. Then a tap on a
  // message (anywhere on its line) ticks or unticks it, and nothing else: no menu, reply, swipe, playing or opening.
  const picked = useAppSelector(state => (state.ui.picking?.key === convKey ? state.ui.picking.ids : null));
  const picking = picked !== null;
  const marks = listMarks(messages, line, format.startOfDay);
  const menuOf = messages.find((message): message is ShownMessage => (
    message.id === menu?.id && message.kind !== MessageKind.Deleted));
  // For ids on the page: a message's own can hold anything (theirs come from the other side).
  const ids = useId();
  const byIndex = new Map(messages.map((message, index) => [message.id, index]));

  const authorOf = (message: ShownMessage) => {
    if (message.from === MessageAuthor.System || convKey === NOTES_KEY) {
      return null;
    }

    return message.from === MessageAuthor.Me ? t('quote.you') : peerName;
  };

  // A message in a line: "You: Meet tomorrow at 5".
  const inShort = (message: ShownMessage) => {
    const name = authorOf(message);
    const text = quotePreview(t, message);

    return name ? t('announce.message', { name, text }) : text;
  };

  const startReply = (id: string) => {
    setMenu(null);
    dispatch(replyStarted({ key: convKey, id }));
  };

  const swipe = useSwipeReply(startReply);

  const textSelected = () => !(window.getSelection()?.isCollapsed ?? true);

  // What a message's menu offers now (read from the store: a timer may open it).
  const menuFor = (id: string, at?: Point) => {
    const message = dispatch(findMessage(convKey, id));

    return message ? { id, at, actions: messageActions(message, reach, pins) } : null;
  };

  const inList = (id: string) => listRef.current
    ?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`) ?? null;

  // Whether we can react to a message now: not in a blocked contact's chat or in Notes, nor while selecting.
  const reactable = (message: Message) => reach === ChatReach.Everyone && !picking && canReact(message);

  const react = (id: string, emoji: string) => dispatch(reactToMessage(convKey, id, emoji));

  // A double tap or double-click: the double tap's reaction, or taken away when it is ours already.
  const doubleTap = (id: string) => {
    const message = dispatch(findMessage(convKey, id));

    if (message && reactable(message)) {
      setMenu(null);
      react(id, message.kind !== MessageKind.Deleted && message.reactions?.mine === DOUBLE_TAP_REACTION
        ? ''
        : DOUBLE_TAP_REACTION);
    }
  };

  const endFirstTap = () => {
    if (firstTap.current) {
      window.clearTimeout(firstTap.current.timer);
    }

    firstTap.current = null;
  };

  // How long the last double tap on message `id` took: from the tap before the last one to the last one.
  const noteDoubleTap = (id: string) => {
    const [first, second] = lastTaps.current;

    if (first?.id === id && second?.id === id) {
      doubleTaps.note(second.at - first.at);
    }

    lastTaps.current = [];
  };

  // A tap that opens a message's menu, or closes it. Where the message can get our reaction, the menu waits a moment
  // (see doubleTaps): a second tap meanwhile reacts instead (see doubleTap).
  const menuTap = (e: MouseEvent, id: string) => {
    const waited = firstTap.current?.id === id;

    lastTaps.current = [...lastTaps.current, { id, at: e.timeStamp }].slice(-2);
    endFirstTap();

    if (waited) {
      noteDoubleTap(id);
      doubled.current = true;
      doubleTap(id);

      return;
    }

    const message = dispatch(findMessage(convKey, id));
    const at = pointOf(e);

    if (menu?.id === id || !message || !reactable(message)) {
      setMenu(current => (current?.id === id ? null : menuFor(id, at)));

      return;
    }

    const timer = window.setTimeout(() => {
      firstTap.current = null;
      setMenu(menuFor(id, at));
    }, doubleTaps.wait());

    firstTap.current = { id, timer };
  };

  // The browser's double-click, right after its second click: by the system's own setting, so it also comes for a
  // second tap slower than the menu waited (the menu opened, and that tap closed it). That one is measured, so the wait
  // grows. On a computer a text's single click does nothing, so this is the only way there.
  const doubleClick = (e: MouseEvent, id: string) => {
    if (picking || onControl(e) || doubled.current) {
      return;
    }

    noteDoubleTap(id);
    endFirstTap();
    doubleTap(id);
  };

  // A double-click selects a word, which would offer Reply to selected words: on what reacts to it, it doesn't.
  // Dragging over words still selects them.
  const keepWords = (e: MouseEvent, message: Message) => {
    if (e.detail >= 2 && !onControl(e) && reactable(message)) {
      e.preventDefault();
    }
  };

  // Pinning asks first only where it can be for everyone too; otherwise it is done at once, on this device.
  const pin = (id: string) => {
    const message = dispatch(findMessage(convKey, id));
    const farthest = message ? pinReach(message) : PinReach.None;

    if (reach === ChatReach.Everyone && farthest === PinReach.Everyone) {
      setPinAsking({ id, unpin: false, everyone: false });
    } else if (farthest !== PinReach.None) {
      dispatch(pinMessage(convKey, id, false));
    }
  };

  // Unpinning asks first only for a shared pin: it can go from theirs too.
  const unpin = (id: string) => {
    if (reach === ChatReach.Everyone && pins?.shared?.includes(id)) {
      setPinAsking({ id, unpin: true, everyone: false });
    } else {
      dispatch(unpinMessage(convKey, id, false));
    }
  };

  // "Delete for me" and "Delete for everyone" ask first; "Don't send" doesn't (nothing went anywhere yet), unless it
  // went out meanwhile.
  const act = (id: string, action: MessageAction) => {
    const now = dispatch(findMessage(convKey, id));

    if (action === MessageAction.Reply) {
      startReply(id);
    } else if (action === MessageAction.Edit && now && canEdit(now)) {
      dispatch(editStarted({ key: convKey, id, text: textOf(now) ?? '' }));
    } else if (action === MessageAction.DontSend && now
      && messageActions(now, reach).includes(MessageAction.DontSend)) {
      dispatch(deleteMessage(convKey, id));
    } else if (action === MessageAction.Delete || action === MessageAction.DontSend) {
      setAsking({ id, everyone: false, at: clock() });
    } else if (action === MessageAction.SendAgain) {
      dispatch(sendAgain(convKey, id));
    } else if (action === MessageAction.Forward) {
      setForwarding(id);
    } else if (action === MessageAction.Select) {
      dispatch(pickStarted({ key: convKey, ids: [id] }));
    } else if (action === MessageAction.Pin) {
      pin(id);
    } else if (action === MessageAction.Unpin) {
      unpin(id);
    } else if (action === MessageAction.PinEveryone) {
      dispatch(pinMessage(convKey, id, true));
    } else if (now?.kind === MessageKind.File && action === MessageAction.Open) {
      openFile(convKey, now);
    } else if (now?.kind === MessageKind.File && action === MessageAction.Download) {
      downloadFile(convKey, now).catch((err: unknown) => console.warn('The file could not be downloaded', err));
    }
  };

  // On a phone, a tap opens the message menu; a long press (selecting text) is left to the phone and its menu.
  const tap = (e: MouseEvent, id: string) => {
    if (swipe.justSwiped() || !press.current.touch || textSelected() || e.timeStamp - press.current.at > TAP_MS) {
      return;
    }

    e.stopPropagation();
    menuTap(e, id);
  };

  // With a mouse or touchpad, the right button (or two-finger tap) opens it instead of the browser's menu, unless
  // text is selected: then the browser's menu can copy the selection. On a phone a long press also sends this
  // event; that one is left to the phone.
  const contextMenu = (e: MouseEvent, id: string) => {
    if (press.current.touch || textSelected()) {
      return;
    }

    e.preventDefault();
    setMenu(menuFor(id, pointOf(e)));
  };

  const endHold = () => {
    if (hold.current) {
      window.clearTimeout(hold.current.timer);
      hold.current = null;
    }
  };

  // A long press with a finger: `onHeld` once it has been held long enough without moving.
  const startHold = (e: PointerEvent, onHeld: () => void) => {
    endHold();
    held.current = false;

    if (e.pointerType === 'mouse' || onCaption(e)) {
      return;
    }

    const timer = window.setTimeout(() => {
      hold.current = null;
      held.current = true;
      onHeld();
    }, HOLD_MS);

    hold.current = { timer, x: e.clientX, y: e.clientY };
  };

  const moveHold = (e: PointerEvent) => {
    const start = hold.current;

    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > HOLD_SLOP) {
      endHold();
    }
  };

  // A press on a message's line beside its bubble (not on the bubble): held with a finger, or clicked with a mouse, it
  // starts selecting messages with this one.
  const rowDown = (e: PointerEvent, id: string, answerable: boolean) => {
    press.current = { at: e.timeStamp, touch: e.pointerType !== 'mouse' };
    swipe.down(e, id, answerable && !picking);

    if (!picking && e.target === e.currentTarget) {
      startHold(e, () => dispatch(pickStarted({ key: convKey, ids: [id] })));
    }
  };

  // Seen before the bubble's own handlers: the click after a swipe or long press only ends it; while selecting, any
  // click on the line ticks or unticks its message and goes no further (a file doesn't open, a voice message doesn't
  // play); a mouse's click beside the bubble starts selecting, unless it ends dragging over words to select them.
  const rowClick = (e: MouseEvent, id: string) => {
    if (swipe.justSwiped() || held.current) {
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    } else if (picking) {
      e.preventDefault();
      e.stopPropagation();
      dispatch(pickToggled({ key: convKey, id }));
    } else if (e.target === e.currentTarget && !press.current.touch && !textSelected()) {
      e.stopPropagation();
      dispatch(pickStarted({ key: convKey, ids: [id] }));
    }
  };

  // The click after a long press only closes the press.
  const swallowClick = (e: MouseEvent) => {
    if (swipe.justSwiped() || held.current) {
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // A file's bubble beside the file; a tap that opened the file (see FileBubble) only closes the menu. A long press on
  // its caption is the phone's text selection, as on a text.
  const cardTap = (e: MouseEvent, id: string) => {
    if (e.defaultPrevented) {
      setMenu(null);

      return;
    }

    if (textSelected() || (onCaption(e) && press.current.touch && e.timeStamp - press.current.at > TAP_MS)) {
      return;
    }

    e.stopPropagation();
    menuTap(e, id);
  };

  // A file or location: the right button opens the menu; on a phone the long press does (see startHold), and the
  // phone's own menu for a picture or link stays shut.
  const holdMenu = (e: MouseEvent, id: string) => {
    e.preventDefault();

    if (!press.current.touch) {
      setMenu(menuFor(id, pointOf(e)));
    }
  };

  useEffect(() => () => {
    endHold();
    endFirstTap();
  }, []);

  // Opening a chat with unread messages starts at the first of them (after the newest was put in view above), before
  // it is drawn and before what is on screen is seen (below).
  useLayoutEffect(() => {
    if (line !== null) {
      listRef.current?.querySelector(`.${styles.unreadLine}`)?.scrollIntoView({ block: 'start' });
    }
  }, [line, listRef]);

  useSeenOnScreen(convKey, listRef, messages);

  const keys = useMessageKeys(listRef, {
    onOpen: id => (picking ? dispatch(pickToggled({ key: convKey, id })) : setMenu(menuFor(id))),
  });

  // One message's line, with the unread line before it if it goes there.
  const renderMessage = (message: ShownMessage) => {
    const nameId = `${ids}-${byIndex.get(message.id)}`;
    const original = message.replyTo === undefined ? undefined : byId.get(message.replyTo);
    const mine = message.from === MessageAuthor.Me;
    const answerable = canWrite && canReply(message) && !picking;
    const ticked = picked?.includes(message.id) ?? false;
    const swiped = swipe.swipe?.id === message.id ? swipe.swipe : null;
    const gone = flash?.id === message.id ? flash : null;
    // Gone to from a reply to some of its words: those stand out instead of the bubble, if they are still there.
    const lit = gone?.part && fitsPart(textOf(message), gone.part) ? gone.part : undefined;
    const place = metaPlace(message);
    const meta = metaFor(message, reach);
    // The room for the time in the corner, at the end of the reactions when there are any, else of the words.
    const room = place === 'corner' && (
      <span className={styles.room} aria-hidden="true">
        <MessageMeta {...meta} />
      </span>
    );
    const reactions = message.reactions && (
      <Reactions
        reactions={message.reactions}
        onReact={reactable(message) ? emoji => react(message.id, emoji) : undefined}
      />
    );

    return (
      <Fragment key={message.id}>
        {marks.lineBefore === message.id && <div className={styles.unreadLine}>{t('chat.unreadLine')}</div>}
        {/* The whole width of the chat: a swipe can start anywhere on the message's line, also beside it, so the
            thumb needn't reach the bubble. */}
        <div
          className={cx(styles.row, picking && styles.picking, ticked && styles.ticked)}
          onPointerDown={e => rowDown(e, message.id, answerable)}
          onPointerMove={(e) => {
            if (swipe.move(e)) {
              endHold();
            } else {
              moveHold(e);
            }
          }}
          onPointerUp={() => {
            endHold();
            swipe.up();
          }}
          onPointerCancel={() => {
            endHold();
            swipe.cancel();
          }}
          onClickCapture={e => rowClick(e, message.id)}
          onContextMenu={(e) => {
            if (picking) {
              e.preventDefault();
            }
          }}
        >
          {picking && (
            <span className={styles.tick} aria-hidden="true">
              {ticked && <Icon name="check" size={14} />}
            </span>
          )}
          <div
            data-id={message.id}
            // Read as who wrote it, then everything in the bubble: words, reactions, when, and how far it got.
            role={picking ? 'checkbox' : 'article'}
            aria-checked={picking ? ticked : undefined}
            aria-labelledby={picking ? undefined : `${nameId}-by ${nameId}`}
            aria-label={picking ? inShort(message) : undefined}
            className={cx(
              styles.msg,
              styles[message.from],
              tappable(message) ? styles.tappable : styles.holdable,
              fileCard(message) && styles.tappable,
              gone && !lit && styles.flash,
              swiped && styles.swiping,
            )}
            style={swiped ? { transform: `translateX(${swiped.offset}px)` } : undefined}
            onPointerDown={(e) => {
              press.current = { at: e.timeStamp, touch: e.pointerType !== 'mouse' };
              doubled.current = false;

              if (!tappable(message) && !picking) {
                const at = pointOf(e);

                startHold(e, () => setMenu(menuFor(message.id, at)));
              }
            }}
            onPointerMove={tappable(message) ? undefined : moveHold}
            onPointerUp={endHold}
            onPointerCancel={endHold}
            onClickCapture={tappable(message) ? undefined : swallowClick}
            onMouseDown={tappable(message) || fileCard(message) ? e => keepWords(e, message) : undefined}
            onDoubleClick={tappable(message) || fileCard(message) ? e => doubleClick(e, message.id) : undefined}
            onClick={(e) => {
              if (tappable(message)) {
                tap(e, message.id);
              } else if (fileCard(message)) {
                cardTap(e, message.id);
              }
            }}
            onContextMenu={e => (picking
              ? undefined
              : tappable(message) || onCaption(e)
                ? contextMenu(e, message.id)
                : holdMenu(e, message.id))}
          >
            <Hidden id={`${nameId}-by`}>{authorOf(message)}</Hidden>
            <div
              id={nameId}
              // While selecting, the whole message is one box to tick: nothing in it can be used.
              inert={picking}
              className={cx(
                styles.bubble,
                bare(message) ? styles.bare : mine && styles.mine,
                message.kind === MessageKind.Location && styles.card,
              )}
            >
              {original && (
                <ReplyQuote
                  message={original}
                  peerName={peerName}
                  part={message.part}
                  earlier={!message.part && (message.version ?? 0) < editedOf(original)}
                  onOpen={() => pages.goTo(original.id, message.part)}
                />
              )}
              {message.forwarded && (
                <div className={styles.forwarded}>
                  <Icon name="forward" size={14} />
                  {t('chat.forwarded')}
                </div>
              )}
              {content(t, convKey, message, rtl, !reactions && room, lit)}
              {reactions && (
                <div className={cx(styles.reactionLine, bare(message) && styles.bareReactions)}>
                  {reactions}
                  {room}
                </div>
              )}
              {place === 'corner' && <MessageMeta {...meta} className={styles.corner} />}
              {place === 'line' && (
                <div className={styles.metaLine}>
                  <MessageMeta {...meta} overlay={bare(message)} />
                </div>
              )}
            </div>
            {!picking && message.from !== MessageAuthor.System && (
              // Beside the bubble while a mouse is over it or the keyboard is on the message; a phone's screen reader
              // finds them too, where a long press isn't at hand.
              <div className={styles.side} onPointerDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
                {answerable && (
                  <button
                    className={styles.sideButton}
                    type="button"
                    title={t('chat.reply')}
                    aria-label={t('chat.reply')}
                    onClick={() => startReply(message.id)}
                  >
                    <span className={styles.sideCircle}><Icon name="reply" size={16} /></span>
                  </button>
                )}
                <button
                  className={styles.sideButton}
                  type="button"
                  title={t('chat.options')}
                  aria-label={t('chat.options')}
                  aria-haspopup="menu"
                  aria-expanded={menu?.id === message.id}
                  onClick={() => setMenu(menu?.id === message.id ? null : menuFor(message.id))}
                >
                  <span className={styles.sideCircle}><Icon name="more" size={16} /></span>
                </button>
              </div>
            )}
            {swiped && (
              <span
                className={cx(styles.swipeArrow, swiped.ready && styles.ready)}
                style={{ opacity: swiped.progress }}
              >
                <Icon name="reply" size={18} />
              </span>
            )}
          </div>
        </div>
      </Fragment>
    );
  };

  return (
    <div
      ref={listRef}
      className={styles.list}
      role="region"
      aria-label={t('chat.messages')}
      onScroll={pages.onScroll}
      {...keys}
    >
      {pinSlot && pinned.length > 0 && createPortal(
        <PinBar key={pinned.length} messages={pinned} onGoTo={id => pages.goTo(id)} />,
        pinSlot,
      )}
      {pages.older && <div className={styles.more}><Spinner label={t('chat.loading')} /></div>}
      {marks.groups.map(group => (
        // A day's label sticks at the top while its messages scroll under it, then leaves with them: only one shows.
        <section key={group.key} className={styles.dayGroup}>
          <div className={styles.day}>
            <button type="button" title={t('chat.goToDate')} onClick={() => setDating(group.at)}>
              {format.day(group.at, today)}
            </button>
          </div>
          {group.messages.map(renderMessage)}
        </section>
      ))}
      {pages.newer && <div className={styles.more}><Spinner label={t('chat.loading')} /></div>}
      {pages.newer && (
        <div className={styles.toNewest}>
          <button type="button" title={t('chat.toNewest')} aria-label={t('chat.toNewest')} onClick={pages.toNewest}>
            <Icon name="chevronDown" />
          </button>
        </div>
      )}
      {menu && menuOf && !picking && (
        <MessageMenu
          key={menu.id}
          anchor={() => inList(menu.id)}
          at={menu.at}
          actions={menu.actions}
          text={textOf(menuOf) ?? null}
          mine={menuOf.from === MessageAuthor.Me}
          reaction={reactable(menuOf) ? menuOf.reactions?.mine ?? '' : null}
          onReact={emoji => react(menu.id, emoji)}
          onMoreReactions={() => setChoosing(menu.id)}
          onClose={() => setMenu(null)}
          onAction={action => act(menu.id, action)}
        />
      )}
      {dating !== null && (
        <DateDialog
          convKey={convKey}
          at={dating}
          onClose={() => setDating(null)}
          onPick={(id) => {
            setDating(null);
            pages.goTo(id);
          }}
        />
      )}
      {choosing !== null && (
        <ReactionDialog
          onClose={() => setChoosing(null)}
          onPick={(emoji) => {
            setChoosing(null);
            react(choosing, emoji);
          }}
        />
      )}
      {passing && <ForwardDialog convKey={convKey} messages={[passing]} onClose={() => setForwarding(null)} />}
      {asked && (
        <ConfirmDialog
          title={t('chat.delete.title')}
          confirmLabel={t('chat.delete.confirm')}
          danger
          option={offersEveryone && (
            <Checkbox
              checked={everyone}
              onChange={value => setAsking({ id: asked.id, everyone: value, at: asking?.at ?? 0 })}
            >
              {t('chat.delete.everyone')}
            </Checkbox>
          )}
          onConfirm={() => {
            setAsking(null);
            void dispatch(deleteMessage(convKey, asked.id, everyone));
          }}
          onCancel={() => setAsking(null)}
        >
          {t(everyone ? 'chat.delete.textEveryone' : deleteQuestion(asked, asking?.at ?? 0, reach))}
        </ConfirmDialog>
      )}
      {pinAsking && pinAsked && (
        <ConfirmDialog
          title={t(pinAsking.unpin ? 'chat.unpin.title' : 'chat.pin.title')}
          confirmLabel={t(pinAsking.unpin ? 'chat.unpin.confirm' : 'chat.pin.confirm')}
          option={(
            <Checkbox
              checked={pinAsking.everyone}
              onChange={value => setPinAsking({ ...pinAsking, everyone: value })}
            >
              {t(pinAsking.unpin ? 'chat.unpin.everyone' : 'chat.pin.everyone')}
            </Checkbox>
          )}
          onConfirm={() => {
            setPinAsking(null);
            dispatch((pinAsking.unpin ? unpinMessage : pinMessage)(convKey, pinAsking.id, pinAsking.everyone));
          }}
          onCancel={() => setPinAsking(null)}
        >
          {t(pinAsking.unpin
            ? (pinAsking.everyone ? 'chat.unpin.textEveryone' : 'chat.unpin.text')
            : (pinAsking.everyone ? 'chat.pin.textEveryone' : 'chat.pin.text'))}
        </ConfirmDialog>
      )}
    </div>
  );
};
