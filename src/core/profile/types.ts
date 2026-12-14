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

// The parts of our profile we send: the picture and the rest (see ProfileSignal).
export type SharedProfile = ProfileInfo & {
  // A JPEG data URL (see makePicture), or null for none.
  picture: string | null;
};

// The parts of our profile that can be hidden from our contacts. Saved: never change a value, add new ones at the
// end.
export enum ProfilePart {
  Picture = 0,
  // The first and last name together.
  Name = 1,
  Mood = 2,
  Phone = 3,
  About = 4,
  Birthday = 5,
}

// What our contacts see of us. Saved encrypted with the contacts (nowhere in Temporary mode), and put in backups.
export type ProfileState = {
  // Our picture as a JPEG data URL (see makePicture), sent to every contact over the direct connection.
  picture: string | null;
  // Our first and last name (see isName), or '' for none: a contact who didn't name us sees them. Sent like the
  // picture.
  firstName: string;
  lastName: string;
  // One emoji (see isMood), shown next to our name in their contact list and chat, or '' for none. Sent like the
  // picture.
  mood: string;
  // Our mobile number in international format ("+994501234567"), or '' for none. Sent like the picture.
  phone: string;
  // A few words about ourselves (up to MAX_ABOUT_CHARS, new lines allowed), or '' for none. Sent like the picture.
  about: string;
  // "2001-02-28", or "--02-28" without the year (see isBirthday), or '' for none. Sent like the picture.
  birthday: string;
  // The parts hidden from every contact, in ProfilePart's order: sent to them as none, so their devices remove them
  // (see shownProfile). Kept here for us.
  hidden: ProfilePart[];
  // Every part hidden at once, whatever `hidden` says; `hidden` stays as chosen, for when this is turned off.
  hideAll: boolean;
};
