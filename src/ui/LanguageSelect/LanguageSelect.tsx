import { useMemo } from 'react';
import { LANGUAGES } from '../../core/i18n/languageFiles.ts';
import { pickLanguage } from '../../core/i18n/pickLanguage.ts';
import { useT } from '../../hooks/useT.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { capitalize } from '../../utils/capitalize.ts';
import { Select } from '../Select/Select.tsx';

type Props = {
  // The chosen language's code, or null for the device's.
  value: string | null;
  onChange: (code: string | null) => void;
  className?: string;
};

// The DEVICE option's value: Select's values are strings, and '' is its "nothing chosen".
const DEVICE = 'device';

// A language's name in that language ("Deutsch"), so it can be found without reading the language shown now.
const ownName = (code: string) => (
  capitalize(new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code, code)
);

// The app's languages, each by its own name and, when different, its name in the language shown ("Deutsch —
// German": a dash, as some own names have brackets already, "Português (Brasil)"), sorted by the latter; first, the
// device's language.
export const LanguageSelect = ({ value, onChange, className }: Props) => {
  const t = useT();
  const shown = useAppSelector(state => state.app.language);
  const options = useMemo(() => {
    const names = new Intl.DisplayNames([shown], { type: 'language' });
    const collator = new Intl.Collator(shown);
    const languages = LANGUAGES.map((code) => {
      const own = ownName(code);
      const here = capitalize(names.of(code) ?? code, shown);

      return { value: code, sortBy: here, label: own === here ? own : `${own} — ${here}` };
    }).sort((a, b) => collator.compare(a.sortBy, b.sortBy));
    const device = t('language.device', { language: ownName(pickLanguage(navigator.languages)) });

    return [{ value: DEVICE, label: device }, ...languages];
  }, [shown, t]);

  return (
    <Select
      className={className}
      label={t('language.label')}
      value={value ?? DEVICE}
      options={options}
      onChange={choice => onChange(choice === DEVICE ? null : choice)}
    />
  );
};
