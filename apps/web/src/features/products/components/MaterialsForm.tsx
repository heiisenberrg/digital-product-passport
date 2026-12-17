'use client';

import AddOutlined from '@mui/icons-material/AddOutlined';
import ArrowDownwardOutlined from '@mui/icons-material/ArrowDownwardOutlined';
import ArrowUpwardOutlined from '@mui/icons-material/ArrowUpwardOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import OutlinedInput from '@mui/material/OutlinedInput';
import Select from '@mui/material/Select';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { type FormEvent, type ReactNode, useId, useRef, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { ApiText } from '@/components/feedback/ApiText';
import { useToast } from '@/components/feedback/Toaster';
import { useLeaveWarning } from '@/components/form/useLeaveWarning';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import type { Messages } from '@/i18n/messages';
import { ApiError } from '@/lib/api/client';
import { hasAtMostDecimals, parseDecimal } from '@/lib/format/number';
import {
  type Material,
  type MaterialInput,
  type Product,
  useMaterials,
  useSaveMaterials,
} from '../api';
import { useCountryOptions } from './useCountryOptions';

/** One editable row. `key` is the row's identity while it moves around. */
interface Row {
  key: number;
  name: string;
  percentage: string;
  originCountryCode: string;
  isRecyclable: boolean;
}
type Cell = 'name' | 'percentage' | 'originCountryCode';
type RowErrors = Partial<Record<Cell, ReactNode>>;

const FULL = 10_000; // 100%, in hundredths of a percent

/** The Materials tab: the saved list, then the editable table. */
export function MaterialsSection({ product }: { product: Product }) {
  const materials = useMaterials(product.id);
  const t = useMessages();
  if (materials.isPending) return <SectionSkeleton />;
  if (materials.isError) {
    return (
      <Alert
        severity="error"
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => void materials.refetch()}
          >
            {t.common.retry}
          </Button>
        }
      >
        {t.editor.materials.loadError}
      </Alert>
    );
  }
  return <MaterialsForm product={product} saved={materials.data} />;
}

function MaterialsForm({
  product,
  saved,
}: {
  product: Product;
  saved: Material[];
}) {
  const toast = useToast();
  const t = useMessages();
  const words = t.editor.materials;
  const fmt = useFormats();
  const countries = useCountryOptions();
  const save = useSaveMaterials(product.id);
  const uid = useId();
  const nextKey = useRef(saved.length);
  const addButton = useRef<HTMLButtonElement>(null);
  const [baseline, setBaseline] = useState(() =>
    saved.map((material, index) => rowOf(material, index)),
  );
  const [rows, setRows] = useState(baseline);
  const [errors, setErrors] = useState<Record<number, RowErrors>>({});
  const [listError, setListError] = useState<ReactNode>(null);
  const [announcement, setAnnouncement] = useState('');

  const total = totalHundredths(rows);
  const over = total > FULL;
  const dirty = !sameRows(rows, baseline);
  useLeaveWarning(dirty);

  const idOf = (key: number, part: Cell | 'up' | 'down') =>
    `${uid}-${key}-${part}`;
  // After React has drawn the change, so the element exists (and is announced with its error).
  const focusSoon = (id: string) =>
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  const label = (row: Row, index: number) =>
    row.name.trim() || words.unnamed(index + 1);

  const update = (key: number, patch: Partial<Omit<Row, 'key'>>) => {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
    setErrors((current) => {
      const rowErrors = { ...current[key] };
      for (const cell of Object.keys(patch)) delete rowErrors[cell as Cell];
      return { ...current, [key]: rowErrors };
    });
    setListError(null);
  };

  const add = () => {
    const key = nextKey.current++;
    setRows((current) => [...current, emptyRow(key)]);
    focusSoon(idOf(key, 'name'));
  };

  const remove = (index: number) => {
    const neighbour = rows[index + 1] ?? rows[index - 1];
    setAnnouncement(words.removed(label(rows[index]!, index)));
    setRows((current) => current.filter((_, i) => i !== index));
    setListError(null);
    if (neighbour) focusSoon(idOf(neighbour.key, 'name'));
    else requestAnimationFrame(() => addButton.current?.focus());
  };

  const move = (index: number, step: -1 | 1) => {
    const to = index + step;
    const row = rows[index]!;
    setRows((current) => {
      const next = [...current];
      [next[index], next[to]] = [next[to]!, next[index]!];
      return next;
    });
    setAnnouncement(words.moved(label(row, index), to + 1, rows.length));
    // Focus stays with the row. At the top or bottom, the button it was on turns off.
    const atEdge = to === 0 || to === rows.length - 1;
    const goingUp = step === -1;
    focusSoon(idOf(row.key, atEdge === goingUp ? 'down' : 'up'));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validate(rows, t);
    if (found) {
      setErrors(found.errors);
      focusSoon(idOf(found.first.key, found.first.cell));
      return;
    }
    save.mutate(rows.map(inputOf), {
      onSuccess: (materials) => {
        // The saved rows keep their keys: nothing on screen is rebuilt.
        const next = materials.map((material, index) =>
          rowOf(material, rows[index]!.key),
        );
        setBaseline(next);
        setRows(next);
        setErrors({});
        toast.success(t.editor.changesSaved);
      },
      onError: (error) => {
        const fromServer = serverErrors(error, rows);
        if (!fromServer) return toast.error(error);
        setErrors(fromServer.errors);
        setListError(fromServer.list);
        if (fromServer.first) {
          focusSoon(idOf(fromServer.first.key, fromServer.first.cell));
        }
      },
    });
  };

  const savedCountry = new Map(
    saved.flatMap((m) =>
      m.originCountry
        ? [[m.originCountry.code, fmt.country(m.originCountry)]]
        : [],
    ),
  );

  return (
    <Box
      component="form"
      noValidate
      onSubmit={submit}
      sx={{ display: 'flex', flexDirection: 'column', gap: 5 }}
    >
      <Card
        component="section"
        sx={{ p: 6, display: 'flex', flexDirection: 'column', gap: 3.5 }}
      >
        <Stack
          direction="row"
          sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 2 }}
        >
          <Typography variant="h3" component="h2">
            {words.title}
          </Typography>
          <Chip
            label={t.common.optional}
            size="small"
            sx={{
              bgcolor: 'dpp.neutral',
              color: 'text.secondary',
              fontWeight: 600,
            }}
          />
        </Stack>
        {rows.length > 0 && <TotalMeter total={total} />}
        {over && (
          <Alert severity="error" role="alert">
            {words.over(percent(total, t))}
          </Alert>
        )}
        {listError && !over && (
          <Alert severity="error" role="alert">
            {listError}
          </Alert>
        )}
      </Card>

      {rows.length > 0 ? (
        // Relative: the header's hidden label is absolutely placed, and must
        // scroll with the table instead of widening the page on phones.
        <Card sx={{ overflowX: 'auto', position: 'relative' }}>
          <Table
            sx={{
              minWidth: 720,
              '& td': { p: '10px 12px', verticalAlign: 'top' },
            }}
          >
            <TableHead>
              <TableRow sx={{ '& th': { p: '12px' } }}>
                <TableCell sx={{ width: '38%' }}>{words.nameColumn}</TableCell>
                <TableCell sx={{ width: '15%' }}>%</TableCell>
                <TableCell sx={{ width: '20%' }}>
                  {t.common.countryOfOrigin}
                </TableCell>
                <TableCell sx={{ width: '11%' }}>
                  {t.common.recyclable}
                </TableCell>
                <TableCell sx={{ width: '16%' }}>
                  <Box component="span" sx={visuallyHidden}>
                    {words.orderColumn}
                  </Box>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row, index) => {
                const rowErrors = errors[row.key] ?? {};
                const name = label(row, index);
                const field = (cell: Cell) => {
                  const id = idOf(row.key, cell);
                  return {
                    id,
                    'aria-invalid': rowErrors[cell] ? true : undefined,
                    'aria-describedby': rowErrors[cell]
                      ? `${id}-error`
                      : undefined,
                  };
                };
                return (
                  <TableRow key={row.key}>
                    <TableCell>
                      <OutlinedInput
                        fullWidth
                        value={row.name}
                        onChange={(event) =>
                          update(row.key, { name: event.target.value })
                        }
                        error={Boolean(rowErrors.name)}
                        placeholder={words.namePlaceholder}
                        inputProps={{
                          ...field('name'),
                          maxLength: 120,
                          'aria-label': words.nameOf(index + 1),
                        }}
                      />
                      <CellError id={`${idOf(row.key, 'name')}-error`}>
                        {rowErrors.name}
                      </CellError>
                    </TableCell>
                    <TableCell>
                      <OutlinedInput
                        fullWidth
                        value={row.percentage}
                        onChange={(event) =>
                          update(row.key, { percentage: event.target.value })
                        }
                        error={Boolean(rowErrors.percentage)}
                        endAdornment={
                          <InputAdornment position="end">%</InputAdornment>
                        }
                        sx={{
                          '& input': {
                            fontFamily: 'var(--font-mono), monospace',
                          },
                        }}
                        inputProps={{
                          ...field('percentage'),
                          inputMode: 'decimal',
                          'aria-label': words.percentageOf(name),
                        }}
                      />
                      <CellError id={`${idOf(row.key, 'percentage')}-error`}>
                        {rowErrors.percentage}
                      </CellError>
                    </TableCell>
                    <TableCell>
                      <Select
                        native
                        fullWidth
                        value={row.originCountryCode}
                        onChange={(event) =>
                          update(row.key, {
                            originCountryCode: event.target.value,
                          })
                        }
                        input={<OutlinedInput />}
                        error={Boolean(rowErrors.originCountryCode)}
                        sx={{
                          '& select.MuiNativeSelect-select': { pr: '32px' },
                        }}
                        inputProps={{
                          ...field('originCountryCode'),
                          'aria-label': words.countryOf(name),
                        }}
                      >
                        <option value="">{words.notSpecified}</option>
                        {(countries ?? []).map((country) => (
                          <option key={country.code} value={country.code}>
                            {country.name}
                          </option>
                        ))}
                        {/* The saved country, while the list is still loading. */}
                        {!countries && row.originCountryCode && (
                          <option value={row.originCountryCode}>
                            {savedCountry.get(row.originCountryCode) ??
                              row.originCountryCode}
                          </option>
                        )}
                      </Select>
                      <CellError
                        id={`${idOf(row.key, 'originCountryCode')}-error`}
                      >
                        {rowErrors.originCountryCode}
                      </CellError>
                    </TableCell>
                    <TableCell>
                      <FormControlLabel
                        sx={{ m: 0, minHeight: 44, gap: 1, fontSize: 13 }}
                        control={
                          <Checkbox
                            checked={row.isRecyclable}
                            onChange={(event) =>
                              update(row.key, {
                                isRecyclable: event.target.checked,
                              })
                            }
                            slotProps={{
                              input: { 'aria-label': words.isRecyclable(name) },
                            }}
                          />
                        }
                        label={row.isRecyclable ? t.common.yes : t.common.no}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Box sx={{ display: 'inline-flex', gap: '2px' }}>
                        <IconButton
                          id={idOf(row.key, 'up')}
                          aria-label={words.moveUp(name)}
                          disabled={index === 0}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUpwardOutlined fontSize="small" />
                        </IconButton>
                        <IconButton
                          id={idOf(row.key, 'down')}
                          aria-label={words.moveDown(name)}
                          disabled={index === rows.length - 1}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDownwardOutlined fontSize="small" />
                        </IconButton>
                        <IconButton
                          aria-label={words.remove(name)}
                          onClick={() => remove(index)}
                          sx={{ color: 'error.main' }}
                        >
                          <DeleteOutlined fontSize="small" />
                        </IconButton>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <Card
          sx={{
            px: 6,
            py: 10,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 3,
            textAlign: 'center',
          }}
        >
          <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>
            {words.none}
          </Typography>
        </Card>
      )}

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 3,
        }}
      >
        <Button
          ref={addButton}
          variant="outlined"
          color="inherit"
          startIcon={<AddOutlined />}
          onClick={add}
          disabled={rows.length >= 30}
          sx={{ borderStyle: 'dashed', '&:hover': { borderStyle: 'dashed' } }}
        >
          {words.add}
        </Button>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 3,
          }}
        >
          {product.status === 'PUBLISHED' && (
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              {t.editor.liveOnPublish}
            </Typography>
          )}
          <Button
            type="submit"
            color="inverse"
            loading={save.isPending}
            disabled={!dirty || over}
          >
            {t.editor.saveChanges}
          </Button>
        </Box>
      </Box>

      <Box aria-live="polite" sx={visuallyHidden}>
        {announcement}
      </Box>
    </Box>
  );
}

/** The design's total bar: black at 100%, amber below, red above. */
function TotalMeter({ total }: { total: number }) {
  const t = useMessages();
  const words = t.editor.materials;
  const tone =
    total === FULL
      ? { bar: 'text.primary', text: 'text.primary' }
      : total < FULL
        ? { bar: 'dpp.warnIcon', text: 'dpp.draftText' }
        : { bar: 'error.main', text: 'error.main' };
  const text =
    total === FULL
      ? words.ready
      : total < FULL
        ? words.under(percent(total, t), percent(FULL - total, t))
        : words.overBy(percent(total, t), percent(total - FULL, t));
  return (
    <Stack sx={{ gap: 2 }}>
      <Box
        role="meter"
        aria-label={words.total}
        aria-valuemin={0}
        aria-valuemax={Math.max(100, total / 100)}
        aria-valuenow={total / 100}
        aria-valuetext={text}
        sx={{
          height: '12px',
          borderRadius: '6px',
          bgcolor: 'dpp.separator',
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            height: '12px',
            width: `${Math.min(total / 100, 100)}%`,
            bgcolor: tone.bar,
          }}
        />
      </Box>
      <Typography sx={{ fontSize: 14, fontWeight: 600, color: tone.text }}>
        {text}
      </Typography>
    </Stack>
  );
}

function CellError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <Typography
      id={id}
      sx={{ mt: 1, fontSize: 12, lineHeight: '16px', color: 'error.main' }}
    >
      {children}
    </Typography>
  );
}

function SectionSkeleton() {
  const t = useMessages();
  return (
    <Stack
      role="status"
      aria-busy="true"
      aria-label={t.common.loading}
      sx={{ gap: 5 }}
    >
      <Card sx={{ p: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton variant="rounded" width={200} height={18} />
        <Skeleton variant="rounded" height={12} />
      </Card>
      <Card sx={{ p: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
        {[0, 1, 2].map((line) => (
          <Skeleton key={line} variant="rounded" height={44} />
        ))}
      </Card>
    </Stack>
  );
}

/** "108%", "99.5%" (Italian: "99,5%"). */
function percent(hundredths: number, t: Messages): string {
  return t.editor.percent(hundredths / 100);
}

function emptyRow(key: number): Row {
  return {
    key,
    name: '',
    percentage: '',
    originCountryCode: '',
    isRecyclable: false,
  };
}

function rowOf(material: Material, key: number): Row {
  return {
    key,
    name: material.name,
    percentage: String(material.percentage),
    originCountryCode: material.originCountry?.code ?? '',
    isRecyclable: material.isRecyclable,
  };
}

function inputOf(row: Row): MaterialInput {
  return {
    name: row.name.trim(),
    percentage: parseDecimal(row.percentage)!,
    originCountryCode: row.originCountryCode || null,
    isRecyclable: row.isRecyclable,
  };
}

/** The rows' total in hundredths, counting only percentages that read as numbers. */
function totalHundredths(rows: Row[]): number {
  return rows.reduce((sum, row) => {
    const value = parseDecimal(row.percentage);
    return value === null || Number.isNaN(value)
      ? sum
      : sum + Math.round(value * 100);
  }, 0);
}

function sameRows(a: Row[], b: Row[]): boolean {
  return (
    a.length === b.length &&
    a.every((row, index) => {
      const other = b[index]!;
      return (
        row.name === other.name &&
        row.percentage === other.percentage &&
        row.originCountryCode === other.originCountryCode &&
        row.isRecyclable === other.isRecyclable
      );
    })
  );
}

/** The API's own messages, checked before sending; null when every row is fine. */
function validate(rows: Row[], t: Messages) {
  const words = t.editor.materials;
  const errors: Record<number, RowErrors> = {};
  let first: { key: number; cell: Cell } | null = null;
  for (const row of rows) {
    const rowErrors: RowErrors = {};
    if (!row.name.trim()) rowErrors.name = words.enterName;
    const value = parseDecimal(row.percentage);
    if (value === null) rowErrors.percentage = words.enterPercentage;
    else if (Number.isNaN(value)) {
      rowErrors.percentage = words.enterNumber;
    } else if (value <= 0 || value > 100) {
      rowErrors.percentage = words.percentageRange;
    } else if (!hasAtMostDecimals(value, 2)) {
      rowErrors.percentage = t.editor.atMostTwoDecimals;
    }
    const cell = (['name', 'percentage'] as const).find((c) => rowErrors[c]);
    if (cell) {
      errors[row.key] = rowErrors;
      first ??= { key: row.key, cell };
    }
  }
  return first ? { errors, first } : null;
}

/** "materials.2.percentage" → that row's cell; "materials" → the list as a whole. */
function serverErrors(error: unknown, rows: Row[]) {
  if (!(error instanceof ApiError) || !error.body.errors?.length) return null;
  const errors: Record<number, RowErrors> = {};
  let list: ReactNode = null;
  let first: { key: number; cell: Cell } | null = null;
  for (const issue of error.body.errors) {
    const match =
      /^materials\.(\d+)\.(name|percentage|originCountryCode)$/.exec(
        issue.path,
      );
    const row = match ? rows[Number(match[1])] : undefined;
    if (match && row) {
      const cell = match[2] as Cell;
      errors[row.key] = {
        ...errors[row.key],
        [cell]: <ApiText>{issue.message}</ApiText>,
      };
      first ??= { key: row.key, cell };
    } else {
      list ??= <ApiText>{issue.message}</ApiText>;
    }
  }
  return { errors, list, first };
}
