import { chatOf } from '../../../core/chat/chatOf.ts';
import { wordsOf } from '../../../core/chat/wordsOf.ts';
import { Fragment, useLayoutEffect, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { type Message, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { useToday } from '../../../hooks/useToday.ts';
import { reachOf } from '../../../store/contacts/reachOf.ts';
import { findDay } from '../../../store/thunks/pages/findDay.ts';
import { pickToggled, replyStarted } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';
import { LaterWindow } from '../../../ui/LaterWindow/LaterWindow.tsx';
import { Spinner } from '../../../ui/Spinner/Spinner.tsx';
import { cx } from '../../../utils/cx.ts';
import { Period } from '../../../utils/Period.ts';
import { periodAfter } from '../../../utils/periodAfter.ts';
import { laterWindows } from '../../later/laterWindows.ts';
import { MessageMenu } from '../MessageMenu/MessageMenu.tsx';
import { MessageRow } from '../MessageRow/MessageRow.tsx';
import type { RowActs, ShownMessage } from '../MessageRow/types.ts';
import { PinBar } from '../PinBar/PinBar.tsx';
import { pinnedMessages } from '../PinBar/pinnedMessages.ts';
import { usePeerName } from '../usePeerName.ts';
import { listMarks } from './listMarks.ts';
import styles from './MessageList.module.css';
import { MessageQuestion } from './MessageQuestion.tsx';
import { QuestionKind } from './types.ts';
import { useChatPages } from './useChatPages.ts';
import { useMessageActions } from './useMessageActions.ts';
import { useMessageKeys } from './useMessageKeys.ts';
import { useMessageMenu } from './useMessageMenu.ts';
import { useSeenOnScreen } from './useSeenOnScreen.ts';

type Props = {
  convKey: string;
  // The scrolling list, which the conversation shares with what follows the selection in it (see SelectionReply).
  listRef: RefObject<HTMLDivElement | null>;
  // Where the pinned messages' bar goes: under the chat's header (see PinBar).
  pinSlot: HTMLElement | null;
};

const shown = (message: Message | undefined): message is ShownMessage => (
  message !== undefined && message.kind !== MessageKind.Deleted
);

// The messages of a chat, by day, with what one's menu opens. Each line is a component of its own (see MessageRow).
export const MessageList = ({ convKey, listRef, pinSlot }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const format = useFormat();
  const today = useToday();
  const peerName = usePeerName(convKey);
  // A blocked contact's chat can be read, but nothing in it answered or sent again; in Notes nothing is for everyone.
  const reach = useAppSelector(state => reachOf(state.contacts, convKey));
  const pins = useAppSelector(state => chatOf(state.chat, convKey).pins);
  const loaded = useAppSelector(state => chatOf(state.chat, convKey).messages);
  const line = useAppSelector(state => (state.ui.unreadLine?.key === convKey ? state.ui.unreadLine.id : null));
  // The messages selected, to forward, delete or copy together (see PickBar); null while none are.
  const picked = useAppSelector(state => (state.ui.picking?.key === convKey ? state.ui.picking.ids : null));
  const picking = picked !== null;
  // The arrows of the search in it are over its end (see FindBar).
  const finding = useAppSelector(state => state.ui.finding === convKey);
  const { messages, byId, older, newer, flash, goTo, toNewest, onScroll } = useChatPages(convKey, listRef);
  const {
    menu,
    openMenu,
    toggleMenu,
    closeMenu,
    tapMenu,
    doubleClick,
    reactable,
    react,
  } = useMessageMenu(convKey, reach, pins);
  const { act, ask, question, closeQuestion } = useMessageActions(convKey, reach, pins);
  // The day whose label was tapped, to go to a date from.
  const [dating, setDating] = useState<number | null>(null);
  const pinned = pinnedMessages(loaded, pins);
  const marks = listMarks(messages, line, format.startOfDay);
  const menuOf = menu ? byId.get(menu.id) : undefined;
  const asked = question ? byId.get(question.id) : undefined;

  const acts: RowActs = {
    openMenu,
    toggleMenu,
    closeMenu,
    tapMenu,
    doubleClick,
    react,
    goTo,
    reply: (id) => {
      closeMenu();
      dispatch(replyStarted({ key: convKey, id }));
    },
    pick: id => dispatch(pickToggled({ key: convKey, id })),
  };

  const inList = (id: string) => listRef.current
    ?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`) ?? null;

  // Opening a chat with unread messages starts at the first of them (after the newest was put in view above), before
  // it is drawn and before what is on screen is seen (below).
  useLayoutEffect(() => {
    if (line !== null) {
      listRef.current?.querySelector(`.${styles.unreadLine}`)?.scrollIntoView({ block: 'start' });
    }
  }, [line, listRef]);

  useSeenOnScreen(convKey, listRef, messages);

  const keys = useMessageKeys(listRef, { onOpen: picking ? acts.pick : openMenu });

  return (
    <div
      ref={listRef}
      className={cx(styles.list, finding && styles.finding)}
      role="region"
      aria-label={t('chat.messages')}
      onScroll={onScroll}
      {...keys}
    >
      {pinSlot && pinned.length > 0 && createPortal(
        <PinBar key={pinned.length} messages={pinned} onGoTo={goTo} />,
        pinSlot,
      )}
      {older && <div className={styles.more}><Spinner label={t('chat.loading')} /></div>}
      {marks.groups.map(group => (
        // A day's label sticks at the top while its messages scroll under it, then leaves with them: only one shows.
        <section key={group.key} className={styles.dayGroup}>
          <div className={styles.day}>
            <button type="button" title={t('chat.goToDate')} onClick={() => setDating(group.at)}>
              {format.day(group.at, today)}
            </button>
          </div>
          {group.messages.map(message => (
            <Fragment key={message.id}>
              {marks.lineBefore === message.id && <div className={styles.unreadLine}>{t('chat.unreadLine')}</div>}
              <MessageRow
                convKey={convKey}
                message={message}
                original={message.replyTo === undefined ? undefined : byId.get(message.replyTo)}
                reach={reach}
                peerName={peerName}
                picking={picking}
                ticked={picked?.includes(message.id) ?? false}
                menuOpen={menu?.id === message.id}
                gone={flash?.id === message.id ? flash : null}
                acts={acts}
              />
            </Fragment>
          ))}
        </section>
      ))}
      {newer && <div className={styles.more}><Spinner label={t('chat.loading')} /></div>}
      {newer && !finding && (
        <div className={styles.toNewest}>
          <IconButton
            icon="chevronDown"
            label={t('chat.toNewest')}
            variant={IconButtonVariant.Floating}
            onClick={toNewest}
          />
        </div>
      )}
      {menu && shown(menuOf) && !picking && (
        <MessageMenu
          key={menu.id}
          anchor={() => inList(menu.id)}
          at={menu.at}
          actions={menu.actions}
          text={wordsOf(menuOf) ?? null}
          mine={menuOf.from === MessageAuthor.Me}
          reaction={reactable(menuOf) ? menuOf.reactions?.mine ?? '' : null}
          onReact={emoji => react(menu.id, emoji)}
          onMoreReactions={() => ask(QuestionKind.React, menu.id)}
          onClose={closeMenu}
          onAction={action => act(menu.id, action)}
        />
      )}
      {dating !== null && (
        <LaterWindow file={laterWindows} onClose={() => setDating(null)}>
          {({ DateDialog }) => (
            <DateDialog
              convKey={convKey}
              at={dating}
              onClose={() => setDating(null)}
              onPick={async (day) => {
                const id = await dispatch(findDay(convKey, day, periodAfter(day, Period.Day)));

                if (id !== null) {
                  setDating(null);
                  goTo(id);
                }
              }}
            />
          )}
        </LaterWindow>
      )}
      {question && shown(asked) && (
        <MessageQuestion
          convKey={convKey}
          question={question}
          message={asked}
          reach={reach}
          onReact={react}
          onClose={closeQuestion}
        />
      )}
    </div>
  );
};
