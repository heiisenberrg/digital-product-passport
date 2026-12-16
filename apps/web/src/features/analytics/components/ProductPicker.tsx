'use client';

import CloseOutlined from '@mui/icons-material/CloseOutlined';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useId, useRef, useState } from 'react';
import { Highlight } from '@/components/search/Highlight';
import { usePassports } from '@/features/passports/api';
import { useMessages } from '@/i18n/I18nProvider';
import { useDebouncedValue } from '@/lib/search/useDebouncedValue';

/** How many products the list offers at a time; typing narrows it. */
const OPTIONS = 10;

interface Option {
  id: string;
  name: string;
  sku: string;
  withdrawn: boolean;
}

/**
 * "Product": All products, or one, whose scans every figure then counts.
 * Unchosen, a field that finds products by name, SKU or passport ID (only
 * published ones have scans: the list is of passports). Chosen, the product's
 * name with a button back to all of them.
 */
export function ProductPicker({
  productId,
  name,
  onChange,
}: {
  productId?: string;
  /** The chosen product's name, once the figures have loaded. */
  name?: string;
  onChange: (productId: string | undefined) => void;
}) {
  const id = useId();
  const t = useMessages();
  // Choosing a product swaps the field for the chip, and × swaps it back:
  // the focus moves to whichever replaces the control it was on.
  const moveFocus = useRef<'chip' | 'field' | null>(null);
  const focusOn = (target: 'chip' | 'field') => (node: HTMLElement | null) => {
    if (node && moveFocus.current === target) {
      moveFocus.current = null;
      node.focus();
    }
  };
  const change = (next: string | undefined) => {
    moveFocus.current = next ? 'chip' : 'field';
    onChange(next);
  };

  if (productId) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box
          component="span"
          id={id}
          sx={{ fontSize: 14, color: 'dpp.textBody' }}
        >
          {t.common.product}
        </Box>
        <Box
          role="group"
          aria-labelledby={id}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            minHeight: 44,
            maxWidth: 320,
            pl: 3,
            pr: 1,
            border: 2,
            borderColor: 'text.primary',
            borderRadius: '8px',
            bgcolor: 'background.paper',
            fontSize: 14,
          }}
        >
          <Typography component="span" noWrap sx={{ fontSize: 14 }}>
            {name ?? <Skeleton width={160} />}
          </Typography>
          <IconButton
            ref={focusOn('chip')}
            aria-label={t.insights.analytics.showAll}
            onClick={() => change(undefined)}
            sx={{ width: 36, height: 36 }}
          >
            <CloseOutlined sx={{ fontSize: 18 }} />
          </IconButton>
        </Box>
      </Box>
    );
  }

  return (
    <ProductSearch id={id} onChoose={change} inputRef={focusOn('field')} />
  );
}

function ProductSearch({
  id,
  onChoose,
  inputRef,
}: {
  id: string;
  onChoose: (productId: string) => void;
  inputRef: (node: HTMLInputElement | null) => void;
}) {
  const t = useMessages();
  const words = t.insights.analytics;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const q = useDebouncedValue(text.trim());
  const passports = usePassports(
    { q: q || undefined, pageSize: OPTIONS },
    { enabled: open },
  );
  const options: Option[] = (passports.data?.data ?? []).map((item) => ({
    id: item.product.id,
    name: item.product.name,
    sku: item.product.sku,
    withdrawn: item.status === 'WITHDRAWN',
  }));

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <Box
        component="label"
        htmlFor={id}
        sx={{ fontSize: 14, color: 'dpp.textBody' }}
      >
        {t.common.product}
      </Box>
      <Autocomplete<Option>
        id={id}
        open={open}
        onOpen={() => setOpen(true)}
        onClose={() => setOpen(false)}
        value={null}
        inputValue={text}
        onInputChange={(_, value, reason) => {
          if (reason !== 'reset') setText(value);
        }}
        onChange={(_, option) => {
          if (option) onChoose(option.id);
        }}
        options={options}
        // The API has already filtered them.
        filterOptions={(all) => all}
        getOptionLabel={(option) => option.name}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        loading={open && !passports.data}
        loadingText={words.loadingProducts}
        noOptionsText={q ? words.noMatch(q) : words.noPublished}
        renderOption={({ key, ...props }, option) => (
          <Box component="li" key={key} {...props}>
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 0.5,
                minWidth: 0,
              }}
            >
              <Typography component="span" sx={{ fontSize: 14 }}>
                <Highlight text={option.name} query={q} />
                {option.withdrawn && (
                  <Box component="span" sx={{ color: 'text.secondary' }}>
                    {' '}
                    {words.withdrawn}
                  </Box>
                )}
              </Typography>
              <Typography
                component="span"
                variant="mono"
                sx={{ fontSize: 12, color: 'text.secondary' }}
              >
                <Highlight text={option.sku} query={q} />
              </Typography>
            </Box>
          </Box>
        )}
        sx={{ width: { xs: '100%', sm: 260 } }}
        renderInput={(params) => (
          <TextField
            {...params}
            inputRef={inputRef}
            placeholder={words.allProducts}
          />
        )}
      />
    </Box>
  );
}
