import { describe, expect, it, vi } from 'vitest';
import { validContact } from '../../src/core/backup/validContact.ts';
import { NOTES_KEY } from '../../src/core/chat/config.ts';
import {
  type FileMessage,
  FileStatus,
  type LocationMessage,
  type Message,
  MessageAuthor,
  MessageKind,
  type TextMessage,
} from '../../src/core/chat/types.ts';
import type { Contact } from '../../src/core/contacts/types.ts';
import { deleteQuestion } from '../../src/features/chat/MessageList/deleteQuestion.ts';
import { deletesForEveryone } from '../../src/features/chat/MessageList/deletesForEveryone.ts';
import { messageActions } from '../../src/features/chat/MessageList/messageActions.ts';
import { metaFor } from '../../src/features/chat/MessageRow/metaFor.ts';
import { MessageAction } from '../../src/features/chat/MessageMenu/MessageAction.ts';
import { messageQueued } from '../../src/store/chat/chatSlice.ts';
import { ChatReach } from '../../src/store/contacts/ChatReach.ts';
import { contactAdded } from '../../src/store/contacts/contactsSlice.ts';
import { isSavedChat } from '../../src/store/contacts/isSavedChat.ts';
import { reachOf } from '../../src/store/contacts/reachOf.ts';
import { store } from '../../src/store/store.ts';
import { clearNotes } from '../../src/store/thunks/chat/clearNotes.ts';
import { editMessage } from '../../src/store/thunks/chat/editMessage.ts';
import { forwardMessages } from '../../src/store/thunks/chat/forwardMessages.ts';
import { sendFiles } from '../../src/store/thunks/chat/sendFiles.ts';
import { sendMessage } from '../../src/store/thunks/chat/sendMessage.ts';
import { sendLocation } from '../../src/store/thunks/location/sendLocation.ts';
import { pinMessage } from '../../src/store/thunks/pin/pinMessage.ts';
import { reactToMessage } from '../../src/store/thunks/reaction/reactToMessage.ts';
import { chatOf } from '../../src/core/chat/chatOf.ts';

// Nothing in Notes may ever try to connect.
const connect = vi.hoisted(() => vi.fn(() => () => Promise.resolve()));

vi.mock('../../src/store/thunks/contact/connectContact.ts', () => ({ connectContact: connect }));

const contact = (id: string, blocked = false): Contact => ({
  id,
  name: id,
  favourite: false,
  blocked,
  archived: false,
  verified: false,
  safety: '',
  identity: '',
  myKey: '',
  secrets: [],
  sendSecret: '',
  lastConnected: null,
});

const note = (extra: Partial<TextMessage> = {}): Message => (
  { kind: MessageKind.Text, id: 'n', from: MessageAuthor.Me, text: 'Milk', at: 1, ...extra }
);

const notes = () => chatOf(store.getState().chat, NOTES_KEY).messages;

describe('which chat it is', () => {
  const contacts = { list: [contact('ann'), contact('bob', true)] };

  it('Notes are saved like a contact\'s chat, the manual connection\'s is not', () => {
    expect(isSavedChat(contacts, NOTES_KEY)).toBe(true);
    expect(isSavedChat(contacts, 'ann')).toBe(true);
    expect(isSavedChat(contacts, 'manual')).toBe(false);
  });

  it('what is done in Notes stays here', () => {
    expect(reachOf(contacts, NOTES_KEY)).toBe(ChatReach.Here);
    expect(reachOf(contacts, 'ann')).toBe(ChatReach.Everyone);
    expect(reachOf(contacts, 'bob')).toBe(ChatReach.Closed);
  });

  it('no contact in a backup can take its key', () => {
    expect(validContact(contact('ann'))).toBe(true);
    expect(validContact(contact(NOTES_KEY))).toBe(false);
  });
});

describe('a note\'s menu and marks', () => {
  it('offers what a message does, nothing for everyone', () => {
    expect(messageActions(note(), ChatReach.Here)).toEqual([
      MessageAction.Reply,
      MessageAction.Edit,
      MessageAction.Forward,
      MessageAction.Copy,
      MessageAction.Pin,
      MessageAction.Select,
      MessageAction.Delete,
    ]);
    expect(messageActions(note(), ChatReach.Here, { mine: ['n'] })).not.toContain(MessageAction.PinEveryone);
    expect(deletesForEveryone(note(), ChatReach.Here, false)).toBe(false);
    expect(deletesForEveryone(note(), ChatReach.Everyone, false)).toBe(true);
  });

  it('deleting says it is for good', () => {
    expect(deleteQuestion(note(), 1, ChatReach.Here)).toBe('notes.forGood');
    expect(deleteQuestion(note(), 1, ChatReach.Everyone)).toBe('chat.delete.text');
  });

  it('has no delivery mark', () => {
    expect(metaFor(note(), ChatReach.Here)).toEqual({ at: 1 });
    expect(metaFor(note(), ChatReach.Everyone)).toHaveProperty('mark');
  });
});

describe('writing in Notes', () => {
  it('a text, a file and a place are done at once, waiting for nothing', async () => {
    store.dispatch(sendMessage(NOTES_KEY, ' Buy milk '));
    await store.dispatch(sendFiles(NOTES_KEY, [new File(['abc'], 'a.txt')], { caption: 'The list' }));
    store.dispatch(sendLocation(NOTES_KEY, { lat: 1, lng: 2 }));

    const [text, file, place] = notes() as [TextMessage, FileMessage, LocationMessage];

    expect(text).toMatchObject({ text: 'Buy milk', from: MessageAuthor.Me });
    expect(text).not.toHaveProperty('pending');
    expect(file).toMatchObject({ status: FileStatus.Done, transferred: 3, caption: 'The list' });
    expect(place).not.toHaveProperty('pending');
    // Only what still waits for the world's time, which nothing asked here.
    expect(chatOf(store.getState().chat, NOTES_KEY).waiting.length)
      .toBe(notes().filter(message => 'unsure' in message && message.unsure).length);
    expect(connect).not.toHaveBeenCalled();
  });

  it('an edit only changes the words: no mark, nothing to send', async () => {
    const [{ id }] = notes();

    expect(await store.dispatch(editMessage(NOTES_KEY, id, 'Buy bread'))).toBe(true);
    expect(notes()[0]).toMatchObject({ text: 'Buy bread' });
    expect(notes()[0]).not.toHaveProperty('edited');
    expect(notes()[0]).not.toHaveProperty('editedAt');
    expect(notes()[0]).not.toHaveProperty('edits');
    expect(connect).not.toHaveBeenCalled();
  });

  it('a pin is ours alone and there are no reactions, whatever is asked', () => {
    const [{ id }] = notes();

    store.dispatch(pinMessage(NOTES_KEY, id, true));
    store.dispatch(reactToMessage(NOTES_KEY, id, '👍'));
    expect(chatOf(store.getState().chat, NOTES_KEY).pins).toEqual({ mine: [id] });
    expect(notes()[0]).not.toHaveProperty('reactions');
    expect(connect).not.toHaveBeenCalled();
  });

  it('messages are forwarded into Notes and out of them, not to the manual connection', async () => {
    store.dispatch(contactAdded(contact('ann')));
    store.dispatch(messageQueued({ key: 'ann', id: 'a1', text: 'Address', forwarded: true }));
    await store.dispatch(forwardMessages('ann', ['a1'], [NOTES_KEY], { mark: true, note: 'Keep' }));

    const [kept, words] = notes().slice(-2);

    expect(kept).toMatchObject({ text: 'Address', forwarded: true });
    expect(kept).not.toHaveProperty('pending');
    expect(words).toMatchObject({ text: 'Keep' });
    expect(connect).not.toHaveBeenCalled();

    await store.dispatch(forwardMessages(NOTES_KEY, [notes()[0].id], ['ann', 'manual'], { mark: true, note: '' }));
    expect(chatOf(store.getState().chat, 'ann').messages.at(-1)).toMatchObject({ text: 'Buy bread', pending: true });
    expect(chatOf(store.getState().chat, 'ann').messages.at(-1)).not.toHaveProperty('forwarded');
    expect(chatOf(store.getState().chat, 'manual').messages).toEqual([]);
    expect(connect).toHaveBeenCalledWith('ann');
  });

  it('all of them are deleted together, with the pins', () => {
    store.dispatch(clearNotes());
    expect(notes()).toEqual([]);
    expect(chatOf(store.getState().chat, NOTES_KEY).pins).toEqual({});
    expect(chatOf(store.getState().chat, 'ann').messages).toHaveLength(2);
  });
});
