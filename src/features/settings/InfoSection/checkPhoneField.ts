import { validatePhoneNumberLength } from 'libphonenumber-js/mobile';
import { checkPhone } from '../../../core/profile/phone/checkPhone.ts';
import type { CountryOption } from '../../../core/profile/phone/types.ts';
import type { TextRef } from '../../../core/i18n/types.ts';

// What the phone number field holds, checked by libphonenumber-js as it is typed: the number to save ('' for none),
// a number not long enough yet (`missing`, said quietly), or one that can't be a mobile number there (`error`).
export type PhoneCheck = { phone: string } | { missing: TextRef } | { error: TextRef };

export const checkPhoneField = (country: CountryOption | null, digits: string): PhoneCheck => {
  if (!digits) {
    return { phone: '' };
  }

  if (!country) {
    return { missing: { key: 'phone.chooseCountry' } };
  }

  const phone = checkPhone(country.code, digits);

  if (phone) {
    return { phone };
  }

  const values = { country: country.name, code: country.callingCode };

  return validatePhoneNumberLength(digits, country.code) === 'TOO_SHORT'
    ? { missing: { key: 'phone.tooShort', values } }
    : { error: { key: 'phone.notMobile', values } };
};
