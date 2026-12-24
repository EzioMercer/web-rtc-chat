import type { ChatReach } from '../../../store/contacts/ChatReach.ts';
import { LaterWindow } from '../../../ui/LaterWindow/LaterWindow.tsx';
import { laterWindows } from '../../later/laterWindows.ts';
import type { ShownMessage } from '../MessageRow/types.ts';
import { DeleteDialog } from './DeleteDialog.tsx';
import { PinDialog } from './PinDialog.tsx';
import { type Question, QuestionKind } from './types.ts';

type Props = {
  convKey: string;
  question: Question;
  message: ShownMessage;
  reach: ChatReach;
  onReact: (id: string, emoji: string) => void;
  onClose: () => void;
};

// The window a message's menu opened (see useMessageActions).
export const MessageQuestion = ({ convKey, question, message, reach, onReact, onClose }: Props) => {
  switch (question.kind) {
    case QuestionKind.Delete:
      return <DeleteDialog convKey={convKey} message={message} reach={reach} at={question.at} onClose={onClose} />;
    case QuestionKind.Pin:
    case QuestionKind.Unpin:
      return (
        <PinDialog
          convKey={convKey}
          id={message.id}
          unpin={question.kind === QuestionKind.Unpin}
          onClose={onClose}
        />
      );
    case QuestionKind.Forward:
      return (
        <LaterWindow file={laterWindows} onClose={onClose}>
          {({ ForwardDialog }) => <ForwardDialog convKey={convKey} messages={[message]} onClose={onClose} />}
        </LaterWindow>
      );
    default:
      return (
        <LaterWindow file={laterWindows} onClose={onClose}>
          {({ ReactionDialog }) => (
            <ReactionDialog
              onClose={onClose}
              onPick={(emoji) => {
                onClose();
                onReact(message.id, emoji);
              }}
            />
          )}
        </LaterWindow>
      );
  }
};
