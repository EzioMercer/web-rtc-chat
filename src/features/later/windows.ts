// The windows that aren't part of the app's first download, and what searching shows: one file, loaded once the app has
// started and rests (see laterWindows.ts). What a person opens, never what comes by itself: a call, an invite answered.
export { ImportDialog } from '../backup/ImportDialog/ImportDialog.tsx';
export { DateDialog } from '../chat/DateDialog/DateDialog.tsx';
export { ForwardDialog } from '../chat/ForwardDialog/ForwardDialog.tsx';
export { ReactionDialog } from '../chat/ReactionDialog/ReactionDialog.tsx';
export { AddContactDialog } from '../contacts/AddContactDialog/AddContactDialog.tsx';
export { ContactDialog } from '../contacts/ContactDialog/ContactDialog.tsx';
export { ContactsDialog } from '../contacts/ContactsDialog/ContactsDialog.tsx';
export { LanguageDialog } from '../language/LanguageDialog/LanguageDialog.tsx';
export { LocationDialog } from '../location/LocationDialog/LocationDialog.tsx';
export { MapWindow } from '../location/MapWindow/MapWindow.tsx';
export { ManualPane } from '../manual/ManualPane/ManualPane.tsx';
export { FindBar } from '../search/FindBar/FindBar.tsx';
export { SearchResults } from '../search/SearchResults/SearchResults.tsx';
export { LegalDialog } from '../settings/LegalDialog/LegalDialog.tsx';
export { SettingsDialog } from '../settings/SettingsDialog/SettingsDialog.tsx';
export { SpeechWindow } from '../speech/SpeechWindow/SpeechWindow.tsx';
// Not a window, but made of what one of them needs (Appearance) and a start doesn't.
export { refreshColors } from '../../store/thunks/theme/refreshColors.ts';
