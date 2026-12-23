import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { SAVE_DELAY_MS } from '../../src/core/history/config.ts';
import { deleteChat } from '../../src/core/history/deleteChat.ts';
import { historySaver } from '../../src/core/history/historySaver.ts';
import { historyState } from '../../src/core/history/historyState.ts';
import { isSaving } from '../../src/core/history/isSaving.ts';
import type { ChatSnapshot } from '../../src/core/history/types.ts';
import { writeMessages } from '../../src/core/history/writeMessages.ts';

vi.mock('../../src/core/history/isSaving.ts', () => ({ isSaving: vi.fn(() => true) }));
vi.mock('../../src/core/storage/data.ts', () => ({ data: { write: vi.fn(() => Promise.resolve()) } }));
vi.mock('../../src/core/storage/fileStore.ts', () => ({ fileStore: { remove: vi.fn(() => Promise.resolve()) } }));
vi.mock('../../src/core/history/writeMessages.ts', () => ({ writeMessages: vi.fn() }));

const K = 'c1';

const chat = (...ids: string[]): ChatSnapshot => ({
  messages: ids.map((id): Message => ({ kind: MessageKind.Text, id, from: MessageAuthor.Me, text: id, at: 1 })),
  waiting: [],
  unread: undefined,
  pins: undefined,
  telling: undefined,
  gaps: [],
});

const failed = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  historySaver.reset();
  historySaver.setErrorHandler(failed);
  historyState.loaded = true;
  failed.mockReset();
  vi.mocked(isSaving).mockReturnValue(true);
  vi.mocked(writeMessages).mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('historySaver', () => {
  it('a scheduled save waits for the changes after it', async () => {
    let now = chat('a');

    historySaver.schedule(K, () => now);
    now = chat('a', 'b');
    historySaver.schedule(K, () => now);
    expect(writeMessages).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(writeMessages).toHaveBeenCalledOnce();
    expect(vi.mocked(writeMessages).mock.calls[0][3]).toBe(now);
  });

  it('saveNow writes at once, with what was waiting, and says it is saved', async () => {
    const now = chat('a');

    historySaver.schedule(K, () => now);
    expect(await historySaver.saveNow(K, () => now)).toBe(true);
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(writeMessages).toHaveBeenCalledOnce();

    // Nothing new: nothing to write, and still saved.
    expect(await historySaver.saveNow(K, () => now)).toBe(true);
    expect(writeMessages).toHaveBeenCalledOnce();
  });

  it('saveNow says when it couldn\'t, and tries the same again', async () => {
    const now = chat('a');

    vi.mocked(writeMessages).mockRejectedValueOnce(new Error('Full'));
    expect(await historySaver.saveNow(K, () => now)).toBe(false);
    expect(failed).toHaveBeenCalledOnce();
    expect(await historySaver.saveNow(K, () => now)).toBe(true);

    historyState.loaded = false;
    expect(await historySaver.saveNow(K, () => chat('b'))).toBe(false);
  });

  it('what a deleted chat keeps is written again, also when saves were still running as it was deleted', async () => {
    let written: () => void = () => undefined;

    let now = chat('a', 'kept');

    vi.mocked(writeMessages).mockReturnValueOnce(new Promise<void>((resolve) => {
      written = resolve;
    }));

    const running = historySaver.saveNow(K, () => now);
    const waiting = historySaver.saveNow(K, () => now);

    await vi.advanceTimersByTimeAsync(0);
    now = { ...now, messages: now.messages.slice(1) };

    const deleted = deleteChat(K);

    written();
    await Promise.all([running, waiting, deleted]);
    vi.mocked(writeMessages).mockClear();

    await historySaver.saveNow(K, () => now);
    expect(writeMessages).toHaveBeenCalledOnce();
    expect(vi.mocked(writeMessages).mock.calls[0][1].messages).toEqual([]);
    expect(vi.mocked(writeMessages).mock.calls[0][2].size).toBe(0);
  });

  it('where nothing is ever saved, nothing is left unsaved', async () => {
    vi.mocked(isSaving).mockReturnValue(false);
    expect(await historySaver.saveNow(K, () => chat('a'))).toBe(true);
    expect(writeMessages).not.toHaveBeenCalled();
  });
});
