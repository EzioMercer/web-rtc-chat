import { useEffect, useState } from 'react';
import { onDemand } from '../../../core/loading/onDemand.ts';

// The rules of every country's numbers are big: only for a page that shows one.
const spacing = onDemand(() => import('../../../core/profile/phone/spacedPhone.ts'));

// A contact's phone number spaced as its country writes it; as it is until the rules are here, or if they can't be had.
export const usePhoneText = (phone: string) => {
  const [rules, setRules] = useState(() => spacing.loaded());

  useEffect(() => {
    if (rules || !phone) {
      return undefined;
    }

    let gone = false;

    spacing.load().then(loaded => !gone && setRules(loaded), () => undefined);

    return () => {
      gone = true;
    };
  }, [rules, phone]);

  return rules && phone ? rules.spacedPhone(phone) : phone;
};
