// Where the browser tests find the app: http://localhost:5173, or the port in PORT, so several people (or agents) can
// test their own copies at the same time.
const PORT = process.env.PORT ?? 5173;

export const ORIGIN = `http://localhost:${PORT}`;
export const APP_URL = `${ORIGIN}/web-rtc-chat/`;
