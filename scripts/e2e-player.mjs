// The app's own player for video and sound files. "works" (Chromium, Firefox, WebKit): played and paused by a click,
// by its button and by keys; the timeline pressed, dragged (gone to once let go of) and moved by the arrow keys; the
// frame pointed at shown above it, of the right moment; the volume by its button, its slider and keys, kept for the
// next player; the speed; one heard at a time; full screen in and out, also where the browser has none (then it fills
// the window, from inside the chat's list, and Escape or going back closes it); its buttons going away while it plays;
// neither the message's menu nor a reaction from pressing it; what it can't play said. "tab": in a tab of its own,
// drawn again after a reload. "phone": what a finger does. "drawn": every state it has, with screenshots.
//   npm run e2e -- player [--shots=folder]
import { chromium, devices, firefox, webkit } from 'playwright';
import { addContact } from './lib/addContact.mjs';
import { makeFilm } from './lib/makeFilm.mjs';
import { makeWav } from './lib/makeWav.mjs';
import { newUser } from './lib/newUser.mjs';
import { pause } from './lib/pause.mjs';
import { putFiles } from './lib/putFiles.mjs';
import { runParts } from './lib/runParts.mjs';
import { shot } from './lib/shot.mjs';
import { SHOTS } from './lib/shots.mjs';
import { soon } from './lib/soon.mjs';
import { report } from './report.mjs';

const WIDE = { width: 1000, height: 760 };
const SECONDS = 30;
const FRAMES = {
  wide: { width: 640, height: 360 },
  tall: { width: 360, height: 640 },
  flat: { width: 640, height: 128 },
};

const { section } = report;

const check = (what, ok) => report.check(ok, what);

const film = async (name, shape = 'wide') => ({
  ...await makeFilm(name, { ...FRAMES[shape], seconds: SECONDS }),
  frame: FRAMES[shape],
});

const song = name => makeWav(name, { seconds: 60 });

const broken = { name: 'broken.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not really a video') };

const start = async (type, files, { device = WIDE, ...options } = {}) => {
  const { browser, context, page } = await newUser(type, type.name(), {
    device,
    locale: 'en-GB',
    deviceScaleFactor: SHOTS ? 2 : 1,
    ...options,
  });

  await addContact(page, { id: 'friend', name: 'Leyla' });
  await putFiles(page, 'friend', files);
  await page.getByRole('button', { name: /^Leyla/ }).first().click();
  await playerOf(page, files.at(-1).name).waitFor();

  return { browser, context, page };
};

const messageOf = (page, name) => page.locator(`[data-id="p.${name}"]`);

const playerOf = (page, name) => page.getByRole('group', { name, exact: true });

// The one that is heard, not the small one that shows a frame.
const mediaOf = player => player.locator('video:not([aria-hidden]), audio');

// By the mouse itself: hover() and click() look again for the button, and scroll the list for it. `open`: once its
// slider is there.
const pressVolume = async (page, player, open = () => pause(300)) => {
  const { x, y, width, height } = await button(player, 'Mute').boundingBox();

  await page.mouse.move(x + width / 2, y + height / 2, { steps: 4 });
  await open();
  await page.mouse.down();
  await page.mouse.up();
};

const stateOf = player => mediaOf(player).evaluate(({ paused, currentTime, muted, volume, playbackRate, error }) => ({
  paused,
  at: currentTime,
  muted,
  volume,
  rate: playbackRate,
  error: error !== null,
}));

const isMuted = player => soon(async () => (await stateOf(player)).muted);

const ready = player => soon(() => mediaOf(player).evaluate(media => media.readyState >= 2 && media.duration > 0));

const plays = (player, yes = true) => soon(async () => (await stateOf(player)).paused !== yes, 5000);

const at = async (player, seconds, within = 0.6) => soon(
  async () => Math.abs((await stateOf(player)).at - seconds) < within,
  5000,
);

const button = (player, name) => player.getByRole('button', { name, exact: true });

const timelineOf = player => player.getByRole('slider', { name: 'Position' });

// Points at a part of the timeline (0 to 1).
const pointAt = async (page, player, part) => {
  const box = await timelineOf(player).boundingBox();

  await page.mouse.move(box.x + box.width * part, box.y + box.height / 2, { steps: 3 });
};

// How far (px) the time and the frame shown stand from what they are about, the dot (or the mark where the mouse only
// points), middle from middle; whether that is under both; and how far it is from the mouse.
const anchoredTo = (player, what, part) => player.evaluate((element, { name, share }) => {
  const middle = (one) => {
    const { left, right, width } = one.getBoundingClientRect();

    return { left, right, at: left + width / 2 };
  };

  const line = element.querySelector('[role="slider"][aria-valuetext]').getBoundingClientRect();
  const anchor = element.querySelector(`[class*="_${name}_"]`);
  const shown = [...element.querySelectorAll('[class*="_tip_"] > *')];

  if (!anchor || !shown.length) {
    return null;
  }

  const { at } = middle(anchor);

  return {
    off: shown.map(one => Math.round(middle(one).at - at)),
    under: shown.every(one => middle(one).left <= at + 1 && middle(one).right >= at - 1),
    mouse: Math.round(at - line.left - line.width * share),
    inside: shown.every(one => middle(one).left >= line.left - 9 && middle(one).right <= line.right + 9),
  };
}, { name: what, share: part });

// The colour in the middle of the top edge of a video, as degrees around the colour wheel: what part of the film it is.
const hueOf = video => video.evaluate((element) => {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');

  canvas.width = 40;
  canvas.height = 40;
  context.drawImage(element, 0, 0, 40, 40);

  const [r, g, b] = [...context.getImageData(30, 2, 1, 1).data].map(value => value / 255);
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);

  if (!range) {
    return -1;
  }

  const sector = max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;

  return sector * 60;
});

const isFull = (page, player) => player.evaluate((element) => {
  const { x, y, width, height } = element.getBoundingClientRect();

  // Seen, not only as big: nothing lies over its corner.
  return x === 0 && y === 0 && width === innerWidth && height === innerHeight
    && element.contains(document.elementFromPoint(4, 4));
});

const works = async (type) => {
  section(`${type.name()}: a video and a sound in the chat`);

  const { browser, page } = await start(type, [await film('trip.mp4'), song('song.wav'), broken]);
  const video = playerOf(page, 'trip.mp4');
  const sound = playerOf(page, 'song.wav');

  try {
    await video.scrollIntoViewIfNeeded();
    check('the video is read', await ready(video));
    check('the sound is read', await ready(sound));
    check('nothing plays by itself', (await stateOf(video)).paused && (await stateOf(sound)).paused);
    check(
      'it says what it can\'t play',
      await soon(() => playerOf(page, 'broken.mp4').getByText('It can\'t be played here').isVisible()),
    );

    await mediaOf(video).click({ position: { x: 40, y: 40 } });
    check('a click on the video plays it', await plays(video));
    check('and it goes on', await soon(async () => (await stateOf(video)).at > 0.4, 5000));
    await mediaOf(video).click({ position: { x: 40, y: 40 } });
    check('another pauses it', await plays(video, false));
    await pause(400);
    check('without the message\'s menu', await page.getByRole('menu').count() === 0);

    await pointAt(page, video, 0.5);
    await page.mouse.down();
    await page.mouse.up();
    check(`a press on the timeline goes there (${(await stateOf(video)).at})`, await at(video, SECONDS / 2));

    await pointAt(page, video, 0.25);

    const frame = video.locator('video[aria-hidden]');

    check(
      'pointed at, the timeline shows the frame of that moment',
      await soon(async () => await frame.count() === 1 && Math.abs(await hueOf(frame) - 90) < 15, 8000),
    );
    check('with its time', await video.getByText('0:07', { exact: true }).isVisible());
    check('and stays where it is', await at(video, SECONDS / 2));
    await page.mouse.down();
    await pointAt(page, video, 0.8);
    check('dragged, it stays there too', await at(video, SECONDS / 2));
    await page.mouse.up();
    check(`until it is let go of (${(await stateOf(video)).at})`, await at(video, SECONDS * 0.8));
    await page.mouse.move(5, 5);
    check('the frame is gone with the pointer', await soon(async () => await frame.count() === 0));

    await timelineOf(video).focus();
    await page.keyboard.press('ArrowLeft');
    check('left goes back a little', await at(video, SECONDS * 0.8 - 3));
    await page.keyboard.press('Home');
    check('Home to the start', await at(video, 0));
    await page.keyboard.press('Space');
    check('Space plays it', await plays(video));

    await button(sound, 'Play').click();
    check('the sound plays', await plays(sound));
    check('and the video pauses: one at a time', await plays(video, false));
    await button(sound, 'Pause').click();
    check('its button pauses it', await plays(sound, false));
    await pointAt(page, sound, 0.5);
    check('its timeline says the time pointed at', await sound.getByText('0:30', { exact: true }).isVisible());

    for (const [what, player] of [['video', video], ['sound', sound]]) {
      const shown = what === 'video' ? 2 : 1;

      await player.scrollIntoViewIfNeeded();
      await pointAt(page, player, 0.6);

      const pointed = await anchoredTo(player, 'mark', 0.6);

      check(`${what}, only pointed at: over a mark where the mouse is`, Math.abs(pointed.mouse) <= 1
      && pointed.off.length === shown && pointed.off.every(off => Math.abs(off) <= 1));
      await page.mouse.down();

      const places = [0, 0.03, 0.12, 0.35, 0.5, 0.65, 0.88, 0.97, 1];
      const found = [];

      for (const place of places) {
        await pointAt(page, player, place);
        found.push(await anchoredTo(player, 'knob', place));
      }

      check(`${what}, dragged: the dot is where the mouse is`, found.every(one => Math.abs(one.mouse) <= 1));
      check('and no mark besides', await player.locator('[class*="_mark_"]').count() === 0);
      check('what is shown stays over the dot everywhere, and inside', found.every(one => one.under && one.inside));
      check('the time in the middle over it nearly to the ends', found.slice(2, -2)
        .every(({ off }) => Math.abs(off.at(-1)) <= 1));
      check('the frame wherever there is room', found.slice(3, -3).every(({ off }) => Math.abs(off[0]) <= 1));
      await pointAt(page, player, 0);
      await page.mouse.up();
    }

    await pressVolume(page, sound);
    check('the sound off, by a press where the mouse was as its slider opened', await isMuted(sound));
    // From the button after it: WebKit goes on from where the mouse was pressed last, not from what has the focus.
    await button(sound, 'More').focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('ArrowLeft');
    check('its slider is for how loud', await soon(async () => await sound.getByRole('slider', { name: 'Volume' })
      .evaluate(slider => slider === document.activeElement)));
    await sound.getByRole('slider', { name: 'Volume' }).fill('0.4');
    check('as loud as its slider says, and heard again', await soon(async () => {
      const { volume, muted } = await stateOf(sound);

      return Math.abs(volume - 0.4) < 0.01 && !muted;
    }));

    await button(sound, 'More').click();
    await page.getByRole('menuitemradio', { name: '1.5×' }).click();
    check('the speed', (await stateOf(sound)).rate === 1.5);
    await button(sound, 'More').click();
    check('chosen in its menu', await page.getByRole('menuitemradio', { name: '1.5×', checked: true }).count() === 1);
    await page.keyboard.press('Escape');
    check('closed by Escape', await page.getByRole('menu').count() === 0);

    // Its buttons go away while it plays, and come back with the mouse.
    await mediaOf(video).hover({ position: { x: 40, y: 40 } });
    await page.mouse.click((await video.boundingBox()).x + 40, (await video.boundingBox()).y + 40);
    await plays(video);

    const bar = () => button(video, 'Full screen').evaluate((element) => {
      let seen = 1;

      for (let up = element; up; up = up.parentElement) {
        seen *= Number(getComputedStyle(up).opacity);
      }

      return seen;
    });

    await page.mouse.move((await video.boundingBox()).x + 50, (await video.boundingBox()).y + 50);
    check('its buttons show as the mouse moves over it', await soon(async () => await bar() === 1));
    check('and go away after a while', await soon(async () => await bar() === 0, 6000));
    await page.mouse.move((await video.boundingBox()).x + 60, (await video.boundingBox()).y + 50);
    check('until it moves again', await soon(async () => await bar() === 1));

    await button(video, 'Full screen').click();
    check('full screen', await soon(() => isFull(page, video)));
    check('still playing', !(await stateOf(video)).paused);

    const { volume } = await stateOf(video);

    await page.keyboard.press('ArrowDown');
    check('there, down is quieter', await soon(async () => (await stateOf(video)).volume < volume));
    await page.keyboard.press('KeyF');
    check('F leaves it', await soon(async () => !await isFull(page, video)));
    check('and it plays on in its place', !(await stateOf(video)).paused);
    await mediaOf(video).dblclick({ position: { x: 40, y: 40 } });
    check('a double-click is full screen too', await soon(() => isFull(page, video)));
    check('and no reaction', await messageOf(page, 'trip.mp4').getByText('❤️').count() === 0);
    await page.keyboard.press('KeyF');
    await soon(async () => !await isFull(page, video));

    // As on an iPhone: no full screen for anything but the browser's own player.
    await page.evaluate(() => {
      Element.prototype.requestFullscreen = undefined;
    });
    await mediaOf(video).hover({ position: { x: 40, y: 40 } });
    await button(video, 'Full screen').click();
    check('without the browser\'s full screen it fills the window', await soon(() => isFull(page, video)));
    check('playing on', !(await stateOf(video)).paused);
    await page.keyboard.press('Escape');
    check('Escape closes it', await soon(async () => !await isFull(page, video)));
    check('and the chat stays', await messageOf(page, 'song.wav').isVisible());
    await mediaOf(video).hover({ position: { x: 40, y: 40 } });
    await button(video, 'Full screen').click();
    await soon(() => isFull(page, video));
    await page.goBack();
    check('going back closes it too', await soon(async () => !await isFull(page, video)));
    check('and not the chat', await messageOf(page, 'song.wav').isVisible());
  } finally {
    await browser.close();
  }
};

const tab = async (type) => {
  section(`${type.name()}: a tab of its own`);

  const { browser, context, page } = await start(type, [await film('trip.mp4'), song('song.wav')]);

  try {
    for (const name of ['trip.mp4', 'song.wav']) {
      const [opened] = await Promise.all([
        context.waitForEvent('page'),
        page.getByRole('button', { name, exact: true }).click(),
      ]);
      const player = playerOf(opened, name);

      await player.waitFor();
      check(`${name}: our player in its tab`, await ready(player));
      check('named by it', await opened.title() === name);
      await button(player, /^(Play|Pause)$/).waitFor();

      if ((await stateOf(player)).paused) {
        await opened.keyboard.press('Tab');
        await button(player, 'Play').click();
      }

      check('it plays', await plays(player));

      const { volume } = await stateOf(player);

      await player.press('ArrowDown');
      check('down is quieter', await soon(async () => (await stateOf(player)).volume < volume));
      await opened.reload();
      check('reloaded, it is there again', await soon(async () => await player.count() === 1 && ready(player)));
      await opened.close();
    }
  } finally {
    await browser.close();
  }
};

const phone = async (type, device) => {
  section(`${type.name()}: a phone`);

  const { browser, page } = await start(type, [await film('tall.mp4', 'tall'), song('song.wav')], {
    device: { ...devices[device], deviceScaleFactor: SHOTS ? 3 : 1 },
  });
  const video = playerOf(page, 'tall.mp4');

  try {
    await video.scrollIntoViewIfNeeded();
    await ready(video);
    await button(video, 'Play').tap();
    check('a tap on its button plays it', await plays(video));

    const buttonsShow = (yes = true) => soon(async () => yes === await button(video, 'Pause')
      .evaluate(one => getComputedStyle(one).pointerEvents !== 'none'), 2000);

    check('its buttons stay a while', await buttonsShow());
    await mediaOf(video).tap({ position: { x: 20, y: 40 } });
    check('a tap beside it puts them away', await buttonsShow(false));
    await mediaOf(video).tap({ position: { x: 20, y: 40 } });
    check('another one brings them back', await buttonsShow());
    await shot(page, `phone-${type.name()}-playing`);
    check('it plays on meanwhile', !(await stateOf(video)).paused);
    await button(video, 'Pause').tap();
    check('the button in the middle pauses it', await plays(video, false));
    await button(video, 'More').tap();
    check('no room for the volume: its menu has it', await page.getByRole('menuitem', { name: 'Mute' }).count() === 1);
    await shot(page, `phone-${type.name()}-menu`);
    await page.getByRole('menuitem', { name: 'Mute' }).tap();
    check('and turns it off', (await stateOf(video)).muted);
    await button(video, 'Full screen').tap();
    check('full screen', await soon(() => isFull(page, video)));
    await shot(page, `phone-${type.name()}-full`);
    await button(video, 'Exit full screen').tap();
    check('and back', await soon(async () => !await isFull(page, video)));
    check('no menu came from all that', await page.getByRole('menu').count() === 0);
  } finally {
    await browser.close();
  }
};

// What sticks out of the player, is too small for a finger or lies over another button, of what shows.
const badlyPlaced = player => player.evaluate((element) => {
  const around = element.getBoundingClientRect();
  const boxes = [...element.querySelectorAll('button')]
    .filter(one => one.checkVisibility() && !one.closest('[popover]'))
    .map(one => ({ name: one.getAttribute('aria-label'), ...one.getBoundingClientRect().toJSON() }));

  return boxes.filter(box => box.width < 43.5 || box.height < 43.5
    || box.left < around.left - 1 || box.right > around.right + 1 || box.bottom > around.bottom + 1
    || boxes.some(other => other !== box && other.left < box.right - 1 && other.right > box.left + 1
      && other.top < box.bottom - 1 && other.bottom > box.top + 1)).map(({ name }) => name);
});

const frameDrawn = player => soon(
  () => player.locator('video[aria-hidden]').evaluate(one => one.readyState >= 2 && !one.seeking),
);

const TOUR = { wide: 'wide.mp4', tall: 'tall.mp4', small: 'small.mp4', song: 'song.wav' };

// Every state of a video in the chat, then of a sound, one picture each.
const drawnStates = async () => {
  section('chromium: every state');

  const { browser, context, page } = await start(chromium, [
    await film(TOUR.wide),
    await film(TOUR.tall, 'tall'),
    await film(TOUR.small, 'flat'),
    broken,
    song(TOUR.song),
  ], { device: { width: 1000, height: 900 }, reducedMotion: 'no-preference' });
  const video = playerOf(page, TOUR.wide);
  const sound = playerOf(page, TOUR.song);

  // With a little of what is around it: a time pointed at stands over the bubble's edge.
  const around = async (name, file) => {
    if (SHOTS) {
      const { x, y, width, height } = await messageOf(page, name).boundingBox();

      await pause(300);
      await page.screenshot({
        path: `${SHOTS}/${file}.png`,
        clip: { x: x - 12, y: y - 20, width: width + 24, height: height + 32 },
      });
    }
  };

  const ofVideo = name => around(TOUR.wide, `video-${name}`);

  const ofSound = name => around(TOUR.song, `sound-${name}`);

  const away = () => page.mouse.move(990, 890);

  const over = () => mediaOf(video).hover({ position: { x: 60, y: 60 } });

  const go = (player, seconds) => mediaOf(player).evaluate((media, to) => {
    media.currentTime = to;
  }, seconds);

  try {
    await video.scrollIntoViewIfNeeded();
    await ready(video);
    await away();
    await ofVideo('01-at-rest');
    await page.keyboard.press('Tab');
    await button(video, 'Play').focus();
    await ofVideo('02-at-rest-by-keyboard');
    await go(video, 9);
    await over();
    await button(video, 'Play').click();
    await ofVideo('03-playing');
    await away();
    await page.evaluate(() => document.activeElement?.blur());
    await ofVideo('04-playing-nobody-moves');
    await over();
    await mediaOf(video).click({ position: { x: 60, y: 60 } });
    await plays(video, false);
    await away();
    await ofVideo('05-paused');
    check('its buttons are where they should be', !(await badlyPlaced(video)).length);
    await pointAt(page, video, 0.7);
    await frameDrawn(video);
    await ofVideo('06-pointing-at-the-timeline');
    await page.mouse.down();
    await pointAt(page, video, 0.12);
    await frameDrawn(video);
    await ofVideo('07-dragging');
    await page.mouse.up();
    await over();
    await pressVolume(page, video, () => ofVideo('08-volume'));
    check('muted by a press where the mouse was as its slider opened', await isMuted(video));
    await away();
    await ofVideo('09-muted');
    await button(video, 'Unmute').click();
    await button(video, 'More').click();
    await shot(page, 'video-10-menu');
    await page.getByRole('menuitemradio', { name: '1.5×' }).click();
    await away();
    await mediaOf(video).evaluate((media) => {
      Object.defineProperty(media, 'readyState', { configurable: true, get: () => 2 });
      void media.play();
    });
    await pause(700);
    await ofVideo('11-waiting-for-more');
    check('it says that it waits', await video.getByRole('status', { name: 'Loading…' }).count() === 1);
    await mediaOf(video).evaluate((media) => {
      delete media.readyState;
      media.currentTime = media.duration - 0.2;
    });
    await soon(() => mediaOf(video).evaluate(media => media.ended));
    await ofVideo('12-at-its-end');
    await button(video, 'More').click();
    await page.getByRole('menuitem', { name: 'Open a floating window' }).click();
    await soon(() => page.evaluate(() => document.pictureInPictureElement !== null), 2000);
    await ofVideo('13-in-a-floating-window');
    await page.evaluate(() => document.exitPictureInPicture().catch(() => undefined));
    await playerOf(page, broken.name).scrollIntoViewIfNeeded();
    await around(broken.name, 'video-14-cannot-be-played');

    const small = playerOf(page, TOUR.small);

    await small.scrollIntoViewIfNeeded();
    await away();
    await around(TOUR.small, 'video-15-too-flat-for-buttons');

    const tall = playerOf(page, TOUR.tall);

    await tall.scrollIntoViewIfNeeded();
    await ready(tall);
    await around(TOUR.tall, 'video-16-upright');
    await go(tall, 12);
    await away();
    await around(TOUR.tall, 'video-17-upright-paused');
    check('the narrow one\'s buttons too', !(await badlyPlaced(tall)).length);
    await pointAt(page, tall, 0.9);
    await frameDrawn(tall);
    await around(TOUR.tall, 'video-18-upright-pointing');
    await video.scrollIntoViewIfNeeded();
    await go(video, 14);
    await button(video, 'Full screen').click();
    await soon(() => isFull(page, video));
    await page.mouse.move(500, 300);
    await shot(page, 'full-01-paused');
    await pointAt(page, video, 0.66);
    await frameDrawn(video);
    await shot(page, 'full-02-pointing');
    await button(video, 'More').click();
    await shot(page, 'full-03-menu');
    await page.keyboard.press('Escape');
    await button(video, 'Mute').hover();
    await shot(page, 'full-04-volume');
    await page.mouse.move(500, 300);
    await page.keyboard.press('KeyK');
    await soon(async () => await button(video, 'Pause').evaluate(one => getComputedStyle(one).opacity === '0'), 6000);
    await shot(page, 'full-05-playing-nobody-moves');
    await page.keyboard.press('KeyF');
    await soon(async () => !await isFull(page, video));
    await page.keyboard.press('KeyK');

    await sound.scrollIntoViewIfNeeded();
    await away();
    await ofSound('01-at-rest');
    check('the sound\'s buttons too', !(await badlyPlaced(sound)).length);
    await go(sound, 21);
    await button(sound, 'Play').click();
    await away();
    await ofSound('02-playing');
    await button(sound, 'Pause').click();
    await away();
    await ofSound('03-paused');
    await pointAt(page, sound, 0.8);
    await ofSound('04-pointing-at-the-timeline');
    await button(sound, 'Mute').hover();
    await ofSound('05-volume');
    await button(sound, 'Mute').click();
    await away();
    await ofSound('06-muted');
    await button(sound, 'Unmute').click();
    await button(sound, 'More').click();
    await shot(page, 'sound-07-menu');
    await page.keyboard.press('Escape');
    await timelineOf(sound).focus();
    await page.keyboard.press('ArrowRight');
    await away();
    await ofSound('08-by-keyboard');

    for (const [name, label] of [[TOUR.wide, 'video'], [TOUR.song, 'sound']]) {
      const [opened] = await Promise.all([
        context.waitForEvent('page'),
        page.getByRole('button', { name, exact: true }).click(),
      ]);
      const player = playerOf(opened, name);

      await player.waitFor();
      await ready(player);
      await go(player, 11);
      await mediaOf(player).evaluate(media => media.pause());
      await opened.mouse.move(400, 300);
      await shot(opened, `tab-${label}`);
      await opened.close();
    }
  } finally {
    await browser.close();
  }
};

// Files on their way, or that never came: their place, before there is anything to play.
const drawnComing = async () => {
  section('chromium: before it can be played');

  const { frame, ...file } = await film('sending.mp4');

  const coming = (name, more) => ({ name, mimeType: 'video/mp4', frame, ...more });

  const { browser, page } = await start(chromium, [
    coming('coming.mp4', { transferred: 2_000_000 }),
    coming('stopped.mp4', { status: 2, error: 1, transferred: 1_000_000 }),
    coming('getting-ready.mp4', { making: 0, transferred: 0 }),
    { name: 'coming.mp3', mimeType: 'audio/mpeg', transferred: 3_000_000 },
    { name: 'stopped.mp3', mimeType: 'audio/mpeg', status: 2, error: 1 },
    { ...file, frame, name: 'waiting.mp4', from: 'me', status: 3 },
    {
      ...file,
      frame,
      name: 'sending.mp4',
      from: 'me',
      status: 0,
      transferred: Math.round(file.buffer.length * 0.6),
    },
  ], { device: { width: 1000, height: 900 } });

  try {
    for (const name of ['coming.mp4', 'stopped.mp4', 'getting-ready.mp4', 'coming.mp3', 'stopped.mp3']) {
      await messageOf(page, name).scrollIntoViewIfNeeded();
      check(`${name}: nothing to play yet`, await playerOf(page, name).count() === 0);
      await shot(messageOf(page, name), `coming-${name.replace('.', '-')}`);
    }

    for (const name of ['waiting.mp4', 'sending.mp4']) {
      await messageOf(page, name).scrollIntoViewIfNeeded();
      check(`${name}: ours can be played meanwhile`, await ready(playerOf(page, name)));
      await shot(messageOf(page, name), `going-${name.replace('.', '-')}`);
    }
  } finally {
    await browser.close();
  }
};

// A chat with a video and a sound from each side, as one screen.
const drawnChat = async (label, type, { theme, bigText, language, ...options }) => {
  section(`${type.name()}: ${label}`);

  const { browser, page } = await start(type, [
    await film('theirs.mp4'),
    song('theirs.wav'),
    { ...await film('ours.mp4', 'tall'), from: 'me' },
    { ...song('ours.wav'), from: 'me' },
  ], {
    ...options,
    // As the browser is set: from the start on.
    ready: context => context.addInitScript((size) => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = size;
      });
    }, bigText ? '200%' : ''),
  });

  try {
    if (language) {
      await page.evaluate(async (code) => {
        const { store } = await import('/web-rtc-chat/src/store/store.ts');
        const { setLanguage } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');

        await store.dispatch(setLanguage(code));
      }, language);
    }

    if (theme) {
      await page.evaluate(async ([look, contrast]) => {
        const { store } = await import('/web-rtc-chat/src/store/store.ts');
        const { chooseTheme } = await import('/web-rtc-chat/src/store/thunks/theme/chooseTheme.ts');

        store.dispatch(chooseTheme({ theme: look, contrast, animations: 2 }));
      }, theme);
    }

    for (const name of ['theirs.mp4', 'ours.mp4', 'theirs.wav', 'ours.wav']) {
      const player = playerOf(page, name);

      await player.scrollIntoViewIfNeeded();
      await ready(player);
      await mediaOf(player).evaluate((media) => {
        media.currentTime = media.duration * 0.4;
      });
      check(`${name}: its buttons are where they should be`, !(await badlyPlaced(player)).join());
    }

    await playerOf(page, 'theirs.mp4').scrollIntoViewIfNeeded();
    await shot(page, `chat-${label}-1`);
    await playerOf(page, 'ours.wav').scrollIntoViewIfNeeded();
    await shot(page, `chat-${label}-2`);
  } finally {
    await browser.close();
  }
};

const TALL = { width: 900, height: 1000 };

await runParts({
  'works chromium': () => works(chromium),
  'works firefox': () => works(firefox),
  'works webkit': () => works(webkit),
  'tab chromium': () => tab(chromium),
  'tab firefox': () => tab(firefox),
  'tab webkit': () => tab(webkit),
  'phone chromium': () => phone(chromium, 'Pixel 7'),
  'phone webkit': () => phone(webkit, 'iPhone 13'),
  'drawn states': () => drawnStates(),
  'drawn coming': () => drawnComing(),
  'drawn light': () => drawnChat('light', chromium, { device: TALL, theme: [1, 2] }),
  'drawn dark': () => drawnChat('dark', chromium, { device: TALL, theme: [2, 2] }),
  'drawn light contrast': () => drawnChat('light-contrast', chromium, { device: TALL, theme: [1, 1] }),
  'drawn dark contrast': () => drawnChat('dark-contrast', chromium, { device: TALL, theme: [2, 1] }),
  'drawn iphone': () => drawnChat('iphone', webkit, { device: devices['iPhone 13'] }),
  'drawn small phone': () => drawnChat('small-phone', chromium, {
    device: { ...devices['Pixel 7'], viewport: { width: 320, height: 640 } },
  }),
  'drawn arabic': () => drawnChat('arabic', chromium, { device: devices['Pixel 7'], language: 'ar' }),
  'drawn big text': () => drawnChat('big-text', chromium, { device: { width: 1500, height: 1000 }, bigText: true }),
});
