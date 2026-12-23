import { useId, useLayoutEffect, useRef, type ChangeEvent } from 'react';
import type { CountryCode } from 'libphonenumber-js/mobile';
import { fitPhone } from '../../../core/profile/phone/fitPhone.ts';
import { flagUrl } from '../../../core/profile/phone/flagUrl.ts';
import { formatPhone } from '../../../core/profile/phone/formatPhone.ts';
import { splitPhone } from '../../../core/profile/phone/splitPhone.ts';
import type { CountryOption } from '../../../core/profile/phone/types.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './PhoneField.module.css';
import { useT } from '../../../hooks/useT.ts';
import { FieldNote } from '../FieldNote/FieldNote.tsx';

type Props = {
  country: CountryOption | null;
  // What was typed after the country code, digits only.
  digits: string;
  onDigits: (digits: string) => void;
  onCountry: (country: CountryCode) => void;
  // Opens the country list.
  onPickCountry: () => void;
  // What is still missing, or why it can't be saved (see FieldNote).
  missing?: string;
  error?: string;
};

// The place in `text` just after its `count`th digit.
const afterDigits = (text: string, count: number) => {
  let seen = 0;

  for (let i = 0; i < text.length; i += 1) {
    if (seen === count) {
      return i;
    }

    if (/\d/.test(text[i])) {
      seen += 1;
    }
  }

  return text.length;
};

// A phone number: its country (a button that opens the list) and the rest, spaced as that country writes it while
// typing. A number pasted with its "+" and code picks its country by itself.
export const PhoneField = ({ country, digits, onDigits, onCountry, onPickCountry, missing, error }: Props) => {
  const t = useT();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // How many digits were before the caret, to put it back there once the spacing changes.
  const caret = useRef<number | null>(null);
  const shown = country ? formatPhone(country.code, digits) : digits;

  useLayoutEffect(() => {
    const input = inputRef.current;

    if (input && caret.current !== null && document.activeElement === input) {
      const at = afterDigits(shown, caret.current);

      input.setSelectionRange(at, at);
    }

    caret.current = null;
  }, [shown]);

  const change = (e: ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;

    if (text.includes('+')) {
      const split = splitPhone(text, country?.code ?? null);

      if (split) {
        onCountry(split.country);
        onDigits(fitPhone(split.country, split.digits));

        return;
      }
    }

    caret.current = text.slice(0, e.target.selectionStart ?? text.length).replace(/\D/g, '').length;
    onDigits(fitPhone(country?.code ?? null, text.replace(/\D/g, '')));
  };

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>{t('phone.label')}</label>
      <div className={styles.row}>
        <button
          className={styles.country}
          type="button"
          aria-label={country
            ? `${t('phone.country', { name: country.name })} ${country.callingCode}`
            : t('phone.chooseCountryButton')}
          onClick={onPickCountry}
        >
          {country
            ? (
                <>
                  <img className={styles.flag} src={flagUrl(country.code)} alt="" />
                  <span>{country.callingCode}</span>
                </>
              )
            : <span>{t('phone.countryShort')}</span>}
          <Icon name="chevronDown" size={16} />
        </button>
        <input
          ref={inputRef}
          id={id}
          className={styles.input}
          type="tel"
          inputMode="tel"
          // Phone numbers read left to right in every language.
          dir="ltr"
          autoComplete="tel-national"
          placeholder={t('phone.placeholder')}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-note`}
          value={shown}
          onChange={change}
        />
      </div>
      <FieldNote id={`${id}-note`} missing={missing} error={error} />
    </div>
  );
};
