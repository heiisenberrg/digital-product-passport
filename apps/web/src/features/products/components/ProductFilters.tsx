'use client';

import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import TextField from '@mui/material/TextField';
import { SearchField } from '@/components/search/SearchField';
import { useCategories } from '@/features/categories/api';
import { useMessages } from '@/i18n/I18nProvider';
import type { ProductListState } from '../list-params';
import { useCountryOptions } from './useCountryOptions';

export const NO_FILTERS = {
  status: undefined,
  categoryId: undefined,
  originCountry: undefined,
} as const;

type FilterKey = keyof typeof NO_FILTERS;
interface Option {
  value: string;
  label: string;
}

/** Keep the controls and the empty-results summary in the same language. */
function useFilters(state: ProductListState) {
  const t = useMessages();
  const words = t.catalogue.filters;
  const categories = useCategories();
  const countries = useCountryOptions();
  const filters: {
    key: FilterKey;
    label: string;
    options: Option[] | undefined;
    error?: boolean;
  }[] = [
    {
      key: 'status',
      label: words.status,
      options: [
        { value: 'PUBLISHED', label: t.common.status.published },
        { value: 'DRAFT', label: t.common.status.draft },
      ],
    },
    {
      key: 'categoryId',
      label: words.category,
      options: categories.data?.map(({ id, name, archivedAt }) => ({
        value: id,
        label: archivedAt ? t.catalogue.archived(name) : name,
      })),
      error: categories.isError,
    },
    {
      key: 'originCountry',
      label: t.common.countryOfOrigin,
      options: countries?.map(({ code, name }) => ({
        value: code,
        label: name,
      })),
    },
  ];
  return filters.map((filter) => {
    const value = state[filter.key];
    const selected = value
      ? (filter.options?.find((option) => option.value === value) ?? {
          value,
          label: filter.options ? value : '…',
        })
      : null;
    return { ...filter, selected };
  });
}

export function useAppliedFilters(state: ProductListState) {
  return useFilters(state).flatMap(({ key, label, selected }) =>
    selected ? [{ key, label: `${label}: ${selected.label}` }] : [],
  );
}

interface ProductSearchCardProps {
  text: string;
  onText: (text: string) => void;
  state: ProductListState;
  onChange: (change: Partial<ProductListState>) => void;
}

/** Each field edits a single URL filter. Clearing one leaves the others intact. */
export function ProductSearchCard({
  text,
  onText,
  state,
  onChange,
}: ProductSearchCardProps) {
  const filters = useFilters(state);
  const t = useMessages();
  const words = t.catalogue.filters;
  const anything =
    text !== '' || state.q !== '' || filters.some((f) => f.selected);
  return (
    <Card sx={{ p: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box
        sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}
      >
        <SearchField
          label={words.searchLabel}
          placeholder={words.searchPlaceholder}
          value={text}
          onChange={onText}
          sx={{ flex: '1 1 270px', minWidth: 0 }}
        />
        {anything && (
          <Button
            variant="text"
            onClick={() => {
              onText('');
              onChange({ q: '', ...NO_FILTERS });
            }}
            sx={{ ml: 'auto', fontSize: 13 }}
          >
            {words.clearAll}
          </Button>
        )}
      </Box>
      <Box
        role="group"
        aria-label={words.filterBy}
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'repeat(3, minmax(0, 1fr))',
          },
        }}
      >
        {filters.map(({ key, label, options, selected, error }) => (
          <Autocomplete<Option>
            key={key}
            size="small"
            openOnFocus
            value={selected}
            options={options ?? []}
            loading={!options && !error}
            clearText={words.removeOf(label)}
            noOptionsText={words.nothingMatches}
            isOptionEqualToValue={(a, b) => a.value === b.value}
            onChange={(_, option) => onChange({ [key]: option?.value })}
            renderInput={(params) => (
              <TextField
                {...params}
                error={error}
                placeholder={label}
                slotProps={{
                  ...params.slotProps,
                  htmlInput: {
                    ...params.slotProps.htmlInput,
                    'aria-label': label,
                  },
                }}
              />
            )}
            sx={{
              minWidth: 0,
              '& .MuiOutlinedInput-root': {
                bgcolor: selected ? 'action.selected' : 'background.paper',
              },
              '& .MuiAutocomplete-clearIndicator': { visibility: 'visible' },
            }}
          />
        ))}
      </Box>
    </Card>
  );
}
