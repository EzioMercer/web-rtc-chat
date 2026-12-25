import { parsePhoneNumberFromString } from 'libphonenumber-js/mobile';

// A number as we save it ("+994501234567"), spaced the way its country writes it: "+994 50 123 45 67".
export const spacedPhone = (phone: string) => parsePhoneNumberFromString(phone)?.formatInternational() ?? phone;
