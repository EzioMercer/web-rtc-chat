# features/settings

SettingsDialog (rows in groups, each opening its own window), SettingsLink (such a row: its title, what is set now),
PrivacyDialog (ProfilePrivacy: each part of our profile seen by My contacts or Nobody, chosen in a small window,
PartPrivacy, with ExceptDialog: the contacts ticked are the exceptions to that choice, taken with Save;
SeenSection: Tell contacts when I read their messages; LetDeleteSection: Let contacts delete my messages for everyone;
FilesSection), ProtectionDialog (Change protection, Lock now),
ChatsDialog (StorageSection, Back up, Restore, Delete everything), CallsDialog (Echo guard, PauseVideoSection),
NotificationsDialog (sound, banner, the system's notifications: the browser is asked when ticked; names, text),
ConnectionsDialog (relays, Connect manually), AppearanceDialog (theme, higher contrast, animations: each System or
chosen, by Choices; the app's colour: ColorChoice, and colour files: ColorFile), MapsDialog (drawn or real map, the
saved map's size and Clear), FormatsDialog (time, date, digits: choices named by what they write, Custom's PatternField:
only pattern letters and separators, typed or tapped; the week's first day: a Select, Automatic or any day) ->
ProfileDialog (loaded when opened: PictureSection, InfoSection with first and last name, the mood's MoodField at the
name row's end: a square opening the EmojiPicker, with Remove mood, PhoneField, CountryDialog and BirthdayField),
FilesSection (Skip files I already have; not in Temporary mode), LegalDialog (LEGAL.ts: the keys of the disclaimer and
privacy text, whose English in en.json is the one that applies; other languages show a note and Show original)
