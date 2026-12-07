import { sessions } from './state.ts';

// Adds a line to `key`'s connection log (Details), if it has a connection.
export const logToSession = (key: string, text: string) => {
  sessions.get(key)?.log(text);
};
