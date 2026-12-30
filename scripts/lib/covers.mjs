// Which browser tests check which part of the project: `npm run e2e -- --changed` runs those of the files that changed.
// Keep it true when a part of the app or a test is added.

// The longest path a file starts with decides. ALL: whatever everything else stands on.
const ALL = '*';
const COVERS = {
  'index.html': ALL,
  'package-lock.json': ALL,
  'vite.config.ts': ALL,
  'public/': ALL,
  'public/sw.js': 'offline backup language big-files',
  'src/': ALL,
  'scripts/lib/': ALL,

  'src/locales/': 'language formats a11y notes pick',
  'src/locales/emoji/': 'reaction profile',
  'src/styles/': 'theme color-file a11y',

  'src/core/backup/': 'backup archive block last-connected notes pin profile read reply',
  'src/core/contacts/': 'contacts profile last-connected pick-chats snooze',
  'src/core/download/': 'backup big-files',
  'src/core/emoji/': 'reaction profile',
  'src/core/failure/': 'failed',
  'src/core/floating/': 'floating player captions',
  'src/core/format/': 'formats time unread pages',
  'src/core/i18n/': 'language formats',
  'src/core/loading/': 'failed',
  'src/core/location/': 'location map place-search forward notes',
  'src/core/map/': 'map place-search location backup',
  'src/core/media/': 'contact-page media notes forward profile',
  'src/core/media/smaller/': 'smaller',
  'src/core/media/scaleDown.ts': 'contact-page smaller profile',
  'src/core/nostr/': 'real-relays connect',
  'src/core/places/': 'place-search',
  'src/core/privacy/': 'profile read delete-everyone a11y',
  'src/core/profile/': 'profile contacts contact-page',
  'src/core/search/': 'search speech captions',
  'src/core/settings/': 'formats theme read known-files backup delete-everyone',
  'src/core/signaling/': 'real-relays connect batches archive block',
  'src/core/sound/': 'camera a11y notifications',
  'src/core/speech/': 'speech captions speech-model',
  'src/core/tab/': 'backup storage',
  'src/core/theme/': 'theme color-file floating a11y',
  'src/core/time/': 'time connect unread pages delete',
  'src/core/turn/': 'real-relays move',
  'src/core/update/': 'offline connect',
  'src/core/worker/': 'offline backup big-files',

  'src/features/app/': 'a11y archive connect dialog elsewhere failed pick pick-chats time storage',
  'src/features/backup/': 'backup dialog a11y',
  'src/features/calls/': 'elsewhere floating watching camera media move archive block theme a11y',
  'src/features/contacts/': 'a11y archive block contact-page contacts delete-everyone drafts last-connected notes '
    + 'pick-chats profile real-relays remove-chat snooze unread',
  'src/features/contacts/ContactDialog/': 'contact-page a11y',
  'src/features/contacts/ContactShelf/': 'contact-page a11y',
  'src/features/contacts/ContactTicks/': 'forward profile read delete-everyone a11y',
  'src/features/language/': 'language a11y',
  'src/features/later/': 'failed dialog a11y',
  'src/features/location/': 'location map place-search a11y notes',
  'src/features/manual/': 'media batches dialog a11y',
  'src/features/notes/': 'notes a11y',
  'src/features/notifications/': 'a11y notifications snooze unread',
  'src/features/player/': 'player captions file-open big-files a11y',
  'src/features/recording/': 'speech contact-page media notes forward',
  'src/features/search/': 'search speech captions a11y',
  'src/features/settings/': 'a11y backup color-file delete-everyone formats known-files language map '
    + 'profile read theme',
  'src/features/settings/SpeechDialog/': 'speech a11y',
  'src/features/setup/': 'backup language storage theme a11y',

  'src/features/speech/': 'speech captions a11y',

  'src/features/chat/': 'a11y caption contact-page delete delete-everyone drafts edit file-open forward last-connected '
    + 'long-text media notes pages performance pick pin previews reaction read reply time unread',
  'src/features/chat/ChatHeader/': 'contact-page last-connected elsewhere notes a11y',
  'src/features/chat/DateDialog/': 'pages contact-page a11y',
  'src/features/chat/EditBar/': 'edit',
  'src/features/chat/FileBubble/': 'player captions previews file-open big-files caption contact-page long-text theme '
    + 'notes performance smaller',
  'src/features/chat/ForwardDialog/': 'forward notes pick',
  'src/features/chat/PickBar/': 'pick delete-everyone',
  'src/features/chat/PinBar/': 'pin',
  'src/features/chat/ReactionDialog/': 'reaction a11y',
  'src/features/chat/Reactions/': 'reaction',
  'src/features/chat/QuoteTime/': 'speech',
  'src/features/chat/SelectionReply/': 'reply speech',
  'src/features/chat/SendFilesDialog/': 'caption drafts smaller',

  'src/store/app/': 'failed language storage time delete backup',
  'src/store/backup/': 'backup',
  'src/store/call/': 'elsewhere floating watching camera media move archive block',
  'src/store/contacts/': 'archive block contacts last-connected notes pick-chats profile real-relays remove-chat '
    + 'snooze',
  'src/store/invites/': 'real-relays archive block',
  'src/store/manual/': 'media batches',
  'src/store/privacy/': 'profile read delete-everyone',
  'src/store/profile/': 'profile backup',
  'src/store/sessions/': 'contact-page last-connected connect elsewhere block',
  'src/store/settings/': 'delete-everyone formats known-files media notifications read theme',
  'src/store/speech/': 'speech captions',
  'src/store/theme/': 'theme',
  'src/store/thunks/app/': 'backup connect failed language storage time',
  'src/store/thunks/backup/': 'backup notes profile pin read',
  'src/store/thunks/call/': 'elsewhere floating watching camera media move archive block',
  'src/store/thunks/contact/': 'connect block last-connected profile real-relays delete delete-everyone',
  'src/store/thunks/invite/': 'real-relays archive block',
  'src/store/thunks/location/': 'location forward notes',
  'src/store/thunks/manual/': 'media batches',
  'src/store/thunks/move/': 'watching move',
  'src/store/thunks/pages/': 'contact-page pages reply edit',
  'src/store/thunks/pin/': 'pin batches',
  'src/store/thunks/privacy/': 'profile read delete-everyone',
  'src/store/thunks/profile/': 'profile',
  'src/store/thunks/reaction/': 'reaction batches',
  'src/store/thunks/search/': 'search speech captions',
  'src/store/thunks/seen/': 'read unread',
  'src/store/thunks/speech/': 'speech captions',
  'src/store/thunks/theme/': 'theme color-file',
  'src/store/thunks/time/': 'time',
  'src/store/ui/': 'archive contact-page drafts edit notes pick pick-chats reply unread',

  'src/ui/BackgroundBar/': 'backup a11y',
  'src/ui/Calendar/': 'pages contact-page a11y',
  'src/ui/Dialog/': 'dialog captions a11y notifications',
  'src/ui/EmojiPicker/': 'reaction profile a11y',
  'src/ui/ErrorBoundary/': 'failed',
  'src/ui/FailureHelp/': 'failed',
  'src/ui/Later/': 'failed',
  'src/ui/LaterWindow/': 'failed dialog',
  'src/ui/Menu/': 'player a11y archive file-open pin reaction',
  'src/ui/PartBoundary/': 'failed',
  'src/ui/PartFailed/': 'failed',
  'src/ui/QrCode/': 'qr real-relays',
  'src/ui/QrScanner/': 'qr a11y',
  'src/ui/WindowBoundary/': 'failed',
};

// The tests' names (of `all`) that check these files: none for what isn't in the app or its tests.
export const coversOf = (files, all) => {
  const wanted = new Set();

  for (const file of files) {
    const [, script] = file.match(/^scripts\/e2e-([\w-]+)\.mjs$/) ?? [];
    const area = Object.keys(COVERS).filter(path => file.startsWith(path)).sort((a, b) => b.length - a.length)[0];
    const names = script ?? COVERS[area] ?? '';

    (names === ALL ? all : names.split(' ')).forEach(name => wanted.add(name));
  }

  return all.filter(name => wanted.has(name));
};

// What doesn't fit the tests there are (`all`): a renamed one, or a new one that no part of the app names.
export const wrongIn = (all) => {
  const named = new Set(Object.values(COVERS).flatMap(names => names.split(' ')));

  return [
    ...[...named].filter(name => name !== ALL && !all.includes(name)).map(name => `${name} isn't a test`),
    ...all.filter(name => !named.has(name)).map(name => `${name} isn't in any part`),
  ];
};
