import { describe, expect, it } from 'vitest';
import { linkAddress } from '../../src/core/chat/linkAddress.ts';
import { FileError, type FileMessage, FileStatus, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { makeFormat } from '../../src/core/format/makeFormat.ts';
import { translate } from '../../src/core/i18n/translate.ts';
import type { TextKey, TextRef, TextValues, Translate } from '../../src/core/i18n/types.ts';
import { spacedPhone } from '../../src/core/profile/phone/spacedPhone.ts';
import { DEFAULT_SETTINGS } from '../../src/core/settings/config.ts';
import { fileStateText } from '../../src/features/chat/fileStateText.ts';
import { birthdayText } from '../../src/features/contacts/ContactDialog/birthdayText.ts';
import { contactDeleted } from '../../src/store/contacts/contactsSlice.ts';
import { contactPageClosed, contactPageOpened, uiReducer } from '../../src/store/ui/uiSlice.ts';

const format = makeFormat('en', DEFAULT_SETTINGS.formats);

const t: Translate = (key: TextKey | TextRef, values?: TextValues) => (
  typeof key === 'string' ? translate('en', key, values, format) : translate('en', key.key, key.values, format)
);

describe('a contact\'s page', () => {
  it('writes a birthday with or without its year', () => {
    expect(birthdayText(format, '2001-02-28')).toBe('February 28, 2001');
    expect(birthdayText(format, '--02-28')).toBe('February 28');
    expect(birthdayText(format, '--02-29')).toBe('February 29');
    expect(birthdayText(format, '1900-12-31')).toBe('December 31, 1900');
  });

  it('spaces a phone number as its country writes it, and leaves one it can\'t read', () => {
    expect(spacedPhone('+994501234567')).toBe('+994 50 123 45 67');
    expect(spacedPhone('+447911123456')).toBe('+44 7911 123456');
    expect(spacedPhone('+0')).toBe('+0');
  });

  it('closes when its contact is deleted, not another', () => {
    const open = uiReducer(undefined, contactPageOpened('a'));

    expect(open.contactPage).toBe('a');
    expect(uiReducer(open, contactDeleted('b')).contactPage).toBe('a');
    expect(uiReducer(open, contactDeleted('a')).contactPage).toBeNull();
    expect(uiReducer(open, contactPageClosed()).contactPage).toBeNull();
  });

  it('says where a link really goes, and links only to web pages', () => {
    const site = (link: string) => linkAddress(link)?.site ?? null;

    expect(linkAddress('www.example.com/a')).toEqual({
      href: 'https://www.example.com/a',
      site: 'www.example.com',
      text: 'www.example.com/a',
    });
    expect(site('HTTPS://Example.com:8443/x')).toBe('example.com:8443');
    expect(site('https://good.example@evil.example/')).toBe('evil.example');
    // A Cyrillic "а" that looks like ours.
    expect(site('https://\u0430pple.com')).toBe('xn--pple-43d.com');
    // What would turn the rest of the address around.
    expect(linkAddress('https://example.com/\u202Egnp.exe')?.text).toBe('https://example.com/gnp.exe');
    expect(site('https://')).toBeNull();
    expect(site('javascript:alert(1)')).toBeNull();
    expect(site('data:text/html,x')).toBeNull();
  });

  it('says what is up with a file that isn\'t simply here', () => {
    const file: FileMessage = {
      kind: MessageKind.File,
      id: 'f',
      from: MessageAuthor.Me,
      name: 'a.zip',
      size: 200,
      mime: '',
      url: null,
      transferred: 25,
      status: FileStatus.Done,
      at: 1,
    };

    const said = (more: Partial<FileMessage>, restoring: string | null = null) => (
      fileStateText(t, { ...file, ...more }, restoring));

    const missing = { status: FileStatus.Failed, error: FileError.MissingOnDevice };

    expect(said({})).toBeNull();
    expect(said(missing)).toBe('This file is missing on this device.');
    expect(said(missing, 'Not restored yet')).toBe('Not restored yet');
    expect(said({ status: FileStatus.Transferring })).toBe('Sending… 13%');
    expect(said({ status: FileStatus.Transferring, packed: 50, from: MessageAuthor.Peer })).toBe('Receiving… 50%');
    expect(said({ status: FileStatus.Transferring, queued: true })).toBe('Waiting for its turn');
    expect(said({ status: FileStatus.Waiting })).toBe('Waiting to send');
    expect(said({ status: FileStatus.Waiting, tried: true })).toBe('Will be sent again');
    expect(said({ status: FileStatus.Waiting, making: 40 })).toBe('Being made smaller… 40%');
    expect(said({ status: FileStatus.Waiting, making: 0, from: MessageAuthor.Peer })).toBe('Getting ready to be sent');
  });
});
