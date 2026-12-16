'use client';

import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import OutlinedInput from '@mui/material/OutlinedInput';
import Select from '@mui/material/Select';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  type ChangeEvent,
  type FormEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useFocusAfterRender } from '@/components/a11y/useFocusAfterRender';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { useLeaveWarning } from '@/components/form/useLeaveWarning';
import { PageHeader } from '@/components/layout/PageHeader';
import { fileSrc } from '@/features/products/api';
import { ApiError } from '@/lib/api/client';
import { formatFileSize } from '@/lib/format/number';
import {
  type Organization,
  type OrganizationInput,
  useOrganization,
  useRemoveLogo,
  useUpdateOrganization,
  useUploadLogo,
} from '../api';
import { OrganizationTabs } from './OrganizationTabs';

const FIELDS = ['name', 'website', 'brandColor', 'timezone'] as const;
type Field = (typeof FIELDS)[number];
type Values = Record<Field, string>;
type Errors = Partial<Record<Field, string>>;

/** The API's limits and messages (organization.schemas.ts, files/uploads.ts). */
const NAME_MAX = 120;
const WEBSITE_MAX = 255;
const COLOUR = /^#[0-9A-Fa-f]{6}$/;
const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const LOGO_MAX_BYTES = 5 * 1024 * 1024;

const HINT = { fontSize: 13, color: 'text.secondary' } as const;
const MONO = 'var(--font-mono), monospace';
const GRID = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
  gap: 4,
} as const;
/** Room for the arrow: the theme's input padding would otherwise run under it. */
const NATIVE_SELECT = {
  '& select.MuiNativeSelect-select': { pr: '32px' },
} as const;

/** The Organization page: the profile public passports show, and the time zone. */
export function OrganizationView() {
  const organization = useOrganization();
  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title="Organization"
        subtitle={
          organization.data ? (
            `${organization.data.name} · visible to administrators only`
          ) : (
            <Skeleton width={280} />
          )
        }
      />
      <OrganizationTabs current="profile" />
      {organization.isPending ? (
        <Card
          role="status"
          aria-busy="true"
          aria-label="Loading"
          sx={{ maxWidth: 880, p: 6, display: 'grid', gap: 4.5 }}
        >
          <Skeleton width={360} />
          <Skeleton variant="rounded" height={70} />
          <Skeleton variant="rounded" height={88} width={300} />
          <Skeleton variant="rounded" height={70} />
        </Card>
      ) : organization.isError ? (
        <Alert
          severity="error"
          sx={{ maxWidth: 880 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => void organization.refetch()}
            >
              Try again
            </Button>
          }
        >
          Couldn’t load the organization.
        </Alert>
      ) : (
        <ProfileForm
          key={organization.data.id}
          organization={organization.data}
        />
      )}
    </Stack>
  );
}

/**
 * Name, website, brand colour and time zone wait for "Save changes"; the logo
 * is saved as soon as it's chosen or removed (the file has to travel anyway).
 */
function ProfileForm({ organization }: { organization: Organization }) {
  const toast = useToast();
  const update = useUpdateOrganization();
  const upload = useUploadLogo();
  const remove = useRemoveLogo();
  const uid = useId();
  const ids = {
    ...(Object.fromEntries(
      FIELDS.map((field) => [field, `${uid}-${field}`]),
    ) as Record<Field, string>),
    logoLabel: `${uid}-logo-label`,
    logoHint: `${uid}-logo-hint`,
    logoError: `${uid}-logo-error`,
    logoChoose: `${uid}-logo-choose`,
    logoRemove: `${uid}-logo-remove`,
    baseUrlLabel: `${uid}-base-url-label`,
  };
  const fileInput = useRef<HTMLInputElement>(null);
  const focus = useFocusAfterRender();
  const [baseline, setBaseline] = useState(() => valuesOf(organization));
  const [values, setValues] = useState(baseline);
  const [errors, setErrors] = useState<Errors>({});
  const [logoError, setLogoError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  // The saved zone stays choosable even if this browser doesn't list it.
  const zones = useMemo(() => timeZones(baseline.timezone), [baseline]);

  const dirty = FIELDS.some((field) => values[field] !== baseline[field]);
  const logoBusy = upload.isPending || remove.isPending;
  const logo = organization.logo;
  useLeaveWarning(dirty || upload.isPending);

  const set = (field: Field) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const show = (found: Errors) => {
    setErrors(found);
    const first = FIELDS.find((field) => found[field]);
    if (first) focus(ids[first]);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = errorsOf(values);
    if (Object.keys(found).length > 0) return show(found);
    update.mutate(changes(values, baseline), {
      onSuccess: (saved) => {
        const next = valuesOf(saved);
        setBaseline(next);
        setValues(next);
        toast.success('Changes saved.');
      },
      onError: (error) => {
        const fromServer = fieldErrorsOf(error);
        if (fromServer) show(fromServer);
        else toast.error(error);
      },
    });
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared, so choosing the same file again still counts as a change.
    event.target.value = '';
    if (!file) return;
    const reason = logoFileError(file);
    setLogoError(reason);
    if (reason) return;
    upload.mutate(file, {
      onSuccess: () => {
        toast.success('Logo saved.');
        setAnnouncement('Logo saved.');
      },
      onError: (error) => setLogoError(uploadError(file, error)),
      // The button was disabled during the upload, which dropped focus.
      onSettled: () => focus(ids.logoChoose),
    });
  };

  const removeLogo = () => {
    setLogoError(null);
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success('Logo removed.');
        setAnnouncement('Logo removed.');
        focus(ids.logoChoose);
      },
      onError: (error) => {
        toast.error(error);
        focus(ids.logoRemove);
      },
    });
  };

  const colourShown = COLOUR.test(values.brandColor.trim())
    ? values.brandColor.trim()
    : null;

  return (
    <Card
      component="form"
      noValidate
      aria-label="Profile"
      onSubmit={submit}
      sx={{
        maxWidth: 880,
        p: { xs: 5, sm: 6 },
        display: 'flex',
        flexDirection: 'column',
        gap: 4.5,
      }}
    >
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={onPick}
      />
      <Typography sx={HINT}>
        Name, logo, website and brand colour appear on public passports.
      </Typography>

      <Box sx={GRID}>
        <FormField id={ids.name} label="Name" error={errors.name}>
          <OutlinedInput
            id={ids.name}
            value={values.name}
            onChange={(event) => set('name')(event.target.value)}
            autoComplete="organization"
            inputProps={{
              maxLength: NAME_MAX,
              'aria-describedby': describedBy(ids.name, errors.name),
            }}
          />
        </FormField>
        <FormField id={ids.website} label="Website" error={errors.website}>
          <OutlinedInput
            id={ids.website}
            type="url"
            value={values.website}
            onChange={(event) => set('website')(event.target.value)}
            placeholder="https://nordvik.example"
            autoComplete="url"
            inputProps={{
              maxLength: WEBSITE_MAX,
              'aria-describedby': describedBy(ids.website, errors.website),
            }}
          />
        </FormField>
      </Box>

      <Stack role="group" aria-labelledby={ids.logoLabel} sx={{ gap: 1.5 }}>
        <FormLabel component="span" id={ids.logoLabel}>
          Logo
        </FormLabel>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <Box
            sx={{
              width: 160,
              height: 88,
              flex: 'none',
              borderRadius: '10px',
              border: '1px dashed',
              borderColor: logoError ? 'error.main' : 'dpp.inputBorder',
              bgcolor: 'dpp.surfaceMuted',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              p: 2,
            }}
          >
            {logo ? (
              <Box
                component="img"
                src={fileSrc(logo.url)}
                alt="Current logo"
                sx={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                }}
              />
            ) : (
              <Typography sx={{ ...HINT, fontSize: 12 }}>No logo</Typography>
            )}
          </Box>
          <Stack sx={{ gap: 2, minWidth: 0, flex: '1 1 220px' }}>
            <Typography id={ids.logoHint} sx={HINT}>
              JPEG, PNG or WebP up to 5 MB. Saved as soon as you choose it.
            </Typography>
            {logo && (
              <Typography
                sx={{ ...HINT, fontSize: 12, overflowWrap: 'anywhere' }}
              >
                {logo.name} · {formatFileSize(logo.sizeBytes)}
              </Typography>
            )}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              <Button
                id={ids.logoChoose}
                variant="outlined"
                color="inherit"
                disabled={logoBusy}
                onClick={() => fileInput.current?.click()}
                aria-describedby={
                  [logoError && ids.logoError, ids.logoHint]
                    .filter(Boolean)
                    .join(' ') || undefined
                }
              >
                {upload.isPending
                  ? 'Uploading…'
                  : logo
                    ? 'Replace'
                    : 'Choose image'}
              </Button>
              {logo && (
                <Button
                  id={ids.logoRemove}
                  variant="outlined"
                  color="error"
                  disabled={logoBusy}
                  onClick={removeLogo}
                  aria-label="Remove logo"
                >
                  Remove
                </Button>
              )}
            </Box>
          </Stack>
        </Box>
        {logoError && (
          <FormHelperText
            id={ids.logoError}
            error
            role="alert"
            sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mx: 0 }}
          >
            <ErrorOutlineOutlined sx={{ fontSize: 16 }} />
            {logoError}
          </FormHelperText>
        )}
      </Stack>

      <Box sx={GRID}>
        <FormField
          id={ids.brandColor}
          label="Brand colour"
          error={errors.brandColor}
          hint="Used on public passports"
        >
          <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'center' }}>
            <Box
              aria-hidden
              sx={{
                width: 44,
                height: 44,
                flex: 'none',
                borderRadius: '8px',
                ...(colourShown
                  ? { bgcolor: colourShown }
                  : { border: '1px dashed', borderColor: 'dpp.inputBorder' }),
              }}
            />
            <OutlinedInput
              id={ids.brandColor}
              value={values.brandColor}
              onChange={(event) => set('brandColor')(event.target.value)}
              placeholder="#2F3281"
              fullWidth
              sx={{ '& input': { fontFamily: MONO } }}
              inputProps={{
                maxLength: 7,
                spellCheck: false,
                'aria-describedby': describedBy(
                  ids.brandColor,
                  errors.brandColor,
                  true,
                ),
              }}
            />
          </Box>
        </FormField>
        <FormField
          id={ids.timezone}
          label="Time zone"
          error={errors.timezone}
          hint="Analytics days start at midnight in this time zone"
        >
          <Select
            native
            value={values.timezone}
            onChange={(event) => set('timezone')(event.target.value)}
            input={<OutlinedInput />}
            sx={NATIVE_SELECT}
            inputProps={{
              id: ids.timezone,
              'aria-describedby': describedBy(
                ids.timezone,
                errors.timezone,
                true,
              ),
            }}
          >
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replaceAll('_', ' ')}
              </option>
            ))}
          </Select>
        </FormField>
      </Box>

      <Stack sx={{ gap: 1.5, maxWidth: 520 }}>
        <FormLabel component="span" id={ids.baseUrlLabel}>
          Public base URL
        </FormLabel>
        <Box
          role="note"
          aria-labelledby={ids.baseUrlLabel}
          sx={{
            minHeight: 44,
            px: 3,
            py: 2.5,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: '8px',
            bgcolor: 'dpp.surfaceMuted',
            color: 'dpp.textBody',
            fontFamily: MONO,
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            overflowWrap: 'anywhere',
          }}
        >
          {organization.publicBaseUrl}
        </Box>
        <Typography sx={{ ...HINT, fontSize: 12 }}>
          Set by the deployment
        </Typography>
      </Stack>

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 3,
        }}
      >
        <Typography sx={HINT}>
          Published passports show saved changes when they’re published again.
        </Typography>
        <Button
          type="submit"
          color="inverse"
          loading={update.isPending}
          disabled={!dirty}
        >
          Save changes
        </Button>
      </Box>

      <Box aria-live="polite" sx={visuallyHidden}>
        {announcement}
      </Box>
    </Card>
  );
}

function valuesOf(organization: Organization): Values {
  return {
    name: organization.name,
    website: organization.website ?? '',
    brandColor: organization.brandColor ?? '',
    timezone: organization.timezone,
  };
}

/** Only what changed travels: the API leaves the rest alone. */
function changes(values: Values, baseline: Values): OrganizationInput {
  const body: OrganizationInput = {};
  if (values.name !== baseline.name) body.name = values.name;
  if (values.website !== baseline.website) body.website = values.website;
  if (values.brandColor !== baseline.brandColor)
    body.brandColor = values.brandColor;
  if (values.timezone !== baseline.timezone) body.timezone = values.timezone;
  return body;
}

/** The API's own checks and messages, before sending. */
function errorsOf(values: Values): Errors {
  const errors: Errors = {};
  if (!values.name.trim()) errors.name = 'Enter the organization’s name.';
  const website = values.website.trim();
  if (website && !(/^https?:\/\/\S+$/.test(website) && URL.canParse(website)))
    errors.website = 'Use a web address like https://nordvik.example.';
  const colour = values.brandColor.trim();
  if (colour && !COLOUR.test(colour))
    errors.brandColor = 'Use a colour like #2F3281.';
  return errors;
}

/** The API's field errors, by field; null when the error isn't about fields. */
function fieldErrorsOf(error: unknown): Errors | null {
  if (!(error instanceof ApiError)) return null;
  const errors: Errors = {};
  for (const issue of error.body.errors ?? []) {
    if (FIELDS.includes(issue.path as Field))
      errors[issue.path as Field] = issue.message;
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

/** This browser's IANA zones, with UTC and the saved one, alphabetically. */
function timeZones(saved: string): string[] {
  const zones = new Set(Intl.supportedValuesOf('timeZone'));
  zones.add('UTC');
  zones.add(saved);
  return [...zones].sort((a, b) => a.localeCompare(b));
}

/** Why a chosen file can't be the logo, in the API's words, or null. */
function logoFileError(file: File): string | null {
  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    return `${file.name}: SVG isn’t accepted.`;
  }
  const accepted =
    LOGO_TYPES.includes(file.type) ||
    (file.type === '' && /\.(jpe?g|png|webp)$/i.test(file.name));
  if (!accepted) {
    return `${file.name}: only JPEG, PNG or WebP images are accepted.`;
  }
  if (file.size > LOGO_MAX_BYTES) {
    return `${file.name} is ${formatFileSize(file.size)}; images can be up to 5 MB.`;
  }
  return null;
}

/** Why the API refused the file; a 415 is a file that only looks like an image. */
function uploadError(file: File, error: unknown): string {
  if (!(error instanceof ApiError)) {
    return `${file.name}: it couldn’t be uploaded.`;
  }
  if (error.status === 415) {
    return `${file.name}: only JPEG, PNG or WebP images are accepted.`;
  }
  if (error.status === 413) {
    return `${file.name} is ${formatFileSize(file.size)}; images can be up to 5 MB.`;
  }
  return `${file.name}: ${error.fieldError('file') ?? error.message}`;
}
