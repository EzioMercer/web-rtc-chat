import type { Chat } from './types.ts';

// A chat with nothing in it. What is kept of each chat starts here.
export const newChat = (): Chat => ({ messages: [], gaps: [], waiting: [], unread: {}, pins: {}, telling: [] });
