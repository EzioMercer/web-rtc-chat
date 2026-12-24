// STUN server lets each browser discover its public address.
export const STUN_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

// Our Cloudflare Worker that hands out TURN credentials (see worker/). VITE_TURN_URL replaces it; set it empty
// to make only direct connections.
export const TURN_URL = import.meta.env.VITE_TURN_URL ?? 'https://web-rtc-chat-turn.rovsanbadirxanov.workers.dev';

// Don't hold up a connection attempt longer than this waiting for TURN credentials.
export const TURN_FETCH_TIMEOUT_MS = 4000;

// After a failed credentials request, try again no sooner than this.
export const TURN_RETRY_MS = 60_000;

// Ask for new TURN credentials this long before the old ones expire, so open connections can move to them in time.
export const TURN_RENEW_EARLY_S = 20 * 60;

// How often open connections are checked: which path they use, and whether TURN credentials need renewing.
export const PATH_CHECK_MS = 60_000;

// While a connection goes through the TURN relay, look for a new path this often: a direct one if it works now,
// otherwise the relay again with fresh credentials. During a call, only the relay (see watchPaths).
export const TURN_RESTART_MS = 5 * 60_000;

// Moving a call from the TURN relay to a direct connection (see store/thunks/move). The new connection must open
// within MOVE_SETUP_MS (both sides gather their addresses first), then carries a ping every MOVE_PING_MS for
// MOVE_TEST_MS; one answer later than MOVE_PING_LIMIT_MS fails the test. Some routers let a direct path through
// for a moment only, so a short test isn't enough.
export const MOVE_SETUP_MS = 25_000;
export const MOVE_TEST_MS = 10_000;
export const MOVE_PING_MS = 500;
export const MOVE_PING_LIMIT_MS = 2000;

// The other side must move over within this time after the leader's switch.
export const MOVE_SWITCH_MS = 5000;

// After a move, the old connection stays open (idle) this long, to go back to if the new one breaks. It is closed
// only once no file goes over it any more, checked this often.
export const MOVE_HOLD_MS = 30_000;
export const MOVE_FILES_CHECK_MS = 5000;

// While a contact's connection stays open, its "last connected" time is renewed this often (checked with the paths,
// see watchPaths), so it stays about right when the tab closes without the connection closing first.
export const LAST_CONNECTED_EVERY_MS = 5 * 60_000;

// The camera's picture size in calls (the browser picks the nearest the camera can do).
export const CAMERA_VIDEO: MediaTrackConstraints = { width: { ideal: 1280 }, height: { ideal: 720 } };

// Video limit (bits per second) while a call goes through the TURN relay, where traffic counts toward the limit.
export const TURN_VIDEO_BITRATE = 500_000;

// Stop waiting for more ICE candidates after this long and use what was gathered.
export const ICE_GATHERING_TIMEOUT_MS = 5000;

// Contacts: send the request after this long at most; addresses found later follow through the relays.
export const ICE_GATHERING_EARLY_MS = 1500;

// Carries chat text and in-band signaling (renegotiation for calls, call control).
export const CONTROL_LABEL = 'control';

// The longest control channel message accepted (see parseControl): every browser carries up to 256 KB in one, and
// nothing we send is longer (a profile picture is the biggest).
export const MAX_CONTROL_CHARS = 256 * 1024;

// A batch of changes (see BatchSignal) is at most this many bytes, well under what one message can carry; the rest go
// in the next. One change longer than this goes alone.
export const MAX_BATCH_BYTES = 64 * 1024;

// One signal names at most this many messages as seen (see SeenSignal), so it stays well within a batch; more go in
// several.
export const MAX_SEEN_IDS = 500;

// The longest file name and file type accepted with a file (see parseControl).
export const MAX_FILE_NAME_CHARS = 1024;
export const MAX_MIME_CHARS = 255;

// One channel with this label is opened per file transfer.
export const FILE_LABEL = 'file';

// File transfer: chunk size that every browser accepts, and send-buffer limits for flow control.
export const FILE_CHUNK_SIZE = 16 * 1024;
export const FILE_BUFFER_HIGH = 4 * 1024 * 1024;
export const FILE_BUFFER_LOW = 1024 * 1024;

// A file being sent is read from the disk this much at a time, then cut into chunks: a read for each chunk costs more
// than sending it. The memory never holds more of the file than this and the send buffer.
export const FILE_READ_SIZE = 1024 * 1024;

// Files sent to one contact at a time; at most one of them bigger than SMALL_UPLOAD (see uploadTurn).
export const MAX_UPLOADS = 2;
export const SMALL_UPLOAD = 5 * 1024 * 1024;

// Largest file (or voice/video message) that may go through the TURN relay, where every byte is paid for. Like the
// free tier of popular chat apps. On a direct connection there is no limit.
export const TURN_FILE_LIMIT = 10 * 1024 * 1024;

// Receiver's acknowledgement that the whole file arrived.
export const FILE_DONE = 'done';

// Receiver's answer to a file's first message when it carries a fingerprint: send it (also when this device has the
// content from someone else: the bytes come and are checked, so the sender can't tell), or don't, as this contact
// and we already exchanged that content (they know we have it), or as the receiver chose to skip content it has from
// anyone ("Skip files I already have": then the sender learns it).
export const FILE_GO = 'go';
export const FILE_HAVE = 'have';

// Addresses found within this long of each other go through relays in one event.
export const LATE_CANDIDATE_BATCH_MS = 500;

// At most this many addresses per relay event, so events stay small.
export const CANDIDATES_PER_EVENT = 20;

// In a call, once nobody has looked at the app for this long, their video needn't be sent (see useAway).
export const AWAY_MS = 10_000;

// Conversation key of the manual (copy-paste codes) connection.
export const MANUAL_KEY = 'manual';

// Give up waiting for the contact's answer (through relays) after this long: they are offline.
export const ANSWER_TIMEOUT_MS = 25_000;

// Once both sides have each other's addresses, finding a network path through two routers can take a while.
// The browser's own "failed" comes too early (see createSession), so this decides when to give up.
export const PATH_TIMEOUT_MS = 45_000;

// Getting ready to connect (TURN credentials) takes a few seconds at most; longer means it got stuck.
export const PREPARE_TIMEOUT_MS = 15_000;

// The open connection lost its path: if no new one is found within this time, start over from scratch.
export const RESCUE_TIMEOUT_MS = 15_000;

// Meanwhile, a search request that no relay took (the network isn't back yet) goes again after this long.
export const RESCUE_RETRY_MS = 1000;

// Wait this long before each automatic reconnect attempt after a connection dropped.
export const RECONNECT_DELAYS_MS = [2000, 5000, 15_000];

// Trying to reach someone who doesn't answer (their chat is open, or something waits for them): the next try starts
// this long after the last one started, longer each time. Shorter than many relays keep a note (5 minutes, see
// SIGNAL_KIND), so whoever opens the app usually finds one waiting and connects at once (see receiveOffer).
export const RETRY_PAUSES_MS = [60_000, 2 * 60_000, 4 * 60_000];

// Their chat isn't open and we were last connected this long ago (ms): at least this pause.
const DAY_MS = 24 * 60 * 60_000;

export const RETRY_AWAY = [{ away: DAY_MS, pause: 10 * 60_000 }, { away: 7 * DAY_MS, pause: 20 * 60_000 }];

// No relay took the last request, so nobody was bothered: again after this long.
export const RETRY_UNSENT_MS = 20_000;

// Coming back to the app after a while tries everyone we want to reach whose last try is at least this long ago.
export const RETRY_BACK_MS = 60_000;

// How often we look who is to be tried again, and the time between two of them, so many aren't tried at once.
export const RETRY_CHECK_MS = 10_000;
export const RETRY_SPREAD_MS = 500;

// A file's channel that came before its offer was handled (see receiveFile) waits this long for it, then is refused
// (the file goes again with the next connection).
export const FILE_OFFER_WAIT_MS = 2_000;

// A connection open this long has brought every copy they send again of their messages that came before it opened
// (they send them as it opens): the markers of those we deleted can go (see DeletedMessage).
export const MARKER_KEEP_MS = 60_000;

// How often we look for live locations that ended, stops no longer sent and our markers no longer needed.
export const EXPIRE_CHECK_MS = 60_000;
