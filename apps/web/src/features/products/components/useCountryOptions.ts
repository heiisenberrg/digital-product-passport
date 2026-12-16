'use client';

import { useMemo } from 'react';
import { type Country, useCountries } from '@/features/countries/api';
import { useFormats, useLocale } from '@/i18n/I18nProvider';

/**
 * The countries for a picker, named in the interface's language. The API
 * sends them sorted by English name, so another language sorts them again:
 * "Regno Unito" belongs under R. Undefined while the list loads.
 */
export function useCountryOptions(): Country[] | undefined {
  const countries = useCountries();
  const fmt = useFormats();
  const locale = useLocale();
  return useMemo(() => {
    if (!countries.data) return undefined;
    const options = countries.data.map((country) => ({
      code: country.code,
      name: fmt.country(country),
    }));
    // English keeps the API's order exactly.
    if (locale !== 'en') {
      const collator = new Intl.Collator(locale);
      options.sort((a, b) => collator.compare(a.name, b.name));
    }
    return options;
  }, [countries.data, fmt, locale]);
}
