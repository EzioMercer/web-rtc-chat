import { useId, useState } from 'react';
import type { CountryCode } from 'libphonenumber-js/mobile';
import { MAX_ABOUT_CHARS, MAX_NAME_CHARS } from '../../../core/profile/config.ts';
import { fitPhone } from '../../../core/profile/phone/fitPhone.ts';
import { countryOptions } from '../../../core/profile/phone/countryOptions.ts';
import { guessCountry } from '../../../core/profile/phone/guessCountry.ts';
import { splitPhone } from '../../../core/profile/phone/splitPhone.ts';
import { setInfo } from '../../../store/thunks/profile/setInfo.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { cx } from '../../../utils/cx.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import { BirthdayField } from '../BirthdayField/BirthdayField.tsx';
import { CountryDialog } from '../CountryDialog/CountryDialog.tsx';
import { MoodField } from '../MoodField/MoodField.tsx';
import { PhoneField } from '../PhoneField/PhoneField.tsx';
import settingsStyles from '../SettingsDialog/SettingsDialog.module.css';
import { checkBirthday } from './checkBirthday.ts';
import { checkPhoneField } from './checkPhoneField.ts';
import styles from './InfoSection.module.css';
import { useT } from '../../../hooks/useT.ts';
import { useToday } from '../../../hooks/useToday.ts';
import { Status } from '../../../ui/Status/Status.tsx';
import { AutoComplete } from '../../../ui/TextField/AutoComplete.ts';

// A saved birthday as the form shows it: day, month and year as text, '' where there is none.
const splitBirthday = (birthday: string) => {
  const [, year = '', month = '', day = ''] = /^(\d{4}|-)-(\d{2})-(\d{2})$/.exec(birthday) ?? [];

  return { day: day && String(Number(day)), month: month && String(Number(month)), year: year === '-' ? '' : year };
};

// A name as saved: one line (a pasted tab or line break becomes a space), single spaces, none at either end.
const cleanName = (name: string) => name.replace(/[\p{Cc}\s]+/gu, ' ').trim();

type Props = {
  // Our picture is being made or sent: Save waits for it.
  busy: boolean;
};

// Our name, mood, phone number, description and birthday, which our contacts see unless hidden (see HideSection):
// typed here and sent with Save.
// Each is checked as it is typed, and Save is off until all of them can be saved.
export const InfoSection = ({ busy }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const saved = useAppSelector(state => state.profile);
  // Today, for the birthday's check (none after it): it changes at midnight.
  const today = useToday();
  const language = useAppSelector(state => state.app.language);
  // The country is guessed from the device's languages; names are in the app's.
  const languages = navigator.languages;
  const options = countryOptions(language);
  const guess = guessCountry(languages);
  const split = saved.phone ? splitPhone(saved.phone, guess) : null;
  // What is saved now, as the form shows it: the country (ours, or the guess) and the digits after its code.
  const initial = {
    country: split?.country ?? guess,
    digits: split?.digits ?? '',
    firstName: saved.firstName,
    lastName: saved.lastName,
    mood: saved.mood,
    about: saved.about,
    ...splitBirthday(saved.birthday),
  };
  const [country, setCountry] = useState<CountryCode | null>(initial.country);
  const [digits, setDigits] = useState(initial.digits);
  const [firstName, setFirstName] = useState(initial.firstName);
  const [lastName, setLastName] = useState(initial.lastName);
  const [mood, setMood] = useState(initial.mood);
  const [about, setAbout] = useState(initial.about);
  const [day, setDay] = useState(initial.day);
  const [month, setMonth] = useState(initial.month);
  const [year, setYear] = useState(initial.year);
  const [picking, setPicking] = useState(false);
  const [done, setDone] = useState(false);
  const aboutId = useId();
  const option = options.find(o => o.code === country) ?? null;
  const changed = digits !== initial.digits
    || firstName !== initial.firstName
    || lastName !== initial.lastName
    || mood !== initial.mood
    || about !== initial.about
    || day !== initial.day
    || month !== initial.month
    || year !== initial.year
    || (Boolean(digits) && country !== initial.country);
  const phone = checkPhoneField(option, digits);
  const birthday = checkBirthday(day, month, year, new Date(today));
  const tooLong = about.length > MAX_ABOUT_CHARS;
  const ready = changed && !busy && !tooLong && 'phone' in phone && 'birthday' in birthday;

  // Any edit: "Saved" no longer applies.
  const edit = (apply: () => void) => {
    apply();
    setDone(false);
  };

  const save = async () => {
    if (!ready) {
      return;
    }

    await dispatch(setInfo({
      firstName: cleanName(firstName),
      lastName: cleanName(lastName),
      mood,
      phone: phone.phone,
      about: about.trim(),
      birthday: birthday.birthday,
    }));

    // Shown as saved ("09" becomes "9"), so the form doesn't look changed.
    const shown = splitBirthday(birthday.birthday);

    setFirstName(cleanName(firstName));
    setLastName(cleanName(lastName));
    setAbout(about.trim());
    setDay(shown.day);
    setMonth(shown.month);
    setYear(shown.year);
    setDone(true);
  };

  return (
    <section className={settingsStyles.section}>
      <div className={styles.names}>
        <TextField
          label={t('info.firstName')}
          value={firstName}
          maxLength={MAX_NAME_CHARS}
          autoComplete={AutoComplete.FirstName}
          onChange={value => edit(() => setFirstName(value))}
        />
        <TextField
          label={t('info.lastName')}
          value={lastName}
          maxLength={MAX_NAME_CHARS}
          autoComplete={AutoComplete.LastName}
          onChange={value => edit(() => setLastName(value))}
        />
        <MoodField mood={mood} onChange={value => edit(() => setMood(value))} />
      </div>
      <p>{t('info.nameHint')}</p>
      <PhoneField
        country={option}
        digits={digits}
        onDigits={value => edit(() => setDigits(value))}
        onCountry={value => edit(() => setCountry(value))}
        onPickCountry={() => setPicking(true)}
        missing={'missing' in phone ? t(phone.missing) : undefined}
        error={'error' in phone ? t(phone.error) : undefined}
      />
      <div className={styles.field}>
        <label className={styles.label} htmlFor={aboutId}>{t('info.description')}</label>
        <textarea
          id={aboutId}
          className={styles.about}
          value={about}
          rows={3}
          dir="auto"
          maxLength={MAX_ABOUT_CHARS}
          placeholder={t('info.placeholder')}
          onChange={e => edit(() => setAbout(e.target.value))}
        />
        <span className={cx(styles.count, tooLong && styles.over)}>{`${about.length}/${MAX_ABOUT_CHARS}`}</span>
      </div>
      <BirthdayField
        day={day}
        month={month}
        year={year}
        onDay={value => edit(() => setDay(value))}
        onMonth={value => edit(() => setMonth(value))}
        onYear={value => edit(() => setYear(value))}
        missing={'missing' in birthday ? t(birthday.missing) : undefined}
        error={'error' in birthday ? t(birthday.error) : undefined}
      />
      <Status>{done && !changed && t('info.saved')}</Status>
      <div className={settingsStyles.buttons}>
        <Button disabled={!ready} onClick={() => void save()}>{t('info.save')}</Button>
      </div>
      {picking && (
        <CountryDialog
          options={options}
          current={country}
          onChoose={(code) => {
            edit(() => {
              setCountry(code);
              setDigits(fitPhone(code, digits));
            });
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </section>
  );
};
