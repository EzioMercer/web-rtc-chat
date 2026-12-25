import { describe, expect, it } from 'vitest';
import { makeFormat } from '../../src/core/format/makeFormat.ts';
import { spacedPhone } from '../../src/core/profile/phone/spacedPhone.ts';
import { DEFAULT_SETTINGS } from '../../src/core/settings/config.ts';
import { birthdayText } from '../../src/features/contacts/ContactDialog/birthdayText.ts';
import { contactDeleted } from '../../src/store/contacts/contactsSlice.ts';
import { contactPageClosed, contactPageOpened, uiReducer } from '../../src/store/ui/uiSlice.ts';

const format = makeFormat('en', DEFAULT_SETTINGS.formats);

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
});
