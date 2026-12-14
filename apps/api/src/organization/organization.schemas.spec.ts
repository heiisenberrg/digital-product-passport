import {
  isTimeZone,
  updateOrganizationBodySchema,
} from './organization.schemas.js';

describe('isTimeZone', () => {
  it.each([
    'Europe/Rome',
    'UTC',
    'Asia/Kolkata',
    'America/Argentina/Buenos_Aires',
    'Etc/GMT+5',
  ])('accepts %s', (zone) => {
    expect(isTimeZone(zone)).toBe(true);
  });

  it.each(['+05:00', '-0300', 'Mars/Olympus_Mons', '', '../etc/passwd'])(
    'refuses %j',
    (zone) => {
      expect(isTimeZone(zone)).toBe(false);
    },
  );
});

describe('updateOrganizationBodySchema', () => {
  const parse = (body: unknown) => updateOrganizationBodySchema.safeParse(body);
  const messages = (body: unknown) => {
    const result = parse(body);
    return result.success
      ? {}
      : Object.fromEntries(
          result.error.issues.map((issue) => [
            issue.path.join('.'),
            issue.message,
          ]),
        );
  };
  /** One message per field: the editor shows a single one. */
  const issueCount = (body: unknown) => {
    const result = parse(body);
    return result.success ? 0 : result.error.issues.length;
  };

  it('accepts nothing at all', () => {
    expect(parse({})).toEqual({ success: true, data: {} });
  });

  it('trims, capitalises the colour and turns blanks into null', () => {
    expect(
      parse({
        name: '  Nordvik Outdoor ',
        website: '   ',
        brandColor: '#2f3281',
        timezone: ' Europe/Oslo ',
      }).data,
    ).toEqual({
      name: 'Nordvik Outdoor',
      website: null,
      brandColor: '#2F3281',
      timezone: 'Europe/Oslo',
    });
    expect(parse({ brandColor: '' }).data).toEqual({ brandColor: null });
  });

  it('says what is wrong with each field', () => {
    expect(
      messages({
        name: '   ',
        website: 'nordvik.example',
        brandColor: 'navy',
        timezone: '+05:00',
      }),
    ).toEqual({
      name: 'Enter the organization’s name.',
      website: 'Use a web address like https://nordvik.example.',
      brandColor: 'Use a colour like #2F3281.',
      timezone: 'Choose a time zone from the list.',
    });
    expect(
      issueCount({ name: ' ', website: 'nordvik.example', brandColor: 'navy' }),
    ).toBe(3);
    expect(issueCount({ website: 'x'.repeat(300) })).toBe(1);
  });

  it('refuses web addresses the database would refuse', () => {
    expect(messages({ website: 'ftp://nordvik.example' })).toHaveProperty(
      'website',
    );
    expect(messages({ website: 'https://nordvik.example/a b' })).toHaveProperty(
      'website',
    );
    expect(
      messages({ website: `https://nordvik.example/${'a'.repeat(240)}` }),
    ).toEqual({ website: 'Use 255 characters or fewer.' });
    expect(messages({ name: 'N'.repeat(121) })).toEqual({
      name: 'Use 120 characters or fewer.',
    });
  });
});
