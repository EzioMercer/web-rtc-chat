// Profiles: in Chromium, Firefox and WebKit a picture is made from an image file, a name saved, a phone number is
// checked (mobile only), saved and spaced, a description and a birthday (with or without the year) saved; the phone's
// country is guessed from the time zone or the language. Two browsers connected by hand-copied codes swap profiles by
// hash (the manual connection stands in for a contact here: each side adds a contact with its id), see changes and
// removals, and keep them after a reload and a backup restore; a contact left unnamed shows the name they gave
// themselves. Parts set to Nobody in Settings, Privacy are removed on the other side (also when hidden while it was
// away) and come back when set to My contacts again; what is hidden is kept after a reload and goes with a restore.
// Except: a contact ticked there (taken only with Save) is the only one who doesn't see a part, or the only one who
// does.
//   npm run e2e -- profile
import { chromium, firefox, webkit } from 'playwright';
import { connect } from './lib/connect.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { newUser } from './lib/newUser.mjs';
import { addContact } from './lib/addContact.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const { check } = report;

// A new identity in a new browser. `place`: the device's time zone and language, which the phone's country is
// guessed from.
const user = (type, name, place = { timezoneId: 'Asia/Baku', locale: 'en-US' }) => newUser(type, name, {
  viewport: { width: 1000, height: 800 },
  ...place,
});

const ourProfile = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return store.getState().profile;
});

const ourPicture = async page => (await ourProfile(page)).picture;

// A text box of the Profile info window by its label.
const field = (page, name) => page.getByRole('textbox', { name });

// Settings, then its Profile info window (loaded when first opened).
const openProfile = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /Profile info/ }).click();
  await field(page, 'Phone number').waitFor();
};

// Back out of the Profile info window and Settings.
const closeProfile = async (page) => {
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Profile info/ }).waitFor();
  await page.keyboard.press('Escape');
};

// Types a phone number (digits after the country code) and a description, and saves them. The number is checked as
// it is typed: when it can't be saved, Save is off and this resolves with the note shown.
const saveInfo = async (page, digits, about) => {
  await field(page, 'Phone number').fill('');
  await field(page, 'Phone number').pressSequentially(digits);
  await field(page, 'Description').fill(about);

  const note = page.locator('[aria-live]', { hasText: /mobile number|country of your phone/ });

  if (await note.isVisible()) {
    return await page.getByRole('button', { name: 'Save' }).isDisabled() ? await note.textContent() : 'Save is on';
  }

  await page.getByRole('button', { name: 'Save' }).click();
  await waitFor('saved', 5, () => page.getByText('Saved.').isVisible());

  return null;
};

// The mood's square in Profile info, and the window it opens.
const moodBox = page => page.getByRole('button', { name: 'Mood', exact: true });

const moodWindow = page => page.getByRole('dialog', { name: 'Choose a mood' });

// Opens the mood's window, puts a mood in its search at once (as pasting or the emoji panel does), which chooses it
// when it is one emoji, and saves it. Anything else isn't chosen: then the window is closed again and this resolves
// with 'not chosen'.
const saveMood = async (page, mood) => {
  await moodBox(page).click();
  await moodWindow(page).getByRole('textbox', { name: 'Search' }).fill(mood);
  await new Promise(resolve => setTimeout(resolve, 300));

  if (await moodWindow(page).count() > 0) {
    await page.keyboard.press('Escape');
    await moodWindow(page).waitFor({ state: 'detached' });

    return 'not chosen';
  }

  await page.getByRole('button', { name: 'Save' }).click();
  await waitFor('saved', 5, () => page.getByText('Saved.').isVisible());

  return null;
};

// Types and chooses a birthday (the day and year typed, the month's number chosen; '' for none) and saves it. It is
// checked as it is entered: when it can't be saved, Save is off and this resolves with the note shown.
const saveBirthday = async (page, day, month, year) => {
  await page.getByLabel('Day', { exact: true }).fill(day);
  await page.getByLabel('Month', { exact: true }).selectOption(month);
  await page.getByLabel('Year', { exact: true }).fill(year);

  const note = page.locator('[aria-live]', { hasText: /birthday|year|no such date|hasn't come/ });

  if (await note.isVisible()) {
    return await page.getByRole('button', { name: 'Save' }).isDisabled() ? await note.textContent() : 'Save is on';
  }

  await page.getByRole('button', { name: 'Save' }).click();
  await waitFor('saved', 5, () => page.getByText('Saved.').isVisible());

  return null;
};

// A photo-like test image (`width` x `height`, a gradient, so it doesn't compress to nothing) as a PNG file, set as
// our picture through the Profile info window's file input.
const choosePicture = async (page, width, height) => {
  const bytes = await page.evaluate(async ([w, h]) => {
    const canvas = document.createElement('canvas');

    canvas.width = w;
    canvas.height = h;

    const context = canvas.getContext('2d');
    const gradient = context.createLinearGradient(0, 0, w, h);

    gradient.addColorStop(0, '#e33');
    gradient.addColorStop(1, '#33e');
    context.fillStyle = gradient;
    context.fillRect(0, 0, w, h);

    for (let i = 0; i < 400; i += 1) {
      context.fillStyle = `hsl(${i * 37 % 360} 80% 50%)`;
      context.fillRect(Math.random() * w, Math.random() * h, w / 20, h / 20);
    }

    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));

    return [...new Uint8Array(await blob.arrayBuffer())];
  }, [width, height]);

  const before = await ourPicture(page);

  await openProfile(page);
  await page.locator('input[type=file][accept="image/*"]').setInputFiles({
    name: 'me.png',
    mimeType: 'image/png',
    buffer: Buffer.from(bytes),
  });
  await waitFor('picture made', 20, async () => await ourPicture(page) !== before);
  await closeProfile(page);
};

const theirProfile = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const contact = store.getState().contacts.list.find(c => c.id === 'manual');

  return {
    picture: contact?.picture ?? null,
    firstName: contact?.firstName ?? '',
    lastName: contact?.lastName ?? '',
    mood: contact?.mood ?? '',
    phone: contact?.phone ?? '',
    about: contact?.about ?? '',
    birthday: contact?.birthday ?? '',
  };
});

// No picture, name, mood, phone, description or birthday.
const isEmpty = ({ picture, firstName, lastName, mood, phone, about, birthday }) => (
  picture === null && firstName === '' && lastName === '' && mood === '' && phone === '' && about === ''
  && birthday === ''
);

const theirPicture = async page => (await theirProfile(page)).picture;

// Settings, then its Privacy window.
const openPrivacy = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Privacy' }).click();
  await page.getByRole('dialog', { name: 'Privacy' }).waitFor();
};

// The Privacy window's row of a part of our profile.
const privacyRow = (page, part) => page.getByRole('dialog', { name: 'Privacy' })
  .getByRole('button', { name: new RegExp(`^${part}`) });

// Who sees a part, as its row says: My contacts or Nobody, and how many are an exception to it.
const whoSees = async (page, part) => (await privacyRow(page, part).innerText()).replace(part, '').trim();

// Opens the small window of who sees a part.
const openPart = async (page, part) => {
  await privacyRow(page, part).click();

  return page.getByRole('dialog', { name: part });
};

const closePart = async (page, part) => {
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: part }).waitFor({ state: 'detached' });
};

// Chooses who sees a part.
const choose = async (page, part, who) => {
  const window = await openPart(page, part);

  await window.getByRole('radio', { name: who }).click();
  await closePart(page, part);
};

const PARTS = ['Picture', 'First and last name', 'Mood', 'Phone number', 'Description', 'Birthday'];

// The size of a data URL's picture, as the browser decodes it.
const pictureSize = (page, picture) => page.evaluate(async (src) => {
  const image = new Image();

  image.src = src;
  await image.decode();

  return `${image.naturalWidth}x${image.naturalHeight}`;
}, picture);

const testMaking = async (type, name) => {
  const { browser, page } = await user(type, name);

  await choosePicture(page, 3000, 2000);

  const picture = await ourPicture(page);

  check(Boolean(picture?.startsWith('data:image/jpeg;base64,')), `${name}: a JPEG picture is made from a big photo`);

  if (picture) {
    check(await pictureSize(page, picture) === '256x256', `${name}: it is a 256 px square`);
    check(picture.length <= 64_000, `${name}: it fits in one message (${picture.length} chars)`);
  }

  // Back returns to Settings; the X closes both.
  await openProfile(page);
  await page.getByRole('button', { name: 'Back' }).click();
  check(await page.getByRole('button', { name: /Profile info/ }).isVisible(), `${name}: Back returns to Settings`);
  await page.getByRole('button', { name: /Profile info/ }).click();
  await field(page, 'Phone number').waitFor();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  check(await page.getByRole('dialog').count() === 0, `${name}: the X closes Profile info and Settings`);

  await openProfile(page);
  check(await page.locator(`img[src="${picture}"]`).count() > 0, `${name}: the Profile info window shows it`);
  await page.locator('input[type=file][accept="image/*"]').setInputFiles({
    name: 'not.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not a picture'),
  });
  check(
    await waitFor('error', 5, () => page.getByText('isn\'t a picture').isVisible()),
    `${name}: a file that isn't a picture is refused`,
  );
  check(await ourPicture(page) === picture, `${name}: the old picture stays after that`);

  // The phone number: the country guessed from the time zone (Baku), a landline refused, a mobile saved in the
  // international form and shown spaced; the description with its new lines, cut at 150 characters.
  check(await page.getByRole('button', { name: 'Country: Azerbaijan' }).isVisible(), `${name}: the country is guessed`);
  check(
    (await saveInfo(page, '124987654', 'x'))?.includes('Azerbaijan') ?? false,
    `${name}: a landline is refused`,
  );
  check((await ourProfile(page)).phone === '', `${name}: nothing is saved then`);
  check(
    (await saveInfo(page, '50123', 'x'))?.includes('whole mobile number') ?? false,
    `${name}: a number not typed to its end isn't taken`,
  );

  // A number stops at the most digits a mobile number of its country has (with or without the leading 0).
  await field(page, 'Phone number').fill('');
  await field(page, 'Phone number').pressSequentially('5555555555555');
  check(
    await field(page, 'Phone number').inputValue() === '55 555 55 55',
    `${name}: an Azerbaijani number stops at 9 digits`,
  );
  await field(page, 'Phone number').fill('');
  await field(page, 'Phone number').pressSequentially('050123456789');
  check(
    (await field(page, 'Phone number').inputValue()).replace(/\D/g, '') === '0501234567',
    `${name}: and at 10 with its leading 0`,
  );
  check(await saveInfo(page, '501234567', 'Line one\nLine two') === null, `${name}: a mobile number is accepted`);
  check((await ourProfile(page)).phone === '+994501234567', `${name}: it is saved as +994501234567`);
  check(await field(page, 'Phone number').inputValue() === '50 123 45 67', `${name}: it is shown spaced`);
  check((await ourProfile(page)).about === 'Line one\nLine two', `${name}: the description keeps its new lines`);
  await field(page, 'Description').fill('y'.repeat(200));
  check((await field(page, 'Description').inputValue()).length === 150, `${name}: the description stops at 150`);
  await field(page, 'Description').fill('Line one\nLine two');

  // Pasted with its code, a number picks its own country.
  await field(page, 'Phone number').fill('+44 7400 123456');
  check(
    await page.getByRole('button', { name: 'Country: United Kingdom' }).isVisible()
    && await field(page, 'Phone number').inputValue() === '7400 123456',
    `${name}: a pasted +44 number picks the United Kingdom`,
  );

  // The country list: searched by code.
  await page.getByRole('button', { name: /Country:/ }).click();
  await page.getByLabel('Search', { exact: true }).fill('+994');
  check(
    await page.getByRole('button', { name: /Azerbaijan/ }).isVisible()
    && await page.getByRole('button', { name: /Armenia/ }).count() === 0,
    `${name}: the country list finds +994`,
  );
  await page.getByLabel('Search', { exact: true }).fill('kingdom');
  check(
    await page.getByRole('button', { name: /^United Kingdom/ }).isVisible()
    && await page.getByRole('button', { name: /^Jersey/ }).count() === 0,
    `${name}: the country list finds a name`,
  );
  await page.getByLabel('Search', { exact: true }).fill('+994');
  await page.getByRole('button', { name: /Azerbaijan/ }).click();
  await field(page, 'Phone number').fill('501234567');

  // Save waits while a picture is being made.
  await field(page, 'Description').fill('Waiting for the picture');
  await page.locator('input[type=file][accept="image/*"]').setInputFiles({
    name: 'big.png',
    mimeType: 'image/png',
    buffer: await page.evaluate(async () => {
      const canvas = document.createElement('canvas');

      canvas.width = 4000;
      canvas.height = 3000;
      canvas.getContext('2d').fillRect(0, 0, 4000, 3000);

      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));

      return [...new Uint8Array(await blob.arrayBuffer())];
    }).then(bytes => Buffer.from(bytes)),
  });
  check(
    await page.getByRole('button', { name: 'Save' }).isDisabled(),
    `${name}: Save is off while the picture is being made`,
  );
  check(
    await waitFor('picture made', 20, () => page.getByRole('button', { name: 'Save' }).isEnabled()),
    `${name}: and on again once it is made`,
  );
  await field(page, 'Description').fill('Line one\nLine two');

  // The birthday: a day and month are needed, the year is optional; 29 February only in a leap year.
  check(
    (await saveBirthday(page, '12', '', ''))?.includes('choose the month') ?? false,
    `${name}: a birthday without its month is refused`,
  );
  check(
    (await saveBirthday(page, '29', '2', '2023')) === 'There is no such date.',
    `${name}: 29 February 2023 is refused`,
  );
  check(
    (await saveBirthday(page, '1', '1', '1850'))?.includes('from 1900') ?? false,
    `${name}: a year before 1900 is refused`,
  );
  check(
    (await saveBirthday(page, '0', '1', ''))?.includes('no such date') ?? false,
    `${name}: day 0 is refused`,
  );
  check(
    (await saveBirthday(page, '32', '1', ''))?.includes('no such date') ?? false,
    `${name}: day 32 is refused`,
  );
  await page.getByLabel('Day', { exact: true }).fill('1a2b3');
  check(await page.getByLabel('Day', { exact: true }).inputValue() === '12', `${name}: the day takes 2 digits only`);
  check(
    (await saveBirthday(page, '1', '1', '199'))?.includes('4 digits') ?? false,
    `${name}: a year of 3 digits isn't taken`,
  );
  check(
    (await saveBirthday(page, '1', '1', String(new Date().getFullYear() + 1)))?.includes('from 1900') ?? false,
    `${name}: next year is refused`,
  );

  // Two days on: the page's time zone (Baku) can already be a day ahead of this script's.
  const tomorrow = new Date(Date.now() + 2 * 86_400_000);

  if (tomorrow.getFullYear() === new Date().getFullYear()) {
    check(
      (await saveBirthday(
        page,
        String(tomorrow.getDate()),
        String(tomorrow.getMonth() + 1),
        String(tomorrow.getFullYear()),
      )) === 'This day hasn\'t come yet.',
      `${name}: a day still to come this year is refused`,
    );
  }

  await page.getByLabel('Year', { exact: true }).fill('19a8');
  check(
    await page.getByLabel('Year', { exact: true }).inputValue() === '198',
    `${name}: the year takes digits only`,
  );
  check((await ourProfile(page)).birthday === '', `${name}: no birthday is saved then`);
  check(await saveBirthday(page, '09', '3', '') === null, `${name}: a day typed with its 0 is accepted`);
  check((await ourProfile(page)).birthday === '--03-09', `${name}: it is saved as --03-09`);
  check(await page.getByLabel('Day', { exact: true }).inputValue() === '9', `${name}: and then shown as 9`);
  check(await saveBirthday(page, '29', '2', '') === null, `${name}: 29 February without a year is accepted`);
  check((await ourProfile(page)).birthday === '--02-29', `${name}: it is saved as --02-29`);
  check(await saveBirthday(page, '29', '2', '2000') === null, `${name}: 29 February 2000 is accepted`);
  check((await ourProfile(page)).birthday === '2000-02-29', `${name}: it is saved as 2000-02-29`);
  check((await ourProfile(page)).phone === '+994501234567', `${name}: the phone stays saved with it`);
  await closeProfile(page);
  await openProfile(page);
  check(
    await page.getByLabel('Day', { exact: true }).inputValue() === '29'
    && await page.getByLabel('Month', { exact: true }).inputValue() === '2'
    && await page.getByLabel('Year', { exact: true }).inputValue() === '2000',
    `${name}: the saved birthday is shown when the window opens again`,
  );
  await closeProfile(page);

  // The name: one line each, cut at 64, spaces tidied when saved.
  const names = await page.evaluate(async () => {
    const { isName } = await import('/web-rtc-chat/src/core/profile/isName.ts');

    return {
      good: ['', 'Aysel', 'Mary Ann', 'Nguyễn', 'محمد', '李', 'x'.repeat(64)].every(isName),
      bad: [' Aysel', 'Aysel ', 'a\tb', 'a\nb', 'x'.repeat(65), 5, null].filter(isName),
    };
  });

  check(names.good, `${name}: names are accepted`);
  check(
    names.bad.length === 0,
    `${name}: names with spaces at the ends, tabs, new lines or too long are refused (${names.bad})`,
  );
  await openProfile(page);
  check(
    await field(page, 'First name').getAttribute('maxlength') === '64',
    `${name}: the first name box takes up to 64 characters`,
  );
  await field(page, 'First name').fill('  Mary   Ann ');
  await field(page, 'Last name').fill('Smith');
  await page.getByRole('button', { name: 'Save' }).click();
  await waitFor('saved', 5, () => page.getByText('Saved.').isVisible());

  const named = await ourProfile(page);

  check(
    named.firstName === 'Mary Ann' && named.lastName === 'Smith',
    `${name}: the name is saved tidied (${named.firstName})`,
  );
  check(await field(page, 'First name').inputValue() === 'Mary Ann', `${name}: and shown as saved`);
  await closeProfile(page);
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  await openProfile(page);
  check(
    await field(page, 'First name').inputValue() === 'Mary Ann'
    && await field(page, 'Last name').inputValue() === 'Smith',
    `${name}: the name is kept after a reload`,
  );
  await closeProfile(page);

  // The mood: exactly one emoji, as the browser's Unicode list has it.
  const moods = await page.evaluate(async () => {
    const { isEmoji } = await import('/web-rtc-chat/src/core/emoji/isEmoji.ts');
    const { fitEmoji } = await import('/web-rtc-chat/src/core/emoji/fitEmoji.ts');

    return {
      good: ['😀', '👍🏽', '🇦🇿', '👨‍👩‍👧', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', '👩🏻‍❤️‍💋‍👨🏼', '❤️', '1️⃣'].every(isEmoji),
      bad: ['', '❤', '😀😀', '😀 hi', ' 😀', 'a', '1', '#', '©', 'x'.repeat(40), 5, null].filter(isEmoji),
      fitted: [fitEmoji(' 😀 '), fitEmoji('❤'), fitEmoji(''), fitEmoji('a'), fitEmoji('😀😀')],
    };
  });

  check(moods.good, `${name}: one emoji of any kind is a mood (skin tones, flags, joined ones)`);
  check(moods.bad.length === 0, `${name}: text, two emojis, a plain symbol or nothing isn't (${moods.bad})`);
  check(
    JSON.stringify(moods.fitted) === JSON.stringify(['😀', '❤️', '', null, null]),
    `${name}: as typed: trimmed, the emoji form added, none, or refused (${moods.fitted})`,
  );

  // The square opens the emoji grid: a tap on an emoji chooses it, Remove mood clears it.
  await openProfile(page);
  check(await moodBox(page).innerText() === '', `${name}: no mood: the square shows a smiling face`);
  await moodBox(page).click();
  await waitFor('the grid', 5, async () => await moodWindow(page).locator('section').count() === 9);
  check(await moodWindow(page).locator('section').count() === 9, `${name}: the square opens the emoji grid`);
  check(
    await moodWindow(page).getByRole('button', { name: 'Remove mood' }).count() === 0,
    `${name}: no Remove mood while there is none`,
  );
  await page.keyboard.press('Escape');
  await moodWindow(page).waitFor({ state: 'detached' });
  check(await field(page, 'Phone number').isVisible(), `${name}: Escape closes only the mood's window`);
  await moodBox(page).click();
  await moodWindow(page).getByRole('button', { name: 'grinning face', exact: true }).click();
  check(
    await waitFor('chosen', 3, async () => await moodWindow(page).count() === 0)
    && await moodBox(page).innerText() === '😀',
    `${name}: a tap on an emoji chooses it and closes the window`,
  );
  await page.getByRole('button', { name: 'Save' }).click();
  await waitFor('saved', 5, () => page.getByText('Saved.').isVisible());
  check((await ourProfile(page)).mood === '😀', `${name}: and Save saves it`);
  await moodBox(page).click();
  await moodWindow(page).getByRole('textbox', { name: 'Search' }).fill('cat');
  check(
    await waitFor('found', 3, async () => (await moodWindow(page).innerText()).includes('😹')),
    `${name}: the search finds by words`,
  );
  await moodWindow(page).getByRole('button', { name: 'Remove mood' }).click();
  check(await moodBox(page).innerText() === '', `${name}: Remove mood clears it`);
  await page.getByRole('button', { name: 'Save' }).click();
  await waitFor('saved', 5, () => page.getByText('Saved.').isVisible());
  check((await ourProfile(page)).mood === '', `${name}: and it is saved without one`);

  check(await saveMood(page, '😀 hi') === 'not chosen', `${name}: an emoji with text isn't chosen`);
  check(await moodBox(page).innerText() === '', `${name}: and the square keeps what it had`);
  check(await saveMood(page, '😀😀') === 'not chosen', `${name}: two emojis aren't chosen`);
  check(await saveMood(page, '👍🏽') === null, `${name}: an emoji typed with a skin tone is chosen`);
  check((await ourProfile(page)).mood === '👍🏽', `${name}: and saved so`);
  check(await saveMood(page, '❤') === null, `${name}: ❤ is accepted`);
  check((await ourProfile(page)).mood === '❤️', `${name}: and saved in its emoji form`);
  check(await moodBox(page).innerText() === '❤️', `${name}: and shown so`);
  check(await saveMood(page, '👨‍👩‍👧') === null, `${name}: a joined emoji is accepted`);
  check((await ourProfile(page)).phone === '+994501234567', `${name}: the phone stays saved with the mood`);
  await closeProfile(page);
  await openProfile(page);
  check(await moodBox(page).innerText() === '👨‍👩‍👧', `${name}: the saved mood is shown when the window opens again`);
  await closeProfile(page);

  // Into a backup and out again: the backup's picture comes back only when the device has none.
  const restored = await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { collectBackup } = await import('/web-rtc-chat/src/core/backup/collectBackup.ts');
    const { writeBackup } = await import('/web-rtc-chat/src/core/backup/writeBackup.ts');
    const { readBackupPreview } = await import('/web-rtc-chat/src/core/backup/readBackupPreview.ts');
    const { importBackup } = await import('/web-rtc-chat/src/store/thunks/backup/importBackup.ts');
    const parts = [];
    const sink = {
      write: async bytes => void parts.push(bytes.slice()),
      close: async () => undefined,
      abort: () => undefined,
    };
    const { infoChosen, pictureChosen, hiddenChosen } = await import(
      '/web-rtc-chat/src/store/profile/profileSlice.ts',
    );

    store.dispatch(hiddenChosen([3]));

    const { profile } = store.getState();
    const source = { contacts: [], loaded: {}, choices: [], profile, tellSeen: true };
    const backup = await collectBackup(() => source);

    await writeBackup(sink, 'test password', backup, null, () => {}, new AbortController().signal);

    const file = new Blob(parts);

    const restore = async () => {
      const preview = await readBackupPreview(file, 'test password');
      const plan = { include: new Set(), media: true, remove: new Set() };

      return store.dispatch(importBackup(file, preview, plan, null));
    };

    const none = { firstName: '', lastName: '', mood: '', phone: '', about: '', birthday: '' };

    store.dispatch(pictureChosen('data:image/png;base64,AAAA'));
    store.dispatch(infoChosen({ ...none, phone: '+12025550123' }));
    store.dispatch(hiddenChosen([]));

    const keptError = await restore();
    const now = store.getState().profile;
    const kept = now.picture === 'data:image/png;base64,AAAA' && now.mood === '' && now.phone === '+12025550123'
      && now.about === '' && now.birthday === '' && now.firstName === '' && now.lastName === ''
      && now.hidden.length === 0;

    store.dispatch(pictureChosen(null));
    store.dispatch(infoChosen(none));

    const backError = await restore();
    const after = store.getState().profile;
    const back = after.picture === profile.picture && after.mood === profile.mood && after.phone === profile.phone
      && after.about === profile.about && after.birthday === profile.birthday && profile.birthday === '2000-02-29'
      && profile.mood === '👨‍👩‍👧' && after.firstName === 'Mary Ann' && after.lastName === 'Smith'
      && after.hidden.join() === '3';

    store.dispatch(hiddenChosen([]));

    return { kept, back, errors: [keptError, backError] };
  });

  check(
    restored.kept,
    `${name}: a restore keeps the device's own picture, name, mood, phone and description, and what it hides`,
  );
  check(restored.back, `${name}: a restore brings them back when the device has none, hidden as they were`);
  check(restored.errors.every(error => error === null), `${name}: the restores worked (${restored.errors})`);
  await browser.close();
};

// The phone's country guessed from other time zones and, with none, from the language.
const testGuess = async () => {
  for (const [place, country] of [
    [{ timezoneId: 'Europe/London', locale: 'en-US' }, 'United Kingdom'],
    [{ timezoneId: 'Asia/Nicosia', locale: 'en-US' }, 'Cyprus'],
    // Guessed from the language (one the app doesn't have, so the app and the country's name are in English).
    [{ timezoneId: 'UTC', locale: 'nl-NL' }, 'Netherlands'],
  ]) {
    const { browser, page } = await user(chromium, place.timezoneId, place);

    await openProfile(page);
    check(
      await page.getByRole('button', { name: `Country: ${country}` }).isVisible(),
      `${place.timezoneId}, ${place.locale}: guessed ${country}`,
    );
    await browser.close();
  }
};

const offer = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { offerProfile } = await import('/web-rtc-chat/src/store/thunks/profile/offerProfile.ts');

  await store.dispatch(offerProfile('manual'));
});

// One contact is an exception to who sees the phone number. Starts and ends in A's Privacy, with all seen by B, whom A
// calls Peer.
const exceptions = async (a, b) => {
  const phone = async () => (await theirProfile(b)).phone;

  const except = a.getByRole('dialog', { name: 'Except', exact: true });
  const zoe = except.getByRole('checkbox', { name: 'Zoe' });
  const peer = except.getByRole('checkbox', { name: 'Peer' });

  await addContact(a, { id: 'zoe', name: 'Zoe' });

  const part = await openPart(a, 'Phone number');
  const row = part.getByRole('button', { name: /^Except/ });

  await row.click();
  check(await except.getByText('The contacts you tick don\'t see it.').isVisible(), 'Except: what a tick does');
  check(!await zoe.isChecked() && !await peer.isChecked(), 'Except: nobody at first');
  await peer.check();
  await except.getByLabel('Search').fill('zo');
  check(await zoe.isVisible() && !await peer.count(), 'Except: the search');
  await zoe.check();
  await a.waitForTimeout(500);
  check(await phone() !== '', 'Except: nothing is taken before Save');
  await a.keyboard.press('Escape');
  await except.waitFor({ state: 'detached' });
  await row.click();
  check(!await peer.isChecked(), 'Except: closed without Save, nothing is taken');
  await peer.check();
  await except.getByRole('button', { name: 'Save' }).click();
  await except.waitFor({ state: 'detached' });
  check(await waitFor('B loses it', 10, async () => await phone() === ''), 'My contacts, except B: B loses the number');
  check(
    await row.evaluate(button => button === document.activeElement && button.textContent.includes('1')),
    'Except: the focus is back on its row, which counts them',
  );
  check((await theirProfile(b)).firstName === 'Ayselka', 'B keeps the rest');

  // Each choice has its own exceptions.
  await part.getByRole('radio', { name: 'Nobody' }).click();
  check(await part.isVisible(), 'a choice leaves the window open');
  await row.click();
  check(await except.getByText('Only the contacts you tick see it.').isVisible(), 'Nobody: a tick shows it instead');
  check(!await peer.isChecked(), 'Nobody: nobody is ticked yet');
  await peer.check();
  await except.getByRole('button', { name: 'Save' }).click();
  check(await waitFor('B gets it', 10, async () => await phone() !== ''), 'Nobody, except B: B gets the number');
  await closePart(a, 'Phone number');
  check(await whoSees(a, 'Phone number') === 'Nobody, except 1', `its row (${await whoSees(a, 'Phone number')})`);
  await choose(a, 'Phone number', 'My contacts');
  check(await whoSees(a, 'Phone number') === 'My contacts, except 1', 'My contacts again: its own exception is back');
  check(await waitFor('B loses it', 10, async () => await phone() === ''), 'and B loses the number again');
  await openPart(a, 'Phone number');
  await row.click();
  check(await peer.isChecked(), 'Except: B is ticked');
  await peer.uncheck();
  await except.getByRole('button', { name: 'Save' }).click();
  check(await waitFor('B gets it back', 10, async () => await phone() !== ''), 'unticked: B gets the number back');
  await closePart(a, 'Phone number');
};

const testSwap = async () => {
  const a = await user(chromium, 'A');
  const b = await user(chromium, 'B');

  // Saved on the device, so a reload keeps it.
  await choosePicture(a.page, 800, 1200);
  await openProfile(a.page);
  await saveInfo(a.page, '501234567', 'Hello from A');
  await saveBirthday(a.page, '7', '11', '');
  await saveMood(a.page, '🏖️');
  await field(a.page, 'First name').fill('Aysel');
  await field(a.page, 'Last name').fill('Mammadova');
  await a.page.getByRole('button', { name: 'Save' }).click();
  await closeProfile(a.page);
  await connect(a.page, b.page);
  // Each side has the other as a contact with the manual connection's id ('' to show the name they gave themselves), so
  // the picture swap (contacts only) runs over it. offer() then tells the other side its profile as a newly opened
  // connection would.
  await addContact(a.page, { id: 'manual', name: 'Peer' });
  await addContact(b.page, { id: 'manual', name: '' });

  const row = page => page.getByRole('navigation').getByRole('button', { name: /^Options for / });

  check(
    await row(b.page).getAttribute('aria-label') === 'Options for New contact',
    'B, who left A unnamed, shows "New contact" until A\'s name comes',
  );
  await offer(a.page);
  await offer(b.page);

  const mine = await ourPicture(a.page);

  check(
    await waitFor('B gets the picture', 10, async () => await theirPicture(b.page) === mine),
    'B gets A\'s picture',
  );
  check(
    await waitFor('B gets the phone', 10, async () => {
      const theirs = await theirProfile(b.page);

      return theirs.mood === '🏖️' && theirs.phone === '+994501234567' && theirs.about === 'Hello from A'
        && theirs.birthday === '--11-07' && theirs.firstName === 'Aysel' && theirs.lastName === 'Mammadova';
    }),
    'B gets A\'s name, mood, phone, description and birthday',
  );
  check(
    await waitFor('name in the row', 5, async () => (
      await row(b.page).getAttribute('aria-label') === 'Options for Aysel Mammadova'
    )),
    'B shows A\'s own name for the unnamed contact',
  );
  check(
    await row(a.page).getAttribute('aria-label') === 'Options for Peer',
    'A keeps the name it gave B',
  );

  // Our name for them wins; cleared, theirs is back.
  const rename = async (page, name) => {
    await row(page).click();
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Save' }).click();
  };

  await rename(b.page, 'Ais');
  check(
    await waitFor('renamed', 5, async () => await row(b.page).getAttribute('aria-label') === 'Options for Ais'),
    'B\'s own name for A is shown instead',
  );
  await row(b.page).click();
  await b.page.getByRole('menuitem', { name: 'Rename' }).click();
  check(
    await b.page.getByLabel('Name', { exact: true }).getAttribute('placeholder') === 'Aysel Mammadova',
    'Rename shows A\'s own name as what an empty box gives',
  );
  await b.page.keyboard.press('Escape');
  await rename(b.page, '');
  check(
    await waitFor('cleared', 5, async () => (
      await row(b.page).getAttribute('aria-label') === 'Options for Aysel Mammadova'
    )),
    'Cleared, A\'s own name is back',
  );
  check(
    await waitFor('mood in the row', 5, async () => await b.page.getByRole('navigation').getByText('🏖️').count() > 0),
    'B shows the mood after A\'s name in the contact list',
  );
  check(isEmpty(await theirProfile(a.page)), 'A gets nothing from B, who has nothing');
  check(
    await waitFor('row', 5, async () => await b.page.locator(`img[src="${mine}"]`).count() > 0),
    'B shows it in the contact list',
  );

  // Asked by hash: a second offer of the same picture sends nothing more.
  await a.page.evaluate(async () => {
    const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
    const channel = sessions.get('manual').channel;
    const original = channel.send.bind(channel);
    let bytes = 0;

    channel.send = (data) => {
      bytes += String(data).length;
      original(data);
    };
    window.countSent = () => bytes;
  });

  await offer(a.page);
  await new Promise(resolve => setTimeout(resolve, 1500));
  check(await a.page.evaluate(() => window.countSent()) < 200, 'the same profile again sends only its hashes');

  // A new description alone: only it goes, not the picture again.
  await a.page.evaluate(async () => {
    const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
    const channel = sessions.get('manual').channel;
    const original = channel.send.bind(channel);
    let bytes = 0;

    channel.send = (data) => {
      bytes += String(data).length;
      original(data);
    };
    window.countSent = () => bytes;
  });
  await openProfile(a.page);
  await field(a.page, 'Description').fill('Changed');
  await a.page.getByRole('button', { name: 'Save' }).click();
  await closeProfile(a.page);
  check(
    await waitFor('B gets the new description', 10, async () => (await theirProfile(b.page)).about === 'Changed'),
    'B gets the new description right away',
  );
  await openProfile(a.page);
  await saveMood(a.page, '😴');
  await field(a.page, 'First name').fill('Ayselka');
  await a.page.getByRole('button', { name: 'Save' }).click();
  await closeProfile(a.page);
  check(
    await waitFor('B follows the new name', 10, async () => (
      await row(b.page).getAttribute('aria-label') === 'Options for Ayselka Mammadova'
    )),
    'B follows A\'s new name',
  );
  check(
    await waitFor('B gets the new mood', 10, async () => (await theirProfile(b.page)).mood === '😴'),
    'B gets the new mood right away',
  );
  await openProfile(a.page);
  await saveBirthday(a.page, '7', '11', '1990');
  await closeProfile(a.page);
  check(
    await waitFor('B gets the year', 10, async () => (await theirProfile(b.page)).birthday === '1990-11-07'),
    'B gets the birthday\'s year once A adds it',
  );

  const sent = await a.page.evaluate(() => window.countSent());

  check(sent < 2000, `without the picture being sent again (${sent} chars)`);

  await choosePicture(a.page, 600, 600);

  const changed = await ourPicture(a.page);

  check(changed !== mine, 'A chooses another picture');
  check(
    await waitFor('B gets the new picture', 10, async () => await theirPicture(b.page) === changed),
    'B gets the new one right away',
  );

  await b.page.reload();
  await b.page.getByRole('button', { name: 'Settings' }).waitFor();
  check(
    await waitFor('B keeps it', 10, async () => {
      const theirs = await theirProfile(b.page);

      return theirs.picture === changed && theirs.mood === '😴' && theirs.phone === '+994501234567'
        && theirs.firstName === 'Ayselka'
        && theirs.about === 'Changed' && theirs.birthday === '1990-11-07';
    }),
    'B still has the picture, mood, phone, description and birthday after a reload',
  );
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();
  check(
    await waitFor('A keeps it', 10, async () => {
      const ours = await ourProfile(a.page);

      return ours.picture === changed && ours.mood === '😴' && ours.phone === '+994501234567'
        && ours.about === 'Changed' && ours.birthday === '1990-11-07';
    }),
    'A still has its own',
  );

  // Connected again: A sets parts to Nobody in Privacy. B loses them, A keeps them.
  await connect(a.page, b.page);
  await openPrivacy(a.page);
  check(
    (await Promise.all(PARTS.map(part => whoSees(a.page, part)))).every(who => who === 'My contacts'),
    'Privacy: every part seen by My contacts at first',
  );
  await choose(a.page, 'Phone number', 'Nobody');
  check(await whoSees(a.page, 'Phone number') === 'Nobody', 'Privacy: the phone number\'s row says Nobody');
  check(
    await waitFor('B loses the phone', 10, async () => {
      const theirs = await theirProfile(b.page);

      return theirs.phone === '' && theirs.about === 'Changed' && theirs.firstName === 'Ayselka'
        && theirs.mood === '😴' && theirs.birthday === '1990-11-07' && theirs.picture === changed;
    }),
    'A hides its phone number: B loses it alone',
  );
  check((await ourProfile(a.page)).phone === '+994501234567', 'A keeps its own phone number');
  await choose(a.page, 'First and last name', 'Nobody');
  check(
    await waitFor('B loses the name', 10, async () => (
      await row(b.page).getAttribute('aria-label') === 'Options for New contact'
    )),
    'A hides its name: B shows "New contact"',
  );

  // Escape closes only the small window, and changes nothing.
  await privacyRow(a.page, 'Mood').click();
  await a.page.getByRole('dialog', { name: 'Mood' }).waitFor();
  await a.page.keyboard.press('Escape');
  await a.page.waitForTimeout(200);
  check(
    !(await a.page.getByRole('dialog', { name: 'Mood' }).count())
    && await a.page.getByRole('dialog', { name: 'Privacy' }).count() === 1
    && await whoSees(a.page, 'Mood') === 'My contacts',
    'Escape closes only the choice, Privacy stays',
  );

  for (const part of PARTS) {
    await choose(a.page, part, 'Nobody');
  }

  check(
    await waitFor('B loses everything', 10, async () => isEmpty(await theirProfile(b.page))),
    'Every part set to Nobody: B loses everything',
  );
  await a.page.getByRole('button', { name: 'Close', exact: true }).click();
  await openProfile(a.page);
  check(
    await field(a.page, 'Phone number').inputValue() !== '',
    'A still sees its own profile in the window',
  );
  await closeProfile(a.page);
  await openPrivacy(a.page);

  for (const part of ['Picture', 'Mood', 'Description', 'Birthday']) {
    await choose(a.page, part, 'My contacts');
  }

  check(
    await waitFor('B gets back what is shown', 10, async () => {
      const theirs = await theirProfile(b.page);

      return theirs.picture === changed && theirs.mood === '😴' && theirs.about === 'Changed'
        && theirs.birthday === '1990-11-07' && theirs.phone === '' && theirs.firstName === '' && theirs.lastName === '';
    }),
    'B gets back all but the name and phone number',
  );
  await a.page.getByRole('button', { name: 'Close', exact: true }).click();

  // Kept after a reload; a part hidden while B is away is removed once they connect.
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();
  check(
    JSON.stringify(await a.page.evaluate(async () => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');

      return store.getState().profile.hidden;
    })) === JSON.stringify([1, 3]),
    'A keeps what is hidden after a reload',
  );
  await openPrivacy(a.page);
  check(await whoSees(a.page, 'Phone number') === 'Nobody', 'Privacy shows it after a reload');
  await choose(a.page, 'Mood', 'Nobody');
  await a.page.getByRole('button', { name: 'Close', exact: true }).click();
  await b.page.reload();
  await b.page.getByRole('button', { name: 'Settings' }).waitFor();
  check((await theirProfile(b.page)).mood === '😴', 'B, not connected, still has the mood');
  await connect(a.page, b.page);
  await offer(a.page);
  check(
    await waitFor('B loses the mood', 10, async () => (await theirProfile(b.page)).mood === ''),
    'B loses the mood hidden while away once connected',
  );
  check(
    await waitFor('the mood leaves the row', 5, async () => (
      await b.page.getByRole('navigation').getByText('😴').count() === 0
    )),
    'B\'s contact list no longer shows it',
  );

  // Shown again: B gets them back.
  await openPrivacy(a.page);
  await choose(a.page, 'Phone number', 'My contacts');
  await choose(a.page, 'First and last name', 'My contacts');
  await choose(a.page, 'Mood', 'My contacts');
  check(
    await waitFor('B gets them back', 10, async () => {
      const theirs = await theirProfile(b.page);

      return theirs.phone === '+994501234567' && theirs.firstName === 'Ayselka' && theirs.mood === '😴';
    }),
    'Shown again, B gets the name, mood and phone number back',
  );
  await exceptions(a.page, b.page);
  await a.page.getByRole('button', { name: 'Close', exact: true }).click();

  // Then A removes everything.
  await openProfile(a.page);
  await a.page.getByRole('button', { name: 'Remove' }).click();
  await moodBox(a.page).click();
  await moodWindow(a.page).getByRole('button', { name: 'Remove mood' }).click();
  await field(a.page, 'First name').fill('');
  await field(a.page, 'Last name').fill('');
  await field(a.page, 'Phone number').fill('');
  await field(a.page, 'Description').fill('');
  await saveBirthday(a.page, '', '', '');
  check(isEmpty(await ourProfile(a.page)), 'A removes the picture, name, mood, phone, description and birthday');
  check(
    await waitFor('B loses it', 10, async () => (
      isEmpty(await theirProfile(b.page))
    )),
    'B no longer has them',
  );
  check(
    await row(b.page).getAttribute('aria-label') === 'Options for New contact',
    'B shows "New contact" again',
  );

  await a.browser.close();
  await b.browser.close();
};

await runParts({
  'ours chromium': () => testMaking(chromium, 'Chromium'),
  'ours firefox': () => testMaking(firefox, 'Firefox'),
  'ours webkit': () => testMaking(webkit, 'WebKit'),
  'country': testGuess,
  'pair': testSwap,
});
