import { useState } from 'react';
import { canEdit } from '../../../core/chat/canEdit.ts';
import { pinReach } from '../../../core/chat/pinReach.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import { MessageKind, PinReach, type Pins } from '../../../core/chat/types.ts';
import { now } from '../../../core/time/now.ts';
import { ChatReach } from '../../../store/contacts/ChatReach.ts';
import { deleteMessage } from '../../../store/thunks/chat/deleteMessage.ts';
import { findMessage } from '../../../store/thunks/chat/findMessage.ts';
import { sendAgain } from '../../../store/thunks/chat/sendAgain.ts';
import { pinMessage } from '../../../store/thunks/pin/pinMessage.ts';
import { speechFile } from '../../../store/thunks/speech/speechFile.ts';
import { unpinMessage } from '../../../store/thunks/pin/unpinMessage.ts';
import { editStarted, pickStarted, replyStarted } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { downloadFile } from '../downloadFile.ts';
import { MessageAction } from '../MessageMenu/MessageAction.ts';
import { openFile } from '../openFile.ts';
import { messageActions } from './messageActions.ts';
import { type Question, QuestionKind } from './types.ts';

// What a message's menu does in chat `key`: at once, or after the window it opens (`question`, see MessageQuestion).
export const useMessageActions = (key: string, reach: ChatReach, pins: Pins | undefined) => {
  const dispatch = useAppDispatch();
  const [question, setQuestion] = useState<Question | null>(null);

  const ask = (kind: QuestionKind, id: string) => setQuestion({ kind, id, at: now() });

  // Pinning asks first only where it can be for everyone too; otherwise it is done at once, on this device.
  const pin = (id: string) => {
    const message = dispatch(findMessage(key, id));
    const farthest = message ? pinReach(message) : PinReach.None;

    if (reach === ChatReach.Everyone && farthest === PinReach.Everyone) {
      ask(QuestionKind.Pin, id);
    } else if (farthest !== PinReach.None) {
      dispatch(pinMessage(key, id, false));
    }
  };

  // Unpinning asks first only for a shared pin: it can go from theirs too.
  const unpin = (id: string) => {
    if (reach === ChatReach.Everyone && pins?.shared?.includes(id)) {
      ask(QuestionKind.Unpin, id);
    } else {
      dispatch(unpinMessage(key, id, false));
    }
  };

  // Don't send only holds back what never left; it asks, as Delete does, if it went out meanwhile.
  const dontSend = (id: string) => {
    const message = dispatch(findMessage(key, id));

    if (message && messageActions(message, reach).includes(MessageAction.DontSend)) {
      void dispatch(deleteMessage(key, id));
    } else {
      ask(QuestionKind.Delete, id);
    }
  };

  const edit = (id: string) => {
    const message = dispatch(findMessage(key, id));

    if (message && canEdit(message)) {
      dispatch(editStarted({ key, id, text: textOf(message) ?? '' }));
    }
  };

  const withFile = (id: string, open: boolean) => {
    const message = dispatch(findMessage(key, id));

    if (message?.kind !== MessageKind.File) {
      return;
    }

    if (open) {
      openFile(key, message);
    } else {
      downloadFile(key, message).catch((err: unknown) => console.warn('The file could not be downloaded', err));
    }
  };

  const speak = async (id: string, show: boolean) => {
    const { showText, removeText } = await speechFile.load();

    await dispatch(show ? showText({ chat: key, id }) : removeText({ chat: key, id }));
  };

  const act = (id: string, action: MessageAction) => {
    switch (action) {
      case MessageAction.Reply:
        dispatch(replyStarted({ key, id }));
        break;
      case MessageAction.Edit:
        edit(id);
        break;
      case MessageAction.DontSend:
        dontSend(id);
        break;
      case MessageAction.Delete:
        ask(QuestionKind.Delete, id);
        break;
      case MessageAction.SendAgain:
        dispatch(sendAgain(key, id));
        break;
      case MessageAction.Forward:
        ask(QuestionKind.Forward, id);
        break;
      case MessageAction.Select:
        dispatch(pickStarted({ key, ids: [id] }));
        break;
      case MessageAction.Pin:
        pin(id);
        break;
      case MessageAction.Unpin:
        unpin(id);
        break;
      case MessageAction.PinEveryone:
        dispatch(pinMessage(key, id, true));
        break;
      case MessageAction.Open:
      case MessageAction.Download:
        withFile(id, action === MessageAction.Open);
        break;
      case MessageAction.ShowText:
      case MessageAction.RemoveText:
      case MessageAction.RemoveCaptions:
        speak(id, action === MessageAction.ShowText).catch((err: unknown) => {
          console.warn('The text of a voice message could not be shown or removed', err);
        });
        break;
      // Copy is the menu's own (see MessageMenu).
      default:
        break;
    }
  };

  return { act, ask, question, closeQuestion: () => setQuestion(null) };
};
