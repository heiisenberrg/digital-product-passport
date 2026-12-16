'use client';

import AddOutlined from '@mui/icons-material/AddOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Popover from '@mui/material/Popover';
import type { PopperProps } from '@mui/material/Popper';
import TextField from '@mui/material/TextField';
import { useState } from 'react';
import { SearchField } from '@/components/search/SearchField';
import { useCategories } from '@/features/categories/api';
import { useCountries } from '@/features/countries/api';
import { useFormats, useLocale, useMessages } from '@/i18n/I18nProvider';
import type { Locale } from '@/i18n/locale';
import type { Messages } from '@/i18n/messages';
import type { ProductStatus } from '../api';
import type { ProductListState } from '../list-params';

type FilterKey = 'status' | 'categoryId' | 'originCountry';

const FILTER_KEYS: readonly FilterKey[] = [
  'status',
  'categoryId',
  'originCountry',
];

/** Each filter's name, its value field's placeholder, and the statuses, in `t`'s language. */
function filterWords(t: Messages) {
  const names: Record<FilterKey, string> = {
    status: t.catalogue.filters.status,
    categoryId: t.catalogue.filters.category,
    originCountry: t.common.countryOfOrigin,
  };
  const finds: Record<FilterKey, string> = {
    status: t.catalogue.filters.findStatus,
    categoryId: t.catalogue.filters.findCategory,
    originCountry: t.catalogue.filters.findCountry,
  };
  const statuses: Record<ProductStatus, string> = {
    PUBLISHED: t.common.status.published,
    DRAFT: t.common.status.draft,
  };
  return { names, finds, statuses };
}

interface Option {
  value: string;
  label: string;
}

/** What clearing every filter changes. */
export const NO_FILTERS = {
  status: undefined,
  categoryId: undefined,
  originCountry: undefined,
} as const;

/** The filters set, as "Status: Published", in the order the chips show them. */
export function useAppliedFilters(state: ProductListState) {
  const categories = useCategories();
  const countries = useCountries();
  const { names, statuses } = filterWords(useMessages());
  const fmt = useFormats();
  const valueOf = (key: FilterKey): string => {
    switch (key) {
      case 'status':
        return state.status ? statuses[state.status] : '';
      case 'categoryId':
        return (
          categories.data?.find((category) => category.id === state.categoryId)
            ?.name ?? '…'
        );
      case 'originCountry': {
        const country = countries.data?.find(
          (item) => item.code === state.originCountry,
        );
        return country ? fmt.country(country) : (state.originCountry as string);
      }
    }
  };
  return FILTER_KEYS.flatMap((key) =>
    state[key] === undefined
      ? []
      : [{ key, label: `${names[key]}: ${valueOf(key)}` }],
  );
}

interface ProductSearchCardProps {
  text: string;
  onText: (text: string) => void;
  state: ProductListState;
  onChange: (change: Partial<ProductListState>) => void;
}

/** The search box, the filters set as chips, "Add filter" and "Clear all". */
export function ProductSearchCard({
  text,
  onText,
  state,
  onChange,
}: ProductSearchCardProps) {
  const applied = useAppliedFilters(state);
  const words = useMessages().catalogue.filters;
  const anything = text !== '' || state.q !== '' || applied.length > 0;
  return (
    <Card sx={{ p: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <SearchField
        label={words.searchLabel}
        placeholder={words.searchPlaceholder}
        value={text}
        onChange={onText}
      />
      <Box
        sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}
      >
        {applied.map(({ key, label }) => (
          <Box
            component="span"
            key={key}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1.5,
              height: 32,
              pl: 3,
              pr: 1,
              border: 1,
              borderColor: 'dpp.inputBorder',
              borderRadius: '999px',
              bgcolor: 'background.paper',
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            {label}
            <IconButton
              aria-label={words.removeOf(label)}
              onClick={() => onChange({ [key]: undefined })}
              sx={{ width: 28, height: 28, color: 'text.secondary' }}
            >
              <CloseOutlined sx={{ fontSize: 14 }} />
            </IconButton>
          </Box>
        ))}
        <AddFilter
          applied={applied.map(({ key }) => key)}
          onAdd={(key, value) => onChange({ [key]: value })}
        />
        {anything && (
          <Button
            variant="text"
            onClick={() => {
              onText('');
              onChange({ q: '', ...NO_FILTERS });
            }}
            sx={{
              minHeight: 32,
              fontSize: 13,
              fontWeight: 600,
              textDecoration: 'underline',
            }}
          >
            {words.clearAll}
          </Button>
        )}
      </Box>
    </Card>
  );
}

/** "Add filter": choose what to filter by, then the value. */
function AddFilter({
  applied,
  onAdd,
}: {
  applied: FilterKey[];
  onAdd: (key: FilterKey, value: string) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [kind, setKind] = useState<FilterKey | null>(null);
  const categories = useCategories();
  const countries = useCountries();
  const t = useMessages();
  const fmt = useFormats();
  const locale = useLocale();
  const { names, finds, statuses } = filterWords(t);
  const available = FILTER_KEYS.filter((key) => !applied.includes(key));
  if (available.length === 0) return null;

  const close = () => {
    setAnchor(null);
    setKind(null);
  };
  const options: Option[] =
    kind === 'status'
      ? (['PUBLISHED', 'DRAFT'] as const).map((status) => ({
          value: status,
          label: statuses[status],
        }))
      : kind === 'categoryId'
        ? (categories.data ?? []).map((category) => ({
            value: category.id,
            label: category.archivedAt
              ? t.catalogue.archived(category.name)
              : category.name,
          }))
        : kind === 'originCountry'
          ? countryOptions(
              (countries.data ?? []).map((country) => ({
                value: country.code,
                label: fmt.country(country),
              })),
              locale,
            )
          : [];

  return (
    <>
      <Button
        variant="outlined"
        color="inherit"
        size="small"
        startIcon={<AddOutlined />}
        aria-haspopup="menu"
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ minHeight: 32, fontSize: 13, borderStyle: 'dashed' }}
      >
        {t.catalogue.filters.add}
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor) && kind === null}
        onClose={close}
        slotProps={{ list: { 'aria-label': t.catalogue.filters.filterBy } }}
      >
        {available.map((key) => (
          <MenuItem key={key} onClick={() => setKind(key)}>
            {names[key]}
          </MenuItem>
        ))}
      </Menu>
      <Popover
        open={Boolean(anchor) && kind !== null}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { sx: { mt: 1, p: 2, width: 300 } } }}
      >
        {kind && (
          <Autocomplete
            open
            disablePortal
            options={options}
            loading={
              (kind === 'categoryId' && categories.isPending) ||
              (kind === 'originCountry' && countries.isPending)
            }
            getOptionLabel={(option) => option.label}
            isOptionEqualToValue={(option, value) =>
              option.value === value.value
            }
            onChange={(_, option) => {
              if (!option) return;
              onAdd(kind, option.value);
              close();
            }}
            noOptionsText={t.catalogue.filters.nothingMatches}
            slots={{ popper: InlinePopper }}
            renderInput={(params) => (
              <TextField
                {...params}
                autoFocus
                placeholder={finds[kind]}
                slotProps={{
                  ...params.slotProps,
                  htmlInput: {
                    ...params.slotProps.htmlInput,
                    'aria-label': names[kind],
                  },
                }}
              />
            )}
          />
        )}
      </Popover>
    </>
  );
}

/**
 * The countries come sorted by their English names. Named in Italian they're
 * sorted again, so "Stati Uniti" sits under S; English keeps the API's order.
 */
function countryOptions(options: Option[], locale: Locale): Option[] {
  if (locale === 'en') return options;
  return [...options].sort((a, b) => a.label.localeCompare(b.label, locale));
}

/** The options right under the field, inside the popover, not floating over it. */
function InlinePopper(props: PopperProps) {
  const { children, className, role, id } = props;
  return (
    <Box
      className={className}
      role={role}
      id={id}
      sx={{
        position: 'relative',
        '& .MuiAutocomplete-paper': { boxShadow: 'none', m: 0, mt: 1 },
        '& .MuiAutocomplete-listbox': { maxHeight: 280 },
      }}
    >
      {typeof children === 'function' ? null : children}
    </Box>
  );
}
