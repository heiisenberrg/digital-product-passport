/* eslint-disable jsx-a11y/alt-text -- react-pdf's Image is not an <img>: it
   has no alt, since the PDFs it writes aren't tagged. */
import { Document, Image, Page, Text, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';
import { formatDay, formatLongDay } from '@/lib/format/date';
import { formatNumber } from '@/lib/format/number';
import type { PublicPassport } from '../components/PassportView';
import {
  generatedLine,
  hardWrap,
  pageOf,
  sustainabilityFigures,
  yesNo,
} from './pdf-text';

/** The font families the PDF is set in; render-passport-pdf.tsx registers their files. */
export const PDF_FONTS = { sans: 'IBM Plex Sans', mono: 'IBM Plex Mono' };

/** An image ready for the PDF: JPEG or PNG bytes and their size in pixels. */
export interface PdfImage {
  data: Buffer;
  format: 'jpg' | 'png';
  width: number;
  height: number;
}

type PassportRecord = NonNullable<PublicPassport['passport']>;

/**
 * The design is drawn at 96 px to the inch on an A4 page of 794 × 1123 px;
 * the PDF measures in points (72 to the inch).
 */
const pt = (px: number) => px * 0.75;

const INK = '#090709';
const MUTED = '#555555';
const RULE = '#D4D4D4';
const LINE = '#BDBDBD';
const EXPIRED = '#8C1D13';

/** Characters of the 13 px mono text that fit across the passport box. */
const MONO_WIDTH = 25;

/**
 * A published passport as an A4 document (design B7 · Passport PDF): the
 * issuer, the product, its passport record and QR code, product information,
 * materials and sustainability on the first page; certifications and
 * documents from the second. Every page ends with where and when it came
 * from. Like the page, empty optional sections are left out, and a passport
 * whose content no longer matches its hash says so at the top.
 */
export function PassportPdf({
  passport,
  record,
  qrCode,
  cover,
  logo,
  generatedAt,
}: {
  passport: PublicPassport;
  record: PassportRecord;
  qrCode: PdfImage;
  cover: PdfImage | null;
  logo: PdfImage | null;
  generatedAt: Date;
}) {
  const { organization, product } = passport;
  const failed = record.verification?.verified === false;
  const secondPage =
    passport.certifications.length > 0 ? 'certifications' : 'documents';

  return (
    <Document
      title={`${product.name} · Product Passport`}
      author={organization.name}
      subject="Digital Product Passport"
      creator="DPP Studio"
      producer="DPP Studio"
      language="en"
    >
      <Page
        size="A4"
        style={{
          paddingTop: pt(48),
          paddingHorizontal: pt(56),
          paddingBottom: pt(80),
          fontFamily: PDF_FONTS.sans,
          fontSize: pt(11),
          color: INK,
        }}
      >
        <View
          fixed
          render={({ pageNumber }) =>
            pageNumber > 1 ? (
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  fontSize: pt(10),
                  color: MUTED,
                }}
              >
                <Text>
                  {product.name} · {product.sku}
                </Text>
                <Text style={MONO}>{record.publicId.slice(0, 8)}</Text>
              </View>
            ) : null
          }
        />

        <View
          style={{
            ...BODY,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          {logo ? (
            <Image
              src={{ data: logo.data, format: logo.format }}
              style={fitInside(logo, pt(140), pt(40))}
            />
          ) : (
            <Text
              style={{
                fontSize: pt(14),
                fontWeight: 600,
                letterSpacing: pt(14) * 0.18,
                textTransform: 'uppercase',
              }}
            >
              {organization.name}
            </Text>
          )}
          <Text style={KICKER}>Digital Product Passport</Text>
        </View>

        {failed && (
          <View
            style={{
              ...BODY,
              marginTop: pt(20),
              padding: pt(12),
              borderRadius: pt(6),
              backgroundColor: '#FDF0EE',
              border: '0.75pt solid #F0C6C0',
              color: EXPIRED,
            }}
          >
            <Text>
              <Text style={{ fontWeight: 600 }}>
                This passport doesn’t match its published record.
              </Text>{' '}
              Don’t rely on it; contact {organization.name}.
            </Text>
          </View>
        )}

        <View
          style={{
            ...BODY,
            marginTop: pt(20),
            flexDirection: 'row',
            gap: pt(20),
          }}
        >
          <View style={{ flex: 1, gap: pt(8) }}>
            <Text
              style={{ fontSize: pt(24), lineHeight: 30 / 24, fontWeight: 600 }}
            >
              {product.name}
            </Text>
            <View style={{ gap: pt(2) }}>
              <Pair label="SKU" value={product.sku} />
              <Pair label="Serial number" value={product.serialNumber} />
            </View>
            {cover && (
              <Image
                src={{ data: cover.data, format: cover.format }}
                style={{
                  marginTop: pt(6),
                  height: pt(220),
                  borderRadius: pt(6),
                  objectFit: 'cover',
                }}
              />
            )}
          </View>
          <View
            style={{
              width: pt(230),
              padding: pt(14),
              gap: pt(10),
              border: `1pt solid ${INK}`,
              borderRadius: pt(6),
            }}
          >
            <Text style={{ ...KICKER, letterSpacing: pt(10) * 0.06 }}>
              Passport
            </Text>
            <Image
              src={{ data: qrCode.data, format: qrCode.format }}
              style={{ alignSelf: 'center', width: pt(120), height: pt(120) }}
            />
            <View style={{ gap: pt(6), fontSize: pt(10), lineHeight: 14 / 10 }}>
              <Text style={{ color: MUTED }}>Passport ID</Text>
              <MonoLines text={record.publicId} />
              <Row label="Version" value={String(record.version)} />
              <Row
                label="First published"
                value={formatDay(record.createdOn)}
              />
              <Text style={{ color: MUTED }}>Link</Text>
              <MonoLines text={record.url} />
            </View>
          </View>
        </View>

        <Section title="Product information">
          {product.description && (
            <Text style={{ marginBottom: pt(8) }}>{product.description}</Text>
          )}
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              columnGap: pt(28),
            }}
          >
            <Labelled label="Category" value={product.category} />
            {product.productionDate && (
              <Labelled
                label="Production date"
                value={formatLongDay(product.productionDate)}
              />
            )}
            {product.originCountry && (
              <Labelled
                label="Country of origin"
                value={product.originCountry.name}
              />
            )}
          </View>
        </Section>

        {passport.materials.length > 0 && (
          <Section title="Materials">
            <Table
              columns={[
                { label: 'Material', width: '46%' },
                { label: '%', width: '12%', align: 'right' },
                { label: 'Origin', width: '22%' },
                { label: 'Recyclable', width: '20%' },
              ]}
              rows={passport.materials.map((material) => [
                material.name,
                `${formatNumber(material.percentage)}%`,
                material.originCountry?.name ?? '—',
                yesNo(material.isRecyclable),
              ])}
            />
          </Section>
        )}

        <Section title="Sustainability">
          {passport.sustainability ? (
            <>
              <View style={{ flexDirection: 'row', gap: pt(8) }}>
                {sustainabilityFigures(passport.sustainability).map(
                  (figure) => (
                    <View
                      key={figure.label}
                      style={{
                        flex: 1,
                        padding: pt(10),
                        border: `0.5pt solid ${LINE}`,
                        borderRadius: pt(6),
                      }}
                    >
                      <Text
                        style={{
                          fontSize: pt(9),
                          lineHeight: 1.3,
                          color: MUTED,
                        }}
                      >
                        {figure.label}
                      </Text>
                      <Text
                        style={{
                          fontSize: pt(16),
                          lineHeight: 1.3,
                          fontWeight: 600,
                        }}
                      >
                        {figure.value}
                      </Text>
                    </View>
                  ),
                )}
              </View>
              <Text style={{ marginTop: pt(8) }}>
                Recyclable: {yesNo(passport.sustainability.isRecyclable)}
              </Text>
            </>
          ) : (
            <Text style={{ color: MUTED }}>No sustainability data yet</Text>
          )}
        </Section>

        {passport.certifications.length > 0 && (
          <Section
            title="Certifications"
            startsPage={secondPage === 'certifications'}
          >
            <Table
              columns={[
                { label: 'Certification', width: '32%' },
                { label: 'Issuer', width: '26%' },
                { label: 'Issued', width: '14%' },
                { label: 'Valid until', width: '16%' },
                { label: 'Status', width: '12%' },
              ]}
              rows={passport.certifications.map((certification) => {
                const expired = certification.status === 'expired';
                return [
                  certification.name,
                  certification.issuingAuthority,
                  formatDay(certification.issueDate),
                  certification.expiryDate
                    ? formatDay(certification.expiryDate)
                    : 'Doesn’t expire',
                  <Text
                    key="status"
                    style={{ fontWeight: 600, color: expired ? EXPIRED : INK }}
                  >
                    {expired ? 'Expired' : 'Valid'}
                  </Text>,
                ];
              })}
            />
          </Section>
        )}

        {passport.documents.length > 0 && (
          <Section title="Documents" startsPage={secondPage === 'documents'}>
            <Table
              columns={[
                { label: 'Type', width: '34%' },
                { label: 'Title', width: '66%' },
              ]}
              rows={passport.documents.map((document) => [
                'PDF',
                document.title,
              ])}
            />
            <Text style={{ marginTop: pt(8), color: MUTED }}>
              Documents can be downloaded from the passport link.
            </Text>
          </Section>
        )}

        <View
          fixed
          style={{
            position: 'absolute',
            left: pt(56),
            right: pt(56),
            bottom: pt(32),
            flexDirection: 'row',
            justifyContent: 'space-between',
            gap: pt(16),
            paddingTop: pt(10),
            borderTop: `0.5pt solid ${LINE}`,
            // No line height here either: it hides a fixed element.
            fontSize: pt(9),
            color: MUTED,
          }}
        >
          <Text style={{ flexShrink: 1 }}>
            {generatedLine(generatedAt, record.version, record.url)}
          </Text>
          <Text
            style={{ flexShrink: 0 }}
            render={({ pageNumber, totalPages }) =>
              pageOf(pageNumber, totalPages)
            }
          />
        </View>
      </Page>
    </Document>
  );
}

/**
 * The design's 16 px lines for 11 px text. Set on each block, not on the
 * page: a line height on the page, or on a fixed element, stops react-pdf
 * drawing the fixed header and footer (found in 4.9.2). The font size goes
 * with it: a line height without numbers is a multiple of the block's own
 * font size, and a block without one would use react-pdf's default 18 pt.
 */
const BODY = { fontSize: pt(11), lineHeight: 16 / 11 } as const;

const KICKER = {
  fontSize: pt(10),
  fontWeight: 600,
  letterSpacing: pt(10) * 0.08,
  textTransform: 'uppercase',
} as const;

/** The design's `.mono`: 13 px, wherever it sits. */
const MONO = { fontFamily: PDF_FONTS.mono, fontSize: pt(13) } as const;

/** The largest size that fits the box without stretching: a logo of any shape. */
function fitInside(image: PdfImage, maxWidth: number, maxHeight: number) {
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
  return { width: image.width * scale, height: image.height * scale };
}

function Section({
  title,
  startsPage = false,
  children,
}: {
  title: string;
  /** Certifications and documents begin the second page, as designed. */
  startsPage?: boolean;
  children: ReactNode;
}) {
  return (
    <View break={startsPage} style={{ ...BODY, marginTop: pt(20) }}>
      <Text
        minPresenceAhead={pt(60)}
        style={{
          marginBottom: pt(8),
          fontSize: pt(13),
          lineHeight: 1.4,
          fontWeight: 600,
          letterSpacing: pt(13) * 0.06,
          textTransform: 'uppercase',
        }}
      >
        {title}
      </Text>
      {children}
    </View>
  );
}

/** An ID or a link in the passport box, a line of mono text per <Text>. */
function MonoLines({ text }: { text: string }) {
  return (
    <View>
      {hardWrap(text, MONO_WIDTH).map((line, index) => (
        <Text key={index} style={MONO}>
          {line}
        </Text>
      ))}
    </View>
  );
}

/** "SKU  NVK-JKT-2041" under the product's name. */
function Pair({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: pt(12) }}>
      <Text style={{ width: pt(84), color: MUTED }}>{label}</Text>
      <Text style={MONO}>{value}</Text>
    </View>
  );
}

/** "Version  3" in the passport box: the label left, the value right. */
function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={{ color: MUTED }}>{label}</Text>
      <Text>{value}</Text>
    </View>
  );
}

/** "Category Apparel": the label muted, inline with its value. */
function Labelled({ label, value }: { label: string; value: string }) {
  return (
    <Text>
      <Text style={{ color: MUTED }}>{label}</Text> {value}
    </Text>
  );
}

interface Column {
  label: string;
  width: string;
  align?: 'left' | 'right';
}

/**
 * The design's tables: a black rule under the headings, a grey one under
 * each row. A row never splits across two pages.
 */
function Table({ columns, rows }: { columns: Column[]; rows: ReactNode[][] }) {
  const cell = (column: Column) => ({
    width: column.width,
    paddingVertical: pt(6),
    paddingHorizontal: pt(8),
  });
  return (
    <View style={{ fontSize: pt(10.5), lineHeight: 1.4 }}>
      <View
        wrap={false}
        style={{ flexDirection: 'row', borderBottom: `1pt solid ${INK}` }}
      >
        {columns.map((column) => (
          <Text
            key={column.label}
            style={{
              ...cell(column),
              fontWeight: 600,
              textAlign: column.align ?? 'left',
            }}
          >
            {column.label}
          </Text>
        ))}
      </View>
      {rows.map((row, index) => (
        <View
          // A passport's rows keep their order while it is drawn.
          key={index}
          wrap={false}
          style={{ flexDirection: 'row', borderBottom: `0.5pt solid ${RULE}` }}
        >
          {columns.map((column, at) => (
            <View key={column.label} style={cell(column)}>
              {typeof row[at] === 'string' ? (
                <Text style={{ textAlign: column.align ?? 'left' }}>
                  {row[at]}
                </Text>
              ) : (
                row[at]
              )}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
