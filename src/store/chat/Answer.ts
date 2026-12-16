import type { ReplyLinks } from '../../core/chat/types.ts';

// What a message joining a chat answers, if anything: the message, the part of it if only some of its words, and its
// edit number then (see ReplyLinks).
export type Answer = Pick<ReplyLinks, 'replyTo' | 'part' | 'version'>;
