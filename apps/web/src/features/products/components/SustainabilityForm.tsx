'use client';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import InputAdornment from '@mui/material/InputAdornment';
import OutlinedInput from '@mui/material/OutlinedInput';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type FormEvent, useId, useState } from 'react';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { useLeaveWarning } from '@/components/form/useLeaveWarning';
import { ApiError } from '@/lib/api/client';
import {
  formatNumber,
  hasAtMostDecimals,
  parseDecimal,
} from '@/lib/format/number';
import {
  type Product,
  type SaveSustainabilityRequest,
  type Sustainability,
  useSaveSustainability,
  useSustainability,
} from '../api';
import { NeededToPublish } from './NeededToPublish';

type Figure =
  | 'carbonFootprintKgCo2e'
  | 'waterConsumptionLiters'
  | 'recycledContentPct'
  | 'repairabilityScore';
type Field = Figure | 'isRecyclable';
/** Text as typed; '' is "not entered". */
type Values = Record<Figure, string> & { isRecyclable: '' | 'yes' | 'no' };
type Errors = Partial<Record<Field, string>>;

/** The four figures, their units and the API's limits and messages. */
const FIGURES: {
  field: Figure;
  label: string;
  short: string;
  unit: string;
  places: number;
  max: number;
  range: string;
  hint?: string;
}[] = [
  {
    field: 'carbonFootprintKgCo2e',
    label: 'Carbon footprint',
    short: 'Carbon footprint',
    unit: 'kg CO₂e',
    places: 2,
    max: 99_999_999.99,
    range: 'Use a number from 0 to 99,999,999.99.',
  },
  {
    field: 'waterConsumptionLiters',
    label: 'Water consumption',
    short: 'Water consumption',
    unit: 'litres',
    places: 2,
    max: 9_999_999_999.99,
    range: 'Use a number from 0 to 9,999,999,999.99.',
  },
  {
    field: 'recycledContentPct',
    label: 'Recycled material',
    short: 'Recycled material',
    unit: '%',
    places: 2,
    max: 100,
    range: 'Use a percentage from 0 to 100.',
  },
  {
    field: 'repairabilityScore',
    label: 'Repairability score',
    short: 'Repairability',
    unit: '/ 10',
    places: 1,
    max: 10,
    range: 'Use a score from 0 to 10.',
    hint: '0–10, one decimal',
  },
];

/** The Sustainability tab: the saved figures, then the form. */
export function SustainabilitySection({ product }: { product: Product }) {
  const figures = useSustainability(product.id);
  if (figures.isPending) {
    return (
      <Card
        role="status"
        aria-busy="true"
        aria-label="Loading"
        sx={{ p: 6, display: 'flex', flexDirection: 'column', gap: 4 }}
      >
        <Skeleton variant="rounded" width={160} height={18} />
        {[0, 1].map((line) => (
          <Skeleton key={line} variant="rounded" height={44} />
        ))}
      </Card>
    );
  }
  if (figures.isError) {
    return (
      <Alert
        severity="error"
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => void figures.refetch()}
          >
            Try again
          </Button>
        }
      >
        Couldn’t load the sustainability figures.
      </Alert>
    );
  }
  return <SustainabilityForm product={product} saved={figures.data} />;
}

function SustainabilityForm({
  product,
  saved,
}: {
  product: Product;
  saved: Sustainability;
}) {
  const toast = useToast();
  const save = useSaveSustainability(product.id);
  const uid = useId();
  const idOf = (field: Field) => `${uid}-${field}`;
  const [current, setCurrent] = useState(saved);
  const [baseline, setBaseline] = useState(() => valuesOf(saved));
  const [values, setValues] = useState(baseline);
  const [errors, setErrors] = useState<Errors>({});
  const dirty = (Object.keys(values) as Field[]).some(
    (field) => values[field] !== baseline[field],
  );
  useLeaveWarning(dirty);

  const nothingSaved = Object.values(current).every((value) => value === null);

  const set = (field: Field, value: string) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const show = (found: Errors) => {
    setErrors(found);
    const order: Field[] = [...FIGURES.map((f) => f.field), 'isRecyclable'];
    const first = order.find((field) => found[field]);
    if (!first) return;
    // The radio group's first option, or the figure's input.
    const target =
      first === 'isRecyclable'
        ? document.querySelector<HTMLInputElement>(
            `#${CSS.escape(idOf(first))} input`,
          )
        : document.getElementById(idOf(first));
    requestAnimationFrame(() => target?.focus());
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validate(values);
    if (Object.keys(found).length > 0) return show(found);
    save.mutate(bodyOf(values), {
      onSuccess: (figures) => {
        const next = valuesOf(figures);
        setCurrent(figures);
        setBaseline(next);
        setValues(next);
        toast.success('Changes saved.');
      },
      onError: (error) => {
        const fromServer = serverErrors(error);
        if (fromServer) show(fromServer);
        else toast.error(error);
      },
    });
  };

  return (
    <Box
      component="form"
      noValidate
      onSubmit={submit}
      sx={{ display: 'flex', flexDirection: 'column', gap: 5 }}
    >
      {nothingSaved && (
        <Alert severity="warning">
          No sustainability data yet. All five fields are needed to publish.
        </Alert>
      )}

      <Card
        component="section"
        sx={{ p: 6, display: 'flex', flexDirection: 'column', gap: 4.5 }}
      >
        <Stack sx={{ gap: 1 }}>
          <Typography variant="h3" component="h2">
            Sustainability
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Five fields, all needed to publish. Shown as cards on the passport.
          </Typography>
        </Stack>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 4,
          }}
        >
          {FIGURES.map((figure) => {
            const id = idOf(figure.field);
            const error = errors[figure.field];
            return (
              <FormField
                key={figure.field}
                id={id}
                label={<NeededToPublish>{figure.label}</NeededToPublish>}
                error={error}
                hint={figure.hint}
              >
                <OutlinedInput
                  id={id}
                  value={values[figure.field]}
                  onChange={(event) => set(figure.field, event.target.value)}
                  endAdornment={
                    <InputAdornment position="end">
                      {figure.unit}
                    </InputAdornment>
                  }
                  inputProps={{
                    inputMode: 'decimal',
                    'aria-describedby': describedBy(id, error, figure.hint),
                  }}
                />
              </FormField>
            );
          })}
        </Box>
        <FormControl
          component="fieldset"
          error={Boolean(errors.isRecyclable)}
          sx={{ gap: 1 }}
        >
          <FormLabel component="legend" sx={{ mb: 1 }}>
            <NeededToPublish>Recyclable</NeededToPublish>
          </FormLabel>
          <RadioGroup
            row
            id={idOf('isRecyclable')}
            value={values.isRecyclable}
            onChange={(event) => set('isRecyclable', event.target.value)}
            aria-describedby={
              errors.isRecyclable ? `${idOf('isRecyclable')}-error` : undefined
            }
            sx={{ gap: 4 }}
          >
            <FormControlLabel value="yes" control={<Radio />} label="Yes" />
            <FormControlLabel value="no" control={<Radio />} label="No" />
          </RadioGroup>
          {errors.isRecyclable && (
            <FormHelperText id={`${idOf('isRecyclable')}-error`}>
              {errors.isRecyclable}
            </FormHelperText>
          )}
        </FormControl>
      </Card>

      {!nothingSaved && <PassportCards figures={current} />}

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: 3,
        }}
      >
        {product.status === 'PUBLISHED' && (
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Saved changes go live when you publish again.
          </Typography>
        )}
        <Button
          type="submit"
          color="inverse"
          loading={save.isPending}
          disabled={!dirty}
        >
          Save changes
        </Button>
      </Box>
    </Box>
  );
}

/** The saved figures as the passport will show them, one card each. */
function PassportCards({ figures }: { figures: Sustainability }) {
  const titleId = useId();
  const cards = [
    ...FIGURES.map((figure) => {
      const value = figures[figure.field];
      return {
        label: figure.short,
        value:
          value === null ? null : figure.unit === '%' ? (
            `${formatNumber(value)}%`
          ) : (
            <>
              {formatNumber(value)}{' '}
              <Box
                component="span"
                sx={{ fontSize: 13, fontWeight: 500, color: 'text.secondary' }}
              >
                {figure.unit}
              </Box>
            </>
          ),
      };
    }),
    {
      label: 'Recyclable',
      value:
        figures.isRecyclable === null
          ? null
          : figures.isRecyclable
            ? 'Yes'
            : 'No',
    },
  ];
  return (
    <Card
      component="section"
      aria-labelledby={titleId}
      sx={{ p: 6, display: 'flex', flexDirection: 'column', gap: 4 }}
    >
      <Typography
        id={titleId}
        component="h2"
        sx={{ fontSize: 15, fontWeight: 600 }}
      >
        How it appears on the passport
      </Typography>
      <Box
        component="dl"
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 3,
        }}
      >
        {cards.map((card) => (
          <Box
            key={card.label}
            sx={{
              p: 4,
              border: 1,
              borderColor: 'divider',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
            }}
          >
            <Box component="dt" sx={{ fontSize: 12, color: 'text.secondary' }}>
              {card.label}
            </Box>
            <Box component="dd" sx={{ m: 0, fontSize: 20, fontWeight: 600 }}>
              {card.value ?? (
                <Box
                  component="span"
                  sx={{
                    fontSize: 14,
                    fontWeight: 500,
                    color: 'text.secondary',
                  }}
                >
                  Not set
                </Box>
              )}
            </Box>
          </Box>
        ))}
      </Box>
    </Card>
  );
}

function valuesOf(figures: Sustainability): Values {
  const text = (value: number | null) => (value === null ? '' : String(value));
  return {
    carbonFootprintKgCo2e: text(figures.carbonFootprintKgCo2e),
    waterConsumptionLiters: text(figures.waterConsumptionLiters),
    recycledContentPct: text(figures.recycledContentPct),
    repairabilityScore: text(figures.repairabilityScore),
    isRecyclable:
      figures.isRecyclable === null ? '' : figures.isRecyclable ? 'yes' : 'no',
  };
}

function bodyOf(values: Values): SaveSustainabilityRequest {
  return {
    carbonFootprintKgCo2e: parseDecimal(values.carbonFootprintKgCo2e),
    waterConsumptionLiters: parseDecimal(values.waterConsumptionLiters),
    recycledContentPct: parseDecimal(values.recycledContentPct),
    repairabilityScore: parseDecimal(values.repairabilityScore),
    isRecyclable:
      values.isRecyclable === '' ? null : values.isRecyclable === 'yes',
  };
}

/** The API's own messages. A blank figure is fine: a draft can be unfinished. */
function validate(values: Values): Errors {
  const errors: Errors = {};
  for (const figure of FIGURES) {
    const value = parseDecimal(values[figure.field]);
    if (value === null) continue;
    if (Number.isNaN(value)) errors[figure.field] = 'Enter a number.';
    else if (value < 0 || value > figure.max)
      errors[figure.field] = figure.range;
    else if (!hasAtMostDecimals(value, figure.places)) {
      errors[figure.field] =
        figure.places === 1
          ? 'Use one decimal at most, like 8.4.'
          : 'Use at most two decimals.';
    }
  }
  return errors;
}

function serverErrors(error: unknown): Errors | null {
  if (!(error instanceof ApiError)) return null;
  const fields = new Set<string>([
    ...FIGURES.map((f) => f.field),
    'isRecyclable',
  ]);
  const errors: Errors = {};
  for (const issue of error.body.errors ?? []) {
    if (fields.has(issue.path)) errors[issue.path as Field] = issue.message;
  }
  return Object.keys(errors).length > 0 ? errors : null;
}
