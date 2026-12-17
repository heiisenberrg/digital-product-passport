import BuildOutlined from '@mui/icons-material/BuildOutlined';
import Co2Outlined from '@mui/icons-material/Co2Outlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import RecyclingOutlined from '@mui/icons-material/RecyclingOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import WaterDropOutlined from '@mui/icons-material/WaterDropOutlined';
import Box from '@mui/material/Box';
import type { ReactNode } from 'react';
import { LanguageSwitch } from '@/components/layout/LanguageSwitch';
import { CountUp } from '@/components/motion/CountUp';
import { DrawnTick } from '@/components/motion/DrawnTick';
import { FILLS_ON_REVEAL, pulseRing } from '@/components/motion/motion';
import { Reveal } from '@/components/motion/Reveal';
import { formatsFor } from '@/i18n/format';
import type { Locale } from '@/i18n/locale';
import { messagesFor } from '@/i18n/messages';
import type { components } from '@/lib/api/schema';
import { PdfButton } from './PdfButton';

export type PublicPassport = components['schemas']['PublicPassport'];
type PassportOrganization = components['schemas']['PassportOrganization'];
type PassportFile = components['schemas']['PassportFile'];

/** The design's default accent, when the organization has no brand colour. */
const DEFAULT_ACCENT = '#2F3281';
const MONO = 'var(--font-mono), "IBM Plex Mono", ui-monospace, monospace';

/** A file URL from the API, as the browser loads it: through this app's /api. */
const src = (url: string) => `/api${url}`;

/**
 * A product passport as consumers see it: the issuer's header, the product,
 * its materials, certifications, sustainability figures, documents, gallery
 * and the passport's own record. The public page shows a published version;
 * the editor's Preview tab shows the saved changes in the same layout.
 *
 * The layout adapts to the space it's given (wrapping rows and auto-fit
 * grids, no media queries), so the preview's 390px frame shows the phone
 * layout. Optional parts with nothing in them are left out, with their links.
 * `exportPdf` adds the header's PDF button: only on the public page, which
 * shows the live version the PDF is made from. `languageSwitch` adds the
 * EN | IT switch beside it, on the public page too.
 *
 * Its words, dates and numbers are in `locale`, a prop rather than a hook:
 * the public page renders this on the server, in the language of the
 * visitor's cookie. The brand's own data stays as it was typed.
 *
 * The public page moves as it opens (`animate`): the tick draws, sections
 * rise in, figures count. Inside the app, where the same passport is opened
 * again and again (the Preview tab, a past version), it stays still.
 */
export function PassportView({
  passport,
  locale = 'en',
  exportPdf = false,
  languageSwitch = false,
  animate = true,
}: {
  passport: PublicPassport;
  locale?: Locale;
  exportPdf?: boolean;
  languageSwitch?: boolean;
  animate?: boolean;
}) {
  const t = messagesFor(locale);
  const fmt = formatsFor(locale);
  const { organization, product, preview } = passport;
  const accent = validHex(organization.brandColor) ?? DEFAULT_ACCENT;
  const failed =
    !preview && passport.passport?.verification?.verified === false;

  const sections = [
    { id: 'info', label: t.passport.information, show: true },
    {
      id: 'materials',
      label: t.common.materials,
      show: passport.materials.length > 0,
    },
    {
      id: 'certs',
      label: t.common.certifications,
      show: passport.certifications.length > 0,
    },
    { id: 'sust', label: t.common.sustainability, show: true },
    {
      id: 'docs',
      label: t.common.documents,
      show: passport.documents.length > 0,
    },
    {
      id: 'gallery',
      label: t.passport.gallery,
      show: passport.gallery.length > 0,
    },
    { id: 'pp', label: t.common.passport, show: true },
  ].filter((section) => section.show);

  return (
    <Box
      sx={{
        minHeight: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.default',
        color: 'text.primary',
      }}
    >
      <PassportHeader
        organization={organization}
        pdfOf={exportPdf ? passport.passport?.publicId : undefined}
        locale={locale}
        languageSwitch={languageSwitch}
      />
      <Box
        component="main"
        sx={{
          width: '100%',
          maxWidth: 1120,
          mx: 'auto',
          boxSizing: 'border-box',
          p: '32px 24px 56px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {failed && (
          <Box
            role="alert"
            sx={{
              display: 'flex',
              gap: 3,
              alignItems: 'flex-start',
              p: '16px 18px',
              borderRadius: '12px',
              bgcolor: 'dpp.errorTint',
              border: 1,
              borderColor: 'dpp.errorBorder',
              color: 'dpp.errorStrong',
              fontSize: 15,
              lineHeight: '22px',
            }}
          >
            <ErrorOutlineOutlined aria-hidden sx={{ fontSize: 22 }} />
            <span>
              <strong>{t.passport.mismatch}</strong>{' '}
              {t.passport.mismatchAdvice(organization.name)}
            </span>
          </Box>
        )}

        <Hero
          passport={passport}
          accent={accent}
          failed={failed}
          locale={locale}
          animate={animate}
        />

        <Box
          component="nav"
          aria-label={t.passport.onThisPage}
          sx={{ display: 'flex', gap: 2, overflowX: 'auto', mt: -4, pb: 0.5 }}
        >
          {sections.map((section) => (
            <Box
              key={section.id}
              component="a"
              href={`#${section.id}`}
              sx={{
                flex: 'none',
                p: '10px 14px',
                borderRadius: '999px',
                bgcolor: 'background.paper',
                border: 1,
                borderColor: 'divider',
                fontSize: 14,
                fontWeight: 500,
                color: 'text.primary',
                textDecoration: 'none',
                '&:hover': { borderColor: 'dpp.inputBorder' },
              }}
            >
              {section.label}
            </Box>
          ))}
        </Box>

        <Section
          id="info"
          title={t.passport.productInformation}
          animate={animate}
        >
          <Box
            sx={{ ...CARD, p: 6, display: 'flex', flexWrap: 'wrap', gap: 7 }}
          >
            <Box
              component="p"
              sx={{
                flex: '2 1 360px',
                m: 0,
                fontSize: 16,
                lineHeight: '26px',
                color: product.description ? 'dpp.textBody' : 'text.secondary',
                whiteSpace: 'pre-line',
              }}
            >
              {product.description ?? t.passport.noDescription}
            </Box>
            <Box
              component="dl"
              sx={{
                flex: '1 1 240px',
                m: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 3.5,
                fontSize: 15,
                '& > div': {
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 3,
                  pb: 3,
                  borderBottom: 1,
                  borderColor: 'dpp.separator',
                },
                '& > div:last-of-type': { pb: 0, borderBottom: 0 },
                '& dt': { color: 'text.secondary' },
                '& dd': { m: 0, fontWeight: 500, textAlign: 'right' },
              }}
            >
              <div>
                <dt>{t.passport.category}</dt>
                <dd>{product.category}</dd>
              </div>
              <div>
                <dt>{t.passport.productionDate}</dt>
                <dd>
                  {product.productionDate
                    ? fmt.longDay(product.productionDate)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>{t.common.countryOfOrigin}</dt>
                <dd>
                  {product.originCountry
                    ? fmt.country(product.originCountry)
                    : '—'}
                </dd>
              </div>
            </Box>
          </Box>
        </Section>

        {passport.materials.length > 0 && (
          <Section id="materials" title={t.common.materials} animate={animate}>
            <Materials
              materials={passport.materials}
              accent={accent}
              locale={locale}
            />
          </Section>
        )}

        {passport.certifications.length > 0 && (
          <Section id="certs" title={t.common.certifications} animate={animate}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 4,
              }}
            >
              {passport.certifications.map((certification) => (
                <Certification
                  key={certification.file.url}
                  certification={certification}
                  locale={locale}
                />
              ))}
            </Box>
          </Section>
        )}

        <Section id="sust" title={t.common.sustainability} animate={animate}>
          <Sustainability
            figures={passport.sustainability}
            accent={accent}
            locale={locale}
            animate={animate}
          />
        </Section>

        {passport.documents.length > 0 && (
          <Section id="docs" title={t.common.documents} animate={animate}>
            <Box
              component="ul"
              sx={{
                ...CARD,
                m: 0,
                p: 0,
                listStyle: 'none',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {passport.documents.map((document) => (
                <Box
                  component="li"
                  key={document.kind}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 3.5,
                    p: '16px 20px',
                    borderBottom: 1,
                    borderColor: 'dpp.separator',
                    '&:last-of-type': { borderBottom: 0 },
                  }}
                >
                  <PictureAsPdfOutlined
                    aria-hidden
                    sx={{ fontSize: 24, color: 'text.secondary' }}
                  />
                  <Box
                    sx={{
                      flex: '1 1 160px',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <Box
                      component="span"
                      sx={{ fontSize: 15, fontWeight: 600 }}
                    >
                      {document.title}
                    </Box>
                    <Box
                      component="span"
                      sx={{ fontSize: 13, color: 'text.secondary' }}
                    >
                      PDF · {fmt.fileSize(document.file.sizeBytes)}
                    </Box>
                  </Box>
                  <DownloadLink
                    file={document.file}
                    what={document.title}
                    locale={locale}
                  >
                    {t.common.download}
                  </DownloadLink>
                </Box>
              ))}
            </Box>
          </Section>
        )}

        {passport.gallery.length > 0 && (
          <Section id="gallery" title={t.passport.gallery} animate={animate}>
            <Box
              component="ul"
              sx={{
                m: 0,
                p: 0,
                listStyle: 'none',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                gap: 3,
              }}
            >
              {passport.gallery.map((image) => (
                <li key={image.url}>
                  <Box
                    component="img"
                    src={src(image.url)}
                    alt={image.altText ?? ''}
                    loading="lazy"
                    sx={{
                      display: 'block',
                      width: '100%',
                      aspectRatio: '1 / 1',
                      objectFit: 'cover',
                      borderRadius: '10px',
                      bgcolor: 'dpp.neutral',
                    }}
                  />
                </li>
              ))}
            </Box>
          </Section>
        )}

        <Section
          id="pp"
          title={t.passport.passportInformation}
          animate={animate}
        >
          <PassportRecord
            passport={passport}
            accent={accent}
            failed={failed}
            locale={locale}
          />
        </Section>
      </Box>
      <Box sx={{ flex: 1 }} />
      <PassportFooter
        organization={organization}
        year={
          passport.passport
            ? Number(passport.passport.createdOn.slice(0, 4))
            : null
        }
        locale={locale}
      />
    </Box>
  );
}

const CARD = {
  bgcolor: 'background.paper',
  border: 1,
  borderColor: 'divider',
  borderRadius: '12px',
} as const;

/** The small grey label above a value: "SKU", "Issued", "Passport ID". */
const LABEL = { fontSize: 12, color: 'text.secondary', mb: 1 } as const;

function Section({
  id,
  title,
  animate,
  children,
}: {
  id: string;
  title: string;
  animate: boolean;
  children: ReactNode;
}) {
  const headingId = `${id}-h`;
  const section = (
    <Box
      component="section"
      id={id}
      aria-labelledby={headingId}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        scrollMarginTop: '24px',
      }}
    >
      <Box
        component="h2"
        id={headingId}
        sx={{
          m: 0,
          fontSize: 22,
          lineHeight: '30px',
          fontWeight: 600,
          letterSpacing: '-0.01em',
        }}
      >
        {title}
      </Box>
      {children}
    </Box>
  );
  // Each section fades and rises in the first time it scrolls into view;
  // without a Reveal around it, its bars are simply full.
  return animate ? <Reveal>{section}</Reveal> : section;
}

/**
 * The issuer's logo (or its name) and "Digital Product Passport". Without an
 * organization (a passport that doesn't exist), only the latter. With
 * `pdfOf`, the passport's PDF button sits at the other end, and with
 * `languageSwitch` the EN | IT switch, left of it.
 */
export function PassportHeader({
  organization,
  pdfOf,
  locale,
  languageSwitch = false,
}: {
  organization: PassportOrganization | null;
  /** The public ID of the live passport whose PDF to offer. */
  pdfOf?: string;
  locale: Locale;
  /** On the public pages; not in the editor's preview, which has the sidebar's. */
  languageSwitch?: boolean;
}) {
  const t = messagesFor(locale);
  return (
    <Box
      component="header"
      sx={{
        bgcolor: 'background.paper',
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Box
        sx={{
          maxWidth: 1120,
          mx: 'auto',
          p: '14px 24px',
          display: 'flex',
          alignItems: 'center',
          gap: 3.5,
          flexWrap: 'wrap',
        }}
      >
        {organization?.logo ? (
          <Box
            component="img"
            src={src(organization.logo.url)}
            alt={organization.name}
            sx={{
              display: 'block',
              height: 32,
              maxWidth: 160,
              objectFit: 'contain',
            }}
          />
        ) : (
          organization && (
            <Box
              component="span"
              sx={{
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
              }}
            >
              {organization.name}
            </Box>
          )
        )}
        {organization && (
          <Box
            aria-hidden
            sx={{ width: '1px', height: 24, bgcolor: 'divider' }}
          />
        )}
        <Box component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
          {t.common.digitalProductPassport}
        </Box>
        {(languageSwitch || pdfOf) && (
          <Box
            sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 2.5 }}
          >
            {languageSwitch && <LanguageSwitch variant="surface" />}
            {pdfOf && (
              <PdfButton
                publicId={pdfOf}
                icon={<DownloadOutlined />}
                sx={{ px: 3.5, fontWeight: 600, bgcolor: 'background.paper' }}
              >
                PDF
              </PdfButton>
            )}
          </Box>
        )}
      </Box>
    </Box>
  );
}

const BADGE = {
  alignSelf: 'flex-start',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 2,
  py: '6px',
  borderRadius: '999px',
  fontSize: 14,
  fontWeight: 600,
} as const;

function Hero({
  passport,
  accent,
  failed,
  locale,
  animate,
}: {
  passport: PublicPassport;
  accent: string;
  failed: boolean;
  locale: Locale;
  animate: boolean;
}) {
  const t = messagesFor(locale);
  const { product, coverImage, organization, preview } = passport;
  const rgb = hexToRgb(accent);
  const verified = !preview && !failed && passport.passport !== null;
  return (
    <Box
      component="section"
      aria-labelledby="pname"
      sx={{
        ...CARD,
        p: 6,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 8,
        alignItems: 'center',
        backgroundImage: `radial-gradient(circle at 12% 20%, rgba(${rgb}, 0.16), rgba(${rgb}, 0) 50%)`,
      }}
    >
      {coverImage ? (
        <Box
          component="img"
          src={src(coverImage.url)}
          alt={coverImage.altText ?? ''}
          sx={{
            flex: '1 1 320px',
            minWidth: 0,
            width: '100%',
            aspectRatio: '4 / 3',
            objectFit: 'cover',
            borderRadius: '10px',
            bgcolor: 'dpp.neutral',
          }}
        />
      ) : (
        <Box
          sx={{
            flex: '1 1 320px',
            aspectRatio: '4 / 3',
            borderRadius: '10px',
            border: '1.5px dashed',
            borderColor: 'dpp.inputBorder',
            color: 'text.secondary',
            fontSize: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {t.passport.noCoverImage}
        </Box>
      )}
      <Box
        sx={{
          flex: '1 1 320px',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 4.5,
        }}
      >
        {preview && (
          <Box
            component="span"
            sx={{
              ...BADGE,
              px: 3,
              border: '1px dashed',
              borderColor: 'dpp.inputBorder',
              color: 'dpp.textBody',
            }}
          >
            <VisibilityOutlined aria-hidden sx={{ fontSize: 18 }} />
            {t.common.preview}
          </Box>
        )}
        {verified && (
          <Box
            component="span"
            sx={{ ...BADGE, p: '6px 12px 6px 8px', bgcolor: 'dpp.neutral' }}
          >
            <Box
              component="span"
              aria-hidden
              sx={{
                width: 22,
                height: 22,
                borderRadius: '11px',
                bgcolor: 'text.primary',
                color: 'background.paper',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                // Once the tick has drawn itself, a ring pulses out once.
                ...(animate && pulseRing('text.primary', 400)),
              }}
            >
              <DrawnTick size={15} animate={animate} />
            </Box>
            {t.common.verifiedProduct}
          </Box>
        )}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box component="span" sx={{ fontSize: 14, color: 'text.secondary' }}>
            {organization.name}
          </Box>
          <Box
            component="h1"
            id="pname"
            sx={{
              m: 0,
              fontSize: 40,
              lineHeight: '46px',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              overflowWrap: 'anywhere',
            }}
          >
            {product.name}
          </Box>
        </Box>
        <Box
          component="dl"
          sx={{
            m: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: 3,
            '& > div': {
              p: '12px 14px',
              borderRadius: '10px',
              bgcolor: 'background.default',
            },
            '& dt': LABEL,
            '& dd': {
              m: 0,
              fontFamily: MONO,
              fontSize: 15,
              fontWeight: 500,
              overflowWrap: 'anywhere',
            },
          }}
        >
          <div>
            <dt>SKU</dt>
            <dd>{product.sku}</dd>
          </div>
          <div>
            <dt>{t.common.serialNumber}</dt>
            <dd>{product.serialNumber}</dd>
          </div>
        </Box>
      </Box>
    </Box>
  );
}

function Materials({
  materials,
  accent,
  locale,
}: {
  materials: PublicPassport['materials'];
  accent: string;
  locale: Locale;
}) {
  const t = messagesFor(locale);
  const fmt = formatsFor(locale);
  const cell = {
    p: '14px 20px',
    borderBottom: 1,
    borderColor: 'dpp.separator',
    textAlign: 'left',
  } as const;
  return (
    <Box sx={{ ...CARD, overflowX: 'auto' }}>
      <Box
        component="table"
        sx={{
          width: '100%',
          minWidth: 540,
          borderCollapse: 'separate',
          borderSpacing: 0,
          fontSize: 15,
          '& thead th': {
            ...cell,
            fontSize: 13,
            fontWeight: 600,
            color: 'text.secondary',
            bgcolor: 'dpp.surfaceMuted',
            borderColor: 'divider',
          },
          '& thead th:first-of-type': { borderTopLeftRadius: '12px' },
          '& thead th:last-of-type': { borderTopRightRadius: '12px' },
          '& tbody th, & tbody td': cell,
          '& tbody th': { fontWeight: 500 },
          '& tbody tr:last-of-type > *': { borderBottom: 0 },
        }}
      >
        <thead>
          <tr>
            <Box component="th" scope="col" sx={{ width: '44%' }}>
              {t.passport.material}
            </Box>
            <Box component="th" scope="col" sx={{ width: '22%' }}>
              %
            </Box>
            <Box component="th" scope="col" sx={{ width: '18%' }}>
              {t.passport.origin}
            </Box>
            <Box component="th" scope="col" sx={{ width: '16%' }}>
              {t.common.recyclable}
            </Box>
          </tr>
        </thead>
        <tbody>
          {materials.map((material, index) => (
            // Materials have no id of their own; the list's order is theirs.
            <tr key={index}>
              <th scope="row">{material.name}</th>
              <td>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
                  <Box
                    component="span"
                    sx={{ minWidth: 52, fontFamily: MONO, fontSize: 13 }}
                  >
                    {fmt.number(material.percentage)}%
                  </Box>
                  <Bar value={material.percentage} accent={accent} />
                </Box>
              </td>
              <td>
                {material.originCountry
                  ? fmt.country(material.originCountry)
                  : '—'}
              </td>
              <td>{material.isRecyclable ? t.common.yes : t.common.no}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
}

/** A 6px meter in the brand colour; the number beside it carries the value. */
function Bar({
  value,
  accent,
  wide = false,
}: {
  value: number;
  accent: string;
  wide?: boolean;
}) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        display: 'block',
        flex: 1,
        maxWidth: wide ? 'none' : 120,
        height: 6,
        borderRadius: '3px',
        bgcolor: 'dpp.separator',
      }}
    >
      <Box
        component="span"
        sx={{
          display: 'block',
          width: `${Math.min(100, value)}%`,
          height: 6,
          borderRadius: '3px',
          bgcolor: accent,
          ...FILLS_ON_REVEAL,
        }}
      />
    </Box>
  );
}

function Certification({
  certification,
  locale,
}: {
  certification: PublicPassport['certifications'][number];
  locale: Locale;
}) {
  const t = messagesFor(locale);
  const fmt = formatsFor(locale);
  const expired = certification.status === 'expired';
  return (
    <Box
      component="article"
      sx={{ ...CARD, p: 5, display: 'flex', flexDirection: 'column', gap: 3.5 }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Box
          component="span"
          sx={{
            alignSelf: 'flex-start',
            px: '10px',
            py: '2px',
            borderRadius: '999px',
            fontSize: 12,
            fontWeight: 600,
            ...(expired
              ? { bgcolor: 'dpp.errorTint', color: 'dpp.errorStrong' }
              : { bgcolor: 'dpp.neutral', color: 'text.primary' }),
          }}
        >
          {expired ? t.passport.expired : t.passport.valid}
        </Box>
        <Box component="h3" sx={{ m: 0, fontSize: 17, fontWeight: 600 }}>
          {certification.name}
        </Box>
        <Box component="span" sx={{ fontSize: 14, color: 'text.secondary' }}>
          {certification.issuingAuthority}
        </Box>
      </Box>
      <Box
        component="dl"
        sx={{
          m: 0,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
          fontSize: 14,
          '& dt': LABEL,
          '& dd': { m: 0 },
        }}
      >
        <div>
          <dt>{t.passport.issued}</dt>
          <dd>{fmt.day(certification.issueDate)}</dd>
        </div>
        <div>
          <dt>{expired ? t.passport.expiredOn : t.passport.validUntil}</dt>
          <dd>
            {certification.expiryDate
              ? fmt.day(certification.expiryDate)
              : t.passport.doesntExpire}
          </dd>
        </div>
      </Box>
      <DownloadLink
        file={certification.file}
        what={certification.name}
        locale={locale}
      >
        {t.passport.certificatePdf}
      </DownloadLink>
    </Box>
  );
}

/** The design's outlined download button, for a PDF. */
function DownloadLink({
  file,
  what,
  locale,
  children,
}: {
  file: PassportFile;
  /** Which document, for screen readers: the visible text alone repeats. */
  what: string;
  locale: Locale;
  children: string;
}) {
  const fmt = formatsFor(locale);
  return (
    <Box
      component="a"
      href={src(file.url)}
      download={file.name}
      aria-label={`${children}: ${what}, PDF, ${fmt.fileSize(file.sizeBytes)}`}
      sx={{
        alignSelf: 'flex-start',
        minHeight: 44,
        px: 3.5,
        borderRadius: '8px',
        border: 1,
        borderColor: 'dpp.inputBorder',
        bgcolor: 'background.paper',
        fontSize: 14,
        fontWeight: 600,
        color: 'text.primary',
        textDecoration: 'none',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 2,
        whiteSpace: 'nowrap',
        '&:hover': { bgcolor: 'dpp.surfaceMuted' },
      }}
    >
      <DownloadOutlined aria-hidden sx={{ fontSize: 18 }} />
      {children}
    </Box>
  );
}

function Sustainability({
  figures,
  accent,
  locale,
  animate,
}: {
  figures: PublicPassport['sustainability'];
  accent: string;
  locale: Locale;
  animate: boolean;
}) {
  const t = messagesFor(locale);
  if (!figures) {
    return (
      <Box
        sx={{
          ...CARD,
          p: 6,
          borderStyle: 'dashed',
          color: 'text.secondary',
          fontSize: 15,
        }}
      >
        {t.passport.noSustainability}
      </Box>
    );
  }
  const show = (value: number | null) =>
    value === null ? null : (
      <CountUp value={value} locale={locale} animate={animate} />
    );
  const recycled = figures.recycledContentPct;
  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 4,
        }}
      >
        <Figure
          icon={<Co2Outlined />}
          label={t.common.carbonFootprint}
          value={show(figures.carbonFootprintKgCo2e)}
          unit="kg CO₂e"
          locale={locale}
        />
        <Figure
          icon={<WaterDropOutlined />}
          label={t.common.waterConsumption}
          value={show(figures.waterConsumptionLiters)}
          unit={t.passport.litres}
          locale={locale}
        />
        <Figure
          icon={<RecyclingOutlined />}
          label={t.common.recycledMaterial}
          value={
            recycled === null ? null : (
              <>
                <CountUp value={recycled} locale={locale} animate={animate} />%
              </>
            )
          }
          locale={locale}
        >
          {recycled !== null && <Bar value={recycled} accent={accent} wide />}
        </Figure>
        <Figure
          icon={<BuildOutlined />}
          label={t.common.repairabilityScore}
          value={show(figures.repairabilityScore)}
          unit="/ 10"
          locale={locale}
        />
      </Box>
      <Box component="p" sx={{ m: 0, fontSize: 15 }}>
        <Box component="span" sx={{ color: 'text.secondary' }}>
          {t.common.recyclable}:
        </Box>{' '}
        <strong>
          {figures.isRecyclable === null
            ? t.passport.notStated
            : figures.isRecyclable
              ? t.common.yes
              : t.common.no}
        </strong>
      </Box>
    </>
  );
}

function Figure({
  icon,
  label,
  value,
  unit,
  locale,
  children,
}: {
  icon: ReactNode;
  label: string;
  /** Null when it isn't filled in (only in a preview). */
  value: ReactNode;
  unit?: string;
  locale: Locale;
  children?: ReactNode;
}) {
  const t = messagesFor(locale);
  return (
    <Box
      sx={{ ...CARD, p: 5, display: 'flex', flexDirection: 'column', gap: 2.5 }}
    >
      <Box
        aria-hidden
        sx={{
          width: 40,
          height: 40,
          borderRadius: '10px',
          bgcolor: 'dpp.neutral',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          '& svg': { fontSize: 22 },
        }}
      >
        {icon}
      </Box>
      <Box component="span" sx={{ fontSize: 14, color: 'dpp.textBody' }}>
        {label}
      </Box>
      {value === null ? (
        <Box component="span" sx={{ fontSize: 15, color: 'text.secondary' }}>
          {t.passport.notFilledIn}
        </Box>
      ) : (
        <Box
          component="span"
          sx={{
            fontSize: 32,
            lineHeight: '38px',
            fontWeight: 600,
            letterSpacing: '-0.02em',
          }}
        >
          {value}
          {unit && (
            <Box
              component="span"
              sx={{ fontSize: 15, fontWeight: 500, letterSpacing: 0 }}
            >
              {' '}
              {unit}
            </Box>
          )}
        </Box>
      )}
      {children}
    </Box>
  );
}

function PassportRecord({
  passport,
  accent,
  failed,
  locale,
}: {
  passport: PublicPassport;
  accent: string;
  failed: boolean;
  locale: Locale;
}) {
  const t = messagesFor(locale);
  const fmt = formatsFor(locale);
  const record = passport.passport;
  if (!record) {
    return (
      <Box
        sx={{
          ...CARD,
          p: 6,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
        }}
      >
        <Box component="span" sx={{ fontSize: 16, fontWeight: 600 }}>
          {t.passport.notPublished}
        </Box>
        <Box component="span" sx={{ fontSize: 14, color: 'text.secondary' }}>
          {t.passport.createdOnPublish}
        </Box>
      </Box>
    );
  }
  const active = record.status === 'ACTIVE';
  return (
    <Box
      sx={{
        ...CARD,
        p: 6,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 7,
      }}
    >
      <Box
        component="dl"
        sx={{
          flex: '1 1 380px',
          m: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '18px 24px',
          fontSize: 15,
          '& dt': LABEL,
          '& dd': { m: 0 },
        }}
      >
        <Box sx={{ gridColumn: '1 / -1' }}>
          <dt>{t.passport.passportId}</dt>
          <Box
            component="dd"
            sx={{ fontFamily: MONO, fontSize: 14, wordBreak: 'break-all' }}
          >
            {record.publicId}
          </Box>
        </Box>
        <div>
          <dt>{t.passport.created}</dt>
          <dd>{fmt.longDay(record.createdOn)}</dd>
        </div>
        {/* A preview isn't a version yet. */}
        {!passport.preview && (
          <div>
            <dt>{t.common.version}</dt>
            <dd>{record.version}</dd>
          </div>
        )}
        <div>
          <dt>{t.passport.status}</dt>
          <Box
            component="dd"
            sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}
          >
            <Box
              component="span"
              aria-hidden
              sx={{
                width: 8,
                height: 8,
                borderRadius: '4px',
                bgcolor: active ? accent : 'error.main',
              }}
            />
            {active ? t.passport.active : t.common.status.withdrawn}
          </Box>
        </div>
        {record.verification && (
          <div>
            <dt>{t.passport.verification}</dt>
            {failed ? (
              <Box component="dd" sx={{ fontWeight: 600, color: 'error.main' }}>
                {t.passport.doesntMatch}
              </Box>
            ) : (
              <Box component="dd" sx={{ fontWeight: 600 }}>
                {t.passport.verifiedHash}{' '}
                <Box component="span" sx={{ fontFamily: MONO, fontSize: 13 }}>
                  {record.verification.contentHash.slice(0, 8)}
                </Box>
              </Box>
            )}
          </div>
        )}
      </Box>
      {/* Dark on white in dark mode too: scanners expect it. */}
      <Box
        sx={{
          flex: 'none',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 2,
          p: 3,
          border: 1,
          borderColor: 'divider',
          borderRadius: '12px',
          bgcolor: 'common.white',
        }}
      >
        <Box
          component="img"
          src={src(record.qrCode)}
          alt={t.passport.qrAlt}
          width={132}
          height={132}
          sx={{ display: 'block', width: 132, height: 132 }}
        />
        <Box component="span" sx={{ fontSize: 12, color: '#555555' }}>
          {t.passport.scanToOpen}
        </Box>
      </Box>
    </Box>
  );
}

/**
 * "© 2026 Nordvik Outdoor · nordvik.example", then what a visit records.
 * Without an organization (a passport that doesn't exist), no © line.
 */
export function PassportFooter({
  organization,
  year,
  locale,
}: {
  organization: PassportOrganization | null;
  /** The passport's year; none in a preview of a product never published. */
  year: number | null;
  locale: Locale;
}) {
  const t = messagesFor(locale);
  return (
    <Box
      component="footer"
      sx={{ borderTop: 1, borderColor: 'divider', bgcolor: 'background.paper' }}
    >
      <Box
        sx={{
          maxWidth: 1120,
          mx: 'auto',
          p: '20px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          fontSize: 13,
          lineHeight: '20px',
          color: 'text.secondary',
        }}
      >
        {organization && (
          <span>
            ©{year ? ` ${year}` : ''} {organization.name}
            {organization.website && (
              <>
                {' · '}
                <Box
                  component="a"
                  href={organization.website}
                  rel="noopener"
                  sx={{ color: 'text.primary' }}
                >
                  {hostOf(organization.website)}
                </Box>
              </>
            )}
          </span>
        )}
        <span>{t.passport.privacy}</span>
        <span>{t.passport.poweredBy}</span>
      </Box>
    </Box>
  );
}

/** "https://www.nordvik.example/about" → "www.nordvik.example". */
function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function validHex(colour: string | null): string | null {
  return colour && /^#[0-9a-fA-F]{6}$/.test(colour) ? colour : null;
}

/** "#2F3281" → "47, 50, 129", for the hero's tinted gradient. */
function hexToRgb(hex: string): string {
  return [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16))
    .join(', ');
}
