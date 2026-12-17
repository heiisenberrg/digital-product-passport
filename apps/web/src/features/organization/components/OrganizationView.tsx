'use client';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import FormLabel from '@mui/material/FormLabel';
import OutlinedInput from '@mui/material/OutlinedInput';
import Select from '@mui/material/Select';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  type FormEvent,
  type ReactNode,
  useId,
  useMemo,
  useState,
} from 'react';
import { useFocusAfterRender } from '@/components/a11y/useFocusAfterRender';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { ApiText } from '@/components/feedback/ApiText';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { useLeaveWarning } from '@/components/form/useLeaveWarning';
import { PageHeader } from '@/components/layout/PageHeader';
import { DropZone } from '@/components/upload/DropZone';
import { useUploadQueue } from '@/components/upload/useUploadQueue';
import { fileSrc } from '@/features/products/api';
import { useFormats, useLocale, useMessages } from '@/i18n/I18nProvider';
import type { Messages } from '@/i18n/messages';
import { ApiError } from '@/lib/api/client';
import { fileError, IMAGE_RULE, refusalOf } from '@/lib/files/file-rules';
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
type Errors = Partial<Record<Field, ReactNode>>;

/** The API's limits and messages (organization.schemas.ts, files/uploads.ts). */
const NAME_MAX = 120;
const WEBSITE_MAX = 255;
const COLOUR = /^#[0-9A-Fa-f]{6}$/;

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
  const t = useMessages();
  const organization = useOrganization();
  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title={t.common.organization}
        subtitle={
          organization.data ? (
            `${organization.data.name} · ${t.admin.adminOnly}`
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
          aria-label={t.common.loading}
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
              {t.common.retry}
            </Button>
          }
        >
          {t.admin.organization.loadFailed}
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
  const t = useMessages();
  const locale = useLocale();
  const words = t.admin.organization;
  const fmt = useFormats();
  const toast = useToast();
  const update = useUpdateOrganization();
  const upload = useUploadLogo();
  const remove = useRemoveLogo();
  const queue = useUploadQueue();
  const uid = useId();
  const ids = {
    ...(Object.fromEntries(
      FIELDS.map((field) => [field, `${uid}-${field}`]),
    ) as Record<Field, string>),
    logoLabel: `${uid}-logo-label`,
    logoHint: `${uid}-logo-hint`,
    logoChoose: `${uid}-logo-choose`,
    logoRemove: `${uid}-logo-remove`,
    baseUrlLabel: `${uid}-base-url-label`,
  };
  const focus = useFocusAfterRender();
  const [baseline, setBaseline] = useState(() => valuesOf(organization));
  const [values, setValues] = useState(baseline);
  const [errors, setErrors] = useState<Errors>({});
  /** Why the logo last chosen wasn't saved. */
  const [logoError, setLogoError] = useState<ReactNode[]>([]);
  const [announcement, setAnnouncement] = useState('');
  // The saved zone stays choosable even if this browser doesn't list it.
  const zones = useMemo(() => timeZones(baseline.timezone), [baseline]);

  const dirty = FIELDS.some((field) => values[field] !== baseline[field]);
  const logoBusy = queue.active || remove.isPending;
  const logo = organization.logo;
  useLeaveWarning(dirty || queue.active);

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
    const found = errorsOf(values, words);
    if (Object.keys(found).length > 0) return show(found);
    update.mutate(changes(values, baseline), {
      onSuccess: (saved) => {
        const next = valuesOf(saved);
        setBaseline(next);
        setValues(next);
        toast.success(words.saved);
      },
      onError: (error) => {
        const fromServer = fieldErrorsOf(error);
        if (fromServer) show(fromServer);
        else toast.error(error);
      },
    });
  };

  const chooseLogo = async (files: File[]) => {
    const [file, ...others] = files;
    if (!file) return;
    const reasons = others.map((other) => words.oneLogo(other.name));
    const reason = fileError(file, IMAGE_RULE, locale);
    if (reason) reasons.unshift(reason);
    setLogoError(reasons);
    if (reason) return;
    const result = await queue.start([file], (chosen, progress) =>
      upload.mutateAsync({ file: chosen, progress }),
    );
    const [failed] = result.failed;
    if (failed) {
      setLogoError([
        ...reasons,
        refusalOf(file, IMAGE_RULE, failed.error, locale),
      ]);
    } else if (result.uploaded.length > 0) {
      toast.success(words.logoSaved);
      setAnnouncement(words.logoSaved);
    }
  };

  const removeLogo = () => {
    setLogoError([]);
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success(words.logoRemoved);
        setAnnouncement(words.logoRemoved);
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
      aria-label={words.profile}
      onSubmit={submit}
      sx={{
        maxWidth: 880,
        p: { xs: 5, sm: 6 },
        display: 'flex',
        flexDirection: 'column',
        gap: 4.5,
      }}
    >
      <Typography sx={HINT}>{words.intro}</Typography>

      <Box sx={GRID}>
        <FormField id={ids.name} label={t.admin.name} error={errors.name}>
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
        <FormField
          id={ids.website}
          label={words.website}
          error={errors.website}
        >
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
          {words.logo}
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
              borderColor:
                logoError.length > 0 ? 'error.main' : 'dpp.inputBorder',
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
                alt={words.currentLogo}
                sx={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                }}
              />
            ) : (
              <Typography sx={{ ...HINT, fontSize: 12 }}>
                {words.noLogo}
              </Typography>
            )}
          </Box>
          <Stack sx={{ gap: 2, minWidth: 0, flex: '1 1 220px' }}>
            <Typography id={ids.logoHint} sx={HINT}>
              {words.logoHint}
            </Typography>
            {logo && (
              <Typography
                sx={{ ...HINT, fontSize: 12, overflowWrap: 'anywhere' }}
              >
                {logo.name} · {fmt.fileSize(logo.sizeBytes)}
              </Typography>
            )}
            <DropZone
              rule={IMAGE_RULE}
              prompt={logo ? words.dropNew : words.drop}
              choose={words.chooseFile}
              purpose={logo ? words.toReplace : words.forLogo}
              onFiles={(files) => void chooseLogo(files)}
              uploads={queue.rows}
              onCancel={queue.cancel}
              rejections={logoError}
              disabled={remove.isPending}
              chooseId={ids.logoChoose}
              describedBy={ids.logoHint}
            />
            {logo && (
              <Box>
                <Button
                  id={ids.logoRemove}
                  variant="outlined"
                  color="error"
                  disabled={logoBusy}
                  onClick={removeLogo}
                  aria-label={words.removeLogo}
                >
                  {t.common.remove}
                </Button>
              </Box>
            )}
          </Stack>
        </Box>
      </Stack>

      <Box sx={GRID}>
        <FormField
          id={ids.brandColor}
          label={words.brandColour}
          error={errors.brandColor}
          hint={words.brandColourHint}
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
          label={words.timeZone}
          error={errors.timezone}
          hint={words.timeZoneHint}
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
                {fmt.timeZone(zone)}
              </option>
            ))}
          </Select>
        </FormField>
      </Box>

      <Stack sx={{ gap: 1.5, maxWidth: 520 }}>
        <FormLabel component="span" id={ids.baseUrlLabel}>
          {words.baseUrl}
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
          {words.baseUrlHint}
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
        <Typography sx={HINT}>{words.republishHint}</Typography>
        <Button
          type="submit"
          color="inverse"
          loading={update.isPending}
          disabled={!dirty}
        >
          {t.admin.saveChanges}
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

/** The API's own checks and messages, before sending, in the page's language. */
function errorsOf(
  values: Values,
  words: Messages['admin']['organization'],
): Errors {
  const errors: Errors = {};
  if (!values.name.trim()) errors.name = words.enterName;
  const website = values.website.trim();
  if (website && !(/^https?:\/\/\S+$/.test(website) && URL.canParse(website)))
    errors.website = words.websiteFormat;
  const colour = values.brandColor.trim();
  if (colour && !COLOUR.test(colour)) errors.brandColor = words.colourFormat;
  return errors;
}

/** The API's field errors, by field; null when the error isn't about fields. */
function fieldErrorsOf(error: unknown): Errors | null {
  if (!(error instanceof ApiError)) return null;
  const errors: Errors = {};
  for (const issue of error.body.errors ?? []) {
    if (FIELDS.includes(issue.path as Field))
      errors[issue.path as Field] = <ApiText>{issue.message}</ApiText>;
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
