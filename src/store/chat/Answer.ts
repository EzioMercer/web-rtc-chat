import type { ReplyLinks } from '../../core/chat/types.ts';

// What a message joining a chat answers, if anything: the message, and the part of it if only some of its words (see
// ReplyLinks).
export type Answer = Pick<ReplyLinks, 'replyTo' | 'part'>;
