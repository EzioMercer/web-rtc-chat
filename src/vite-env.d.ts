/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Comma-separated relay URLs that replace the built-in ones (used for local testing).
  readonly VITE_RELAYS?: string;
  // URL of the Cloudflare Worker that hands out TURN credentials (worker/), replacing ours. Empty: no TURN relay.
  readonly VITE_TURN_URL?: string;
}

// Identifies the running build (see vite.config.ts).
declare const __APP_VERSION__: string;
declare const __APP_BUILT__: number;

interface Window {
  // What the page shows when the app can't show anything itself (see index.html).
  startFailure?: {
    // `report`: for a bug report, see failureReport.
    show: (report: string) => void;
    // The app started: errors are its own business from now on.
    done: () => void;
  };
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
