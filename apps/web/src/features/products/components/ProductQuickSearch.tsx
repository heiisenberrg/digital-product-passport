'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useRouter } from 'next/navigation';
import { type KeyboardEvent, useId, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { Highlight } from '@/components/search/Highlight';
import { Kbd } from '@/components/search/Kbd';
import { SearchField } from '@/components/search/SearchField';
import { useMessages } from '@/i18n/I18nProvider';
import { useDebouncedValue } from '@/lib/search/useDebouncedValue';
import { useProducts } from '../api';
import { productSearchHref } from '../list-params';
import { ProductStatus, Thumb } from './ProductsView';

/** How many products the dropdown lists; the rest are a click away. */
const MATCHES = 5;

/**
 * The header's quick search: type, and the closest products drop down under
 * the field. ↑ ↓ move through them, Enter opens one (or, with none chosen,
 * every match on the Products page), Esc closes the list and then clears it.
 */
export function ProductQuickSearch() {
  const router = useRouter();
  const words = useMessages().catalogue.quickSearch;
  const id = useId();
  const listId = `${id}-list`;
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const typed = text.trim();
  const q = useDebouncedValue(typed);
  const matches = useProducts({ q, pageSize: MATCHES }, { enabled: q !== '' });
  const list = q === '' ? undefined : matches.data;
  const found = list?.data ?? [];
  // The products, then "Search all products": what ↑ and ↓ move through.
  const choices = found.length > 0 ? found.length + 1 : 0;
  const current = active < choices ? active : -1;
  const shown = open && typed !== '';
  const optionId = (index: number) => `${id}-option-${index}`;

  const openProduct = (productId: string) =>
    router.push(`/products/${productId}/edit`);
  const searchAll = () => router.push(productSearchHref(typed));

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        setOpen(true);
        if (choices === 0) return;
        const step = event.key === 'ArrowDown' ? 1 : -1;
        // From nothing chosen, ↓ goes to the first choice and ↑ to the last.
        const from = current >= 0 ? current : step > 0 ? -1 : choices;
        setActive((from + step + choices) % choices);
        return;
      }
      case 'Enter':
        if (typed === '') return;
        event.preventDefault();
        if (current >= 0 && current < found.length) {
          openProduct(found[current].id);
        } else {
          searchAll();
        }
        return;
      case 'Escape':
        if (shown) {
          setOpen(false);
          setActive(-1);
        } else {
          setText('');
        }
        return;
    }
  };

  return (
    <Box
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
          setActive(-1);
        }
      }}
      sx={{ position: 'relative', width: { xs: '100%', sm: 420 } }}
    >
      <SearchField
        label={words.label}
        placeholder={words.label}
        value={text}
        onChange={(value) => {
          setText(value);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
        inputProps={{
          role: 'combobox',
          'aria-expanded': shown,
          'aria-controls': shown ? listId : undefined,
          'aria-autocomplete': 'list',
          'aria-activedescendant':
            shown && current >= 0 ? optionId(current) : undefined,
        }}
        sx={{ width: '100%' }}
      />
      {shown && (
        <Box
          sx={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 'calc(100% + 8px)',
            zIndex: 10,
            bgcolor: 'background.paper',
            border: 1,
            borderColor: 'dpp.borderStrong',
            borderRadius: '12px',
            overflow: 'hidden',
          }}
        >
          {!list ? (
            <Typography
              role="status"
              sx={{ px: 3.5, py: 4.5, fontSize: 14, color: 'dpp.textBody' }}
            >
              {words.searching}
            </Typography>
          ) : found.length === 0 ? (
            <Typography
              role="status"
              sx={{ px: 3.5, py: 4.5, fontSize: 14, color: 'dpp.textBody' }}
            >
              {words.noMatchesFor(q)}
            </Typography>
          ) : (
            <>
              <Box component="span" role="status" sx={visuallyHidden}>
                {words.found(list.meta.total)}
              </Box>
              <Box
                component="ul"
                id={listId}
                role="listbox"
                aria-label={words.matches}
                sx={{ m: 0, p: 0, listStyle: 'none' }}
              >
                {found.map((product, index) => (
                  <Box
                    component="li"
                    key={product.id}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === current}
                    // Keep the focus in the field, so the list stays open.
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => openProduct(product.id)}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 3,
                      px: 3,
                      py: 2,
                      mt: index === 0 ? 1.5 : 0,
                      cursor: 'pointer',
                      bgcolor:
                        index === current ? 'dpp.deactivatedBg' : undefined,
                    }}
                  >
                    <Thumb cover={product.coverImage} size={40} />
                    <Box
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.5,
                      }}
                    >
                      <Typography
                        component="span"
                        noWrap
                        sx={{ fontSize: 14, fontWeight: 600 }}
                      >
                        <Highlight text={product.name} query={q} />
                      </Typography>
                      <Typography
                        component="span"
                        variant="mono"
                        noWrap
                        sx={{ fontSize: 12, color: 'text.secondary' }}
                      >
                        <Highlight text={product.sku} query={q} /> ·{' '}
                        <Highlight text={product.serialNumber} query={q} />
                      </Typography>
                    </Box>
                    <ProductStatus product={product} />
                  </Box>
                ))}
                <Box
                  component="li"
                  id={optionId(found.length)}
                  role="option"
                  aria-selected={current === found.length}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(found.length)}
                  onClick={searchAll}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    minHeight: 44,
                    px: 3.5,
                    mt: 1.5,
                    borderTop: 1,
                    borderColor: 'dpp.separator',
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: 'pointer',
                    bgcolor:
                      current === found.length
                        ? 'dpp.deactivatedBg'
                        : undefined,
                  }}
                >
                  {words.searchAllFor(typed)}
                </Box>
              </Box>
            </>
          )}
          <Box
            aria-hidden
            sx={{
              display: { xs: 'none', md: 'flex' },
              flexWrap: 'wrap',
              gap: 3,
              px: 3.5,
              py: 2.5,
              borderTop: 1,
              borderColor: 'dpp.separator',
              bgcolor: 'dpp.surfaceMuted',
              fontSize: 12,
              color: 'text.secondary',
            }}
          >
            <span>
              <Kbd>↑</Kbd> <Kbd>↓</Kbd> {words.move}
            </span>
            <span>
              <Kbd>{words.enter}</Kbd> {words.open}
            </span>
            <span>
              <Kbd>Esc</Kbd> {words.close}
            </span>
          </Box>
        </Box>
      )}
    </Box>
  );
}
