// Our name, mood, phone number, description and birthday, sent together (see ProfileSignal). Empty strings for none.
export type ProfileInfo = {
  // One line each (see isName).
  firstName: string;
  lastName: string;
  // One emoji (see isMood).
  mood: string;
  // International format, digits only: "+994501234567".
  phone: string;
  about: string;
  // "2001-02-28", or "--02-28" without the year (see isBirthday).
  birthday: string;
};
