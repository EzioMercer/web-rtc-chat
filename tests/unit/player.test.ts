import { beforeEach, describe, expect, it, vi } from 'vitest';
import { durationOf } from '../../src/features/player/durationOf.ts';
import { frameSize } from '../../src/features/player/frameSize.ts';
import { jumpBy } from '../../src/features/player/jumpBy.ts';
import { jumpTo } from '../../src/features/player/jumpTo.ts';
import { keepAt } from '../../src/features/player/keepAt.ts';
import { setVolume } from '../../src/features/player/setVolume.ts';
import { shapeOf } from '../../src/features/player/shapeOf.ts';
import { soundLevel } from '../../src/features/player/soundLevel.ts';
import { startPlayer } from '../../src/features/player/startPlayer.ts';
import { toggleMuted } from '../../src/features/player/toggleMuted.ts';

// As much of a browser's player as these look at.
class FakeMedia extends EventTarget {
  currentTime = 0;
  duration = NaN;
  volume = 1;
  muted = false;
  seeking = false;
  currentSrc = 'blob:one';

  as<T extends HTMLMediaElement = HTMLMediaElement>() {
    return this as unknown as T;
  }
}

const media = (more: Partial<FakeMedia> = {}) => Object.assign(new FakeMedia(), more);

describe('our player', () => {
  beforeEach(() => {
    soundLevel.chosen = 1;
  });

  it('knows no length until there is one', () => {
    expect(durationOf(media().as())).toBe(0);
    expect(durationOf(media({ duration: Infinity }).as())).toBe(0);
    expect(durationOf(media({ duration: 12.5 }).as())).toBe(12.5);
  });

  it('never goes outside of what it plays', () => {
    const player = media({ duration: 60 });

    jumpTo(player.as(), -4);
    expect(player.currentTime).toBe(0);
    jumpTo(player.as(), 90);
    expect(player.currentTime).toBe(60);
  });

  it.each([
    [60, 5],
    [20, 2],
  ])('jumps by 5 seconds, less in a short one: %i s by %i', (duration, step) => {
    const player = media({ duration, currentTime: 10 });

    jumpBy(player.as(), 1);
    expect(player.currentTime).toBe(10 + step);
    jumpBy(player.as(), -2);
    expect(player.currentTime).toBe(10 - step);
  });

  it('remembers how loud it was, also while it is muted', () => {
    const player = media();

    setVolume(player.as(), 0.4);
    expect(player).toMatchObject({ volume: 0.4, muted: false });
    setVolume(player.as(), -0.2);
    expect(player).toMatchObject({ volume: 0.4, muted: true });
    toggleMuted(player.as());
    expect(player).toMatchObject({ volume: 0.4, muted: false });
    setVolume(player.as(), 1.7);
    expect(player.volume).toBe(1);
  });

  it('starts as loud as the last one was set', () => {
    setVolume(media().as(), 0.3);

    const next = media({ duration: 5 });

    startPlayer(next.as());
    expect(next.volume).toBe(0.3);
  });

  it('finds out how long a recording is that doesn\'t say, by going to its end and back', () => {
    const player = media({ duration: Infinity });

    startPlayer(player.as());
    expect(player.currentTime).toBeGreaterThan(1e6);
    player.duration = 7;
    player.dispatchEvent(new Event('durationchange'));
    expect(player.currentTime).toBe(0);
  });

  it('doesn\'t go looking in one that isn\'t in memory', () => {
    const player = media({ duration: Infinity, currentSrc: 'https://app.test/saved-file/1' });

    startPlayer(player.as());
    expect(player.currentTime).toBe(0);
  });

  it('knows a video\'s shape, and that a sound has none', () => {
    expect(shapeOf(Object.assign(media(), { videoWidth: 640, videoHeight: 320 }).as())).toBe(2);
    expect(shapeOf(Object.assign(media(), { videoWidth: 0, videoHeight: 0 }).as())).toBe(0);
    expect(shapeOf(media().as())).toBe(0);
  });

  it.each([
    [16 / 9, { width: 120, height: 68 }],
    [9 / 16, { width: 45, height: 80 }],
    [0, { width: 120, height: 80 }],
  ])('draws a frame as big as fits, in its own shape: %f', (shape, size) => {
    expect(frameSize(shape, { width: 120, height: 80 })).toEqual(size);
  });

  // While it is dragged, moments come faster than frames are drawn.
  it('draws one frame before it goes to the next', () => {
    const video = media({ seeking: true, currentTime: 3 });
    const heard = vi.spyOn(video, 'removeEventListener');
    const stop = keepAt(video.as<HTMLVideoElement>(), 9);

    expect(video.currentTime).toBe(3);
    video.seeking = false;
    video.dispatchEvent(new Event('seeked'));
    expect(video.currentTime).toBe(9);
    stop();
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
