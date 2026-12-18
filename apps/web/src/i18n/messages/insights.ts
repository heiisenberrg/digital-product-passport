/**
 * Words for the dashboard, analytics and the audit log. `it` has the type of
 * `en`, so a missing or misspelled key fails the build. Names of products,
 * users, categories, browsers and the like are data: sentences insert them
 * as they are.
 */
import { formatsFor } from '@/i18n/format';
import { withArticle } from '@/i18n/italian';
import type { components } from '@/lib/api/schema';

type AuditAction = components['schemas']['AuditAction'];

/**
 * Which sentence tells an audit entry: its action or, for a user's update
 * that changed one thing only, that change (see describe.ts).
 */
export type AuditSentence =
  | AuditAction
  | 'ROLE_CHANGED'
  | 'PASSWORD_SET'
  | 'USER_DEACTIVATED'
  | 'USER_REACTIVATED';

/** What an audit sentence can name; each sentence takes what it needs. */
export interface AuditParts {
  /** The entity, as it was called then: a product, user or category. */
  entity: string;
  /** A certification's name, a document's slot or an image's file. */
  name: string;
  /** A passport's version. */
  version: number | undefined;
  /** An image change: the cover, or else a gallery image. */
  cover: boolean;
  /** A new user's role, in words. */
  role: string | undefined;
}

/** A sentence for every kind of change: TypeScript says if one is missing. */
type AuditSentences = Record<AuditSentence, (parts: AuditParts) => string>;

// Counts inside sentences, in each language's digits: "1,284" · "1.284".
const enNumber = formatsFor('en').number;
const itNumber = formatsFor('it').number;

const image = (cover: boolean) => (cover ? 'cover image' : 'gallery image');

export const en = {
  // Shared by the dashboard, Analytics and the audit log
  today: 'Today',
  day: 'Day',
  /** Before a request's id, to quote when asking about an error. */
  reference: 'Reference',
  /** A chart's title. */
  scansLastDays: (days: number) => `Scans · last ${days} days`,
  /** After a count in bold: "412 scans". */
  scanNoun: (count: number): string => (count === 1 ? 'scan' : 'scans'),
  mostViewed: 'Most viewed products',
  noScansYet: 'No scans yet',
  /** The organization's time zone, which every time is written in. */
  timesIn: (timeZone: string) => `Times in ${timeZone}`,
  viewAll: 'View all',

  dashboard: {
    newProduct: 'New product',
    loadFailed: 'Couldn’t load the dashboard.',
    firstProduct: 'Create your first product',
    firstProductBody:
      'Add its details, materials, sustainability data, certifications and documents. When you publish it, DPP Studio creates its passport, public link and QR code.',
    keyFigures: 'Key figures',
    totalProducts: 'Total products',
    /** After "+3" in bold. */
    addedThisMonth: 'added this month',
    noneAddedThisMonth: 'None added this month',
    noProductsYet: 'No products yet',
    publishedPassports: 'Published passports',
    catalogueLive: (percent: number) => `${percent}% of catalogue live`,
    publishToCreate: 'Publish a product to create one',
    qrCodes: 'QR codes generated',
    createdOnPublish: 'Created on publish',
    noneWithdrawn: 'None withdrawn',
    withdrawn: (count: number) => `${enNumber(count)} withdrawn`,
    totalViews: 'Total passport views',
    /** After "+10.5%" in bold. */
    vsPreviousWeek: 'vs previous week',
    /** After "42" in bold. */
    thisWeek: 'this week',
    noViewsYet:
      'No views yet. Once a published passport is scanned or opened, its product appears here.',
    todayCount: (count: number) => `${enNumber(count)} today`,
    viewAnalytics: 'View analytics →',
    scansPerDay: 'Scans per day, last 7 days',
    needsAttention: 'Needs attention',
    certificatesExpired: (count: number) =>
      count === 1 ? 'Certificate expired' : `${count} certificates expired`,
    /** Before the product's name: "OEKO-TEX Standard 100 on". */
    certificationOn: (certification: string) => `${certification} on`,
    /** After the product's name. */
    expiredOn: (date: string) => `expired on ${date}.`,
    draftsMissing: (count: number) =>
      `${enNumber(count)} ${count === 1 ? 'draft' : 'drafts'} missing sustainability data`,
    andMore: (count: number) => `and ${count} more.`,
    allClear: 'Nothing needs attention',
    allClearBody:
      'No certificate has expired, and every draft has its sustainability data.',
  },

  analytics: {
    lastDays: (days: number) => `Last ${days} days`,
    subtitle: (timeZone: string) =>
      `QR scans and passport views · Times in ${timeZone}`,
    period: 'Period',
    unknownProduct: 'Unknown product',
    showAll: 'Show all products',
    notYours: 'This product isn’t one of your organization’s.',
    loadFailed: 'Couldn’t load the analytics.',
    productNoScans: (product: string) =>
      `Scans of ${product} appear here once its passport’s QR code is scanned or its page is opened.`,
    viewPassports: 'View passports',
    noScansBody:
      'Scans appear here once a published passport’s QR code is scanned or its page is opened. Each scan records the time, source, country, browser, operating system and language.',
    figures: 'Scan figures',
    figuresFor: (product: string) => `Scan figures for ${product}`,
    scansToday: 'Scans today',
    lastScan: (ago: string) => `QR and Direct · last scan ${ago}`,
    weeklyScans: 'Weekly scans',
    alwaysLastWeek: 'Always the last 7 days',
    dailyAverage: 'Daily average',
    overLastDays: (days: number) => `Over the last ${days} days`,
    /** `when` is peakToday, a weekday or a date. */
    peak: (when: string, scans: number) => `peak ${when} ${enNumber(scans)}`,
    peakToday: 'today',
    countriesReached: 'Countries reached',
    approximateLocation: 'Approximate location',
    noViewsInPeriod: 'No views in this period.',
    noScansInPeriod: 'No scans in this period.',
    countries: 'Countries',
    browsers: 'Browsers',
    operatingSystems: 'Operating systems',
    browserLanguages: 'Browser languages',
    /** What comes after a breakdown's top 4: countries, browsers, systems. */
    others: (count: number) => (count === 1 ? '1 other' : `${count} others`),
    /** The same for languages, a feminine word in Italian. */
    otherLanguages: (count: number) =>
      count === 1 ? '1 other' : `${count} others`,
    unknown: 'Unknown',
    scansBySource: 'Scans by source',
    qrCode: 'QR code',
    direct: 'Direct',
    /** Read out for "%". */
    percent: 'percent',
    loading: 'Loading the analytics',
    qrScans: 'QR scans',
    directVisits: 'Direct visits',
    /** A bar's tooltip; `day` is "Sat 12 Dec". */
    dayTooltip: (day: string, qr: number, direct: number) =>
      `${day}: ${enNumber(qr)} QR · ${enNumber(direct)} direct`,
    /** The hidden table's caption. */
    perDay: (title: string) => `${title}, per day`,
    latestScans: 'Latest scans',
    latestScansOf: (product: string) => `Latest scans · ${product}`,
    countryNote:
      'New scans use IP-based country estimates. VPNs and relays can affect accuracy.',
    columns: {
      dateTime: 'Date & time',
      source: 'Source',
      country: 'Country',
      browser: 'Browser',
      os: 'OS',
      language: 'Language',
    },
    notKnown: 'Not known',
    latestCount: (count: number) =>
      `Latest ${enNumber(count)} ${count === 1 ? 'scan' : 'scans'}`,
    qr: 'QR',
    loadingProducts: 'Loading products…',
    noMatch: (query: string) => `No published products match “${query}”`,
    noPublished: 'No published products',
    withdrawn: '(withdrawn)',
    allProducts: 'All products',
  },

  audit: {
    subtitle: (organization: string) =>
      `${organization} · visible to administrators only`,
    intro: 'Every change in the back office, and every sign-in.',
    loadFailed: 'Couldn’t load the audit log.',
    noMatch: 'No changes match',
    noChanges: 'No changes yet',
    clearFilters: 'Clear filters',
    noMatchBody:
      'Nothing was changed by this person, of this kind or on these days.',
    noChangesBody: 'Every change made in the back office will be listed here.',
    backwards: 'Choose an end date on or after the start date.',
    user: 'User',
    allUsers: 'All users',
    anotherUser: 'Another user',
    deactivatedUser: (name: string) => `${name} (deactivated)`,
    actionType: 'Action type',
    allActions: 'All actions',
    /** The Action type filter's option for sign-ins. */
    signIns: 'Sign-ins',
    dateRange: 'Date range',
    from: 'From',
    to: 'To',
    changes: 'Changes',
    time: 'Time',
    action: 'Action',
    whatChanged: 'What it changed',
    ipAddress: 'IP address',
    showChangesOf: (summary: string) => `Show changes: ${summary}`,
    deletedSince: 'Deleted since',
    notRecorded: 'Not recorded',
    loading: 'Loading the audit log',
    changedFields: 'Changed fields',
    noFields: 'No fields to show: the action says it all.',
    /** A field's value that was taken out. */
    removed: 'removed',
    auditTrail: 'Audit trail',
    loadingTrail: 'Loading the audit trail',
    trailFailed: 'Couldn’t load the audit trail.',
    noneRecorded: 'No changes recorded yet.',
    recentActivity: 'Recent activity',
    viewAllActivity: 'View all activity in the audit log',
    loadingRecent: 'Loading recent activity',
    recentFailed: 'Couldn’t load the recent activity.',
    noRecent: 'No changes yet. Every change in the back office will show here.',
    historyTitle: 'History',
    /** After the product's name, under the History title. */
    historyTimes: (timeZone: string) => `times in ${timeZone}`,
    loadingHistory: 'Loading the history',
    historyFailed: 'Couldn’t load the history.',
    latestOf: (shown: number, total: number) =>
      `The latest ${shown} of ${total} changes.`,
    todayOn: (day: string) => `Today · ${day}`,
    showChanges: 'Show changes',
    hideChanges: 'Hide changes',

    /** The audit log's Action column. */
    summary: {
      PRODUCT_CREATED: ({ entity }) => `Created product ${entity}`,
      PRODUCT_UPDATED: () => 'Updated general information',
      PRODUCT_DELETED: ({ entity }) => `Deleted product ${entity}`,
      PRODUCT_RESTORED: ({ entity }) => `Restored product ${entity}`,
      MATERIALS_UPDATED: () => 'Updated materials',
      SUSTAINABILITY_UPDATED: () => 'Updated sustainability',
      IMAGE_ADDED: ({ cover }) => `Added ${image(cover)}`,
      IMAGE_REPLACED: ({ cover }) => `Replaced ${image(cover)}`,
      IMAGE_UPDATED: ({ cover }) => `Updated ${image(cover)} alt text`,
      IMAGE_REMOVED: ({ cover }) => `Removed ${image(cover)}`,
      IMAGES_REORDERED: () => 'Reordered gallery images',
      CERTIFICATION_ADDED: ({ name }) => `Added certification ${name}`,
      CERTIFICATION_UPDATED: ({ name }) => `Updated certification ${name}`,
      CERTIFICATION_REMOVED: ({ name }) => `Removed certification ${name}`,
      DOCUMENT_ADDED: ({ name }) => `Added document ${name}`,
      DOCUMENT_REPLACED: ({ name }) => `Replaced document ${name}`,
      DOCUMENT_UPDATED: ({ name }) => `Updated document ${name}`,
      DOCUMENT_REMOVED: ({ name }) => `Removed document ${name}`,
      PASSPORT_PUBLISHED: ({ version }) => `Published passport v${version}`,
      PASSPORT_UNPUBLISHED: ({ version }) => `Unpublished passport v${version}`,
      USER_CREATED: ({ entity, role }) =>
        role ? `Created user ${entity} · ${role}` : `Created user ${entity}`,
      USER_UPDATED: ({ entity }) => `Updated user ${entity}`,
      ROLE_CHANGED: ({ entity }) => `Changed role of ${entity}`,
      PASSWORD_SET: ({ entity }) => `Set a new password for ${entity}`,
      USER_DEACTIVATED: ({ entity }) => `Deactivated ${entity}`,
      USER_REACTIVATED: ({ entity }) => `Reactivated ${entity}`,
      PASSWORD_CHANGED: () => 'Changed their password',
      CATEGORY_CREATED: ({ entity }) => `Created category ${entity}`,
      CATEGORY_RENAMED: ({ entity }) => `Renamed category ${entity}`,
      CATEGORY_ARCHIVED: ({ entity }) => `Archived category ${entity}`,
      ORGANIZATION_UPDATED: () => 'Updated organization profile',
      LOGO_UPDATED: () => 'Updated logo',
      LOGO_REMOVED: () => 'Removed logo',
      SIGNED_IN: () => 'Signed in',
    } satisfies AuditSentences,

    /** A product's history, after the person's name. */
    history: {
      PRODUCT_CREATED: () => 'created the product',
      PRODUCT_UPDATED: () => 'updated general information',
      PRODUCT_DELETED: () => 'deleted the product',
      PRODUCT_RESTORED: () => 'restored the product',
      MATERIALS_UPDATED: () => 'updated materials',
      SUSTAINABILITY_UPDATED: () => 'updated sustainability',
      IMAGE_ADDED: ({ cover }) => `added ${image(cover)}`,
      IMAGE_REPLACED: ({ cover }) => `replaced ${image(cover)}`,
      IMAGE_UPDATED: ({ cover }) => `updated ${image(cover)} alt text`,
      IMAGE_REMOVED: ({ cover }) => `removed ${image(cover)}`,
      IMAGES_REORDERED: () => 'reordered gallery images',
      CERTIFICATION_ADDED: ({ name }) => `added certification ${name}`,
      CERTIFICATION_UPDATED: ({ name }) => `updated certification ${name}`,
      CERTIFICATION_REMOVED: ({ name }) => `removed certification ${name}`,
      DOCUMENT_ADDED: ({ name }) => `added document ${name}`,
      DOCUMENT_REPLACED: ({ name }) => `replaced document ${name}`,
      DOCUMENT_UPDATED: ({ name }) => `updated document ${name}`,
      DOCUMENT_REMOVED: ({ name }) => `removed document ${name}`,
      PASSPORT_PUBLISHED: ({ version }) => `published passport v${version}`,
      PASSPORT_UNPUBLISHED: ({ version }) => `unpublished passport v${version}`,
      USER_CREATED: ({ entity, role }) =>
        role ? `created user ${entity} · ${role}` : `created user ${entity}`,
      USER_UPDATED: ({ entity }) => `updated user ${entity}`,
      ROLE_CHANGED: ({ entity }) => `changed role of ${entity}`,
      PASSWORD_SET: ({ entity }) => `set a new password for ${entity}`,
      USER_DEACTIVATED: ({ entity }) => `deactivated ${entity}`,
      USER_REACTIVATED: ({ entity }) => `reactivated ${entity}`,
      PASSWORD_CHANGED: () => 'changed their password',
      CATEGORY_CREATED: ({ entity }) => `created category ${entity}`,
      CATEGORY_RENAMED: ({ entity }) => `renamed category ${entity}`,
      CATEGORY_ARCHIVED: ({ entity }) => `archived category ${entity}`,
      ORGANIZATION_UPDATED: () => 'updated organization profile',
      LOGO_UPDATED: () => 'updated logo',
      LOGO_REMOVED: () => 'removed logo',
      SIGNED_IN: () => 'signed in',
    } satisfies AuditSentences,

    /** The dashboard's Recent activity: the words before the entity's name. */
    activity: {
      PRODUCT_CREATED: 'created',
      PRODUCT_UPDATED: 'updated',
      PRODUCT_DELETED: 'deleted',
      PRODUCT_RESTORED: 'restored',
      MATERIALS_UPDATED: 'updated the materials of',
      SUSTAINABILITY_UPDATED: 'updated the sustainability figures of',
      IMAGE_ADDED: 'added an image to',
      IMAGE_REPLACED: 'replaced the cover image of',
      IMAGE_UPDATED: 'updated an image of',
      IMAGE_REMOVED: 'removed an image from',
      IMAGES_REORDERED: 'reordered the gallery of',
      CERTIFICATION_ADDED: 'added a certification to',
      CERTIFICATION_UPDATED: 'updated a certification of',
      CERTIFICATION_REMOVED: 'removed a certification from',
      DOCUMENT_ADDED: 'added a document to',
      DOCUMENT_REPLACED: 'replaced a document of',
      DOCUMENT_UPDATED: 'updated a document of',
      DOCUMENT_REMOVED: 'removed a document from',
      PASSPORT_PUBLISHED: 'published',
      PASSPORT_UNPUBLISHED: 'unpublished',
      USER_CREATED: 'added',
      USER_UPDATED: 'updated the account of',
      PASSWORD_CHANGED: 'changed their password',
      CATEGORY_CREATED: 'created the category',
      CATEGORY_RENAMED: 'renamed a category to',
      CATEGORY_ARCHIVED: 'archived the category',
      ORGANIZATION_UPDATED: 'updated the organization profile',
      LOGO_UPDATED: 'updated the logo',
      LOGO_REMOVED: 'removed the logo',
      SIGNED_IN: 'signed in',
    } satisfies Record<AuditAction, string>,
    /** After a published product's name. */
    publishedVersion: (version: number | undefined) => ` · version ${version}`,
    /** After a new user's name. */
    addedAs: (role: string) => ` as ${role}`,
  },
};

export const it: typeof en = {
  today: 'Oggi',
  day: 'Giorno',
  reference: 'Riferimento',
  scansLastDays: (days) => `Scansioni · ultimi ${days} giorni`,
  scanNoun: (count) => (count === 1 ? 'scansione' : 'scansioni'),
  mostViewed: 'Prodotti più visti',
  noScansYet: 'Ancora nessuna scansione',
  timesIn: (timeZone) => `Fuso orario: ${timeZone}`,
  viewAll: 'Vedi tutto',

  dashboard: {
    newProduct: 'Nuovo prodotto',
    loadFailed: 'Impossibile caricare la dashboard.',
    firstProduct: 'Crea il tuo primo prodotto',
    firstProductBody:
      'Aggiungi dettagli, materiali, dati di sostenibilità, certificazioni e documenti. Quando lo pubblichi, DPP Studio crea il suo passaporto, il link pubblico e il codice QR.',
    keyFigures: 'Dati principali',
    totalProducts: 'Prodotti totali',
    // "+3 da inizio mese": no plural to agree with the number.
    addedThisMonth: 'da inizio mese',
    noneAddedThisMonth: 'Nessun nuovo prodotto questo mese',
    noProductsYet: 'Ancora nessun prodotto',
    publishedPassports: 'Passaporti pubblicati',
    catalogueLive: (percent) => `${percent}% del catalogo pubblicato`,
    publishToCreate: 'Pubblica un prodotto per crearne uno',
    qrCodes: 'Codici QR generati',
    createdOnPublish: 'Creati alla pubblicazione',
    noneWithdrawn: 'Nessuno ritirato',
    withdrawn: (count) =>
      `${itNumber(count)} ${count === 1 ? 'ritirato' : 'ritirati'}`,
    totalViews: 'Visualizzazioni totali',
    vsPreviousWeek: 'rispetto alla settimana precedente',
    thisWeek: 'questa settimana',
    noViewsYet:
      'Ancora nessuna visualizzazione. Quando un passaporto pubblicato viene scansionato o aperto, il suo prodotto compare qui.',
    todayCount: (count) => `${itNumber(count)} oggi`,
    viewAnalytics: 'Vedi le analisi →',
    scansPerDay: 'Scansioni al giorno, ultimi 7 giorni',
    needsAttention: 'Richiede attenzione',
    certificatesExpired: (count) =>
      count === 1 ? 'Certificato scaduto' : `${count} certificati scaduti`,
    certificationOn: (certification) => `${certification} di`,
    expiredOn: (date) => `è scaduto ${withArticle('il', date)}.`,
    draftsMissing: (count) =>
      `${itNumber(count)} ${count === 1 ? 'bozza' : 'bozze'} senza dati di sostenibilità`,
    andMore: (count) => `e altri ${count}.`,
    allClear: 'Tutto in ordine',
    allClearBody:
      'Nessun certificato è scaduto e ogni bozza ha i suoi dati di sostenibilità.',
  },

  analytics: {
    lastDays: (days) => `Ultimi ${days} giorni`,
    subtitle: (timeZone) =>
      `Scansioni QR e visualizzazioni dei passaporti · Fuso orario: ${timeZone}`,
    period: 'Periodo',
    unknownProduct: 'Prodotto sconosciuto',
    showAll: 'Mostra tutti i prodotti',
    notYours: 'Questo prodotto non è della tua organizzazione.',
    loadFailed: 'Impossibile caricare le analisi.',
    productNoScans: (product) =>
      `Le scansioni di ${product} compaiono qui appena il codice QR del suo passaporto viene scansionato o la sua pagina viene aperta.`,
    viewPassports: 'Vedi i passaporti',
    noScansBody:
      'Le scansioni compaiono qui appena il codice QR di un passaporto pubblicato viene scansionato o la sua pagina viene aperta. Ogni scansione registra ora, fonte, paese, browser, sistema operativo e lingua.',
    figures: 'Dati delle scansioni',
    figuresFor: (product) => `Dati delle scansioni di ${product}`,
    scansToday: 'Scansioni di oggi',
    lastScan: (ago) => `QR e accessi diretti · ultima scansione ${ago}`,
    weeklyScans: 'Scansioni settimanali',
    alwaysLastWeek: 'Sempre gli ultimi 7 giorni',
    dailyAverage: 'Media giornaliera',
    overLastDays: (days) => `Negli ultimi ${days} giorni`,
    peak: (when, scans) => `picco ${when}: ${itNumber(scans)}`,
    peakToday: 'oggi',
    countriesReached: 'Paesi raggiunti',
    approximateLocation: 'Posizione approssimativa',
    noViewsInPeriod: 'Nessuna visualizzazione in questo periodo.',
    noScansInPeriod: 'Nessuna scansione in questo periodo.',
    countries: 'Paesi',
    browsers: 'Browser',
    operatingSystems: 'Sistemi operativi',
    browserLanguages: 'Lingue del browser',
    others: (count) => (count === 1 ? '1 altro' : `${count} altri`),
    otherLanguages: (count) => (count === 1 ? '1 altra' : `${count} altre`),
    unknown: 'Sconosciuto',
    scansBySource: 'Scansioni per fonte',
    qrCode: 'Codice QR',
    direct: 'Diretto',
    percent: 'per cento',
    loading: 'Caricamento delle analisi',
    qrScans: 'Scansioni QR',
    directVisits: 'Accessi diretti',
    dayTooltip: (day, qr, direct) =>
      `${day}: ${itNumber(qr)} QR · ${itNumber(direct)} ${direct === 1 ? 'diretto' : 'diretti'}`,
    perDay: (title) => `${title}, al giorno`,
    latestScans: 'Ultime scansioni',
    latestScansOf: (product) => `Ultime scansioni · ${product}`,
    countryNote:
      'Per le nuove scansioni il paese è stimato dall’IP. VPN e relay possono alterare la stima.',
    columns: {
      dateTime: 'Data e ora',
      source: 'Fonte',
      country: 'Paese',
      browser: 'Browser',
      os: 'Sistema operativo',
      language: 'Lingua',
    },
    notKnown: 'Sconosciuto',
    latestCount: (count) =>
      count === 1
        ? 'L’ultima scansione'
        : `Le ultime ${itNumber(count)} scansioni`,
    qr: 'QR',
    loadingProducts: 'Caricamento dei prodotti…',
    noMatch: (query) => `Nessun prodotto pubblicato corrisponde a “${query}”`,
    noPublished: 'Nessun prodotto pubblicato',
    withdrawn: '(ritirato)',
    allProducts: 'Tutti i prodotti',
  },

  audit: {
    subtitle: (organization) =>
      `${organization} · visibile solo agli amministratori`,
    intro: 'Ogni modifica nel back office e ogni accesso.',
    loadFailed: 'Impossibile caricare il registro attività.',
    noMatch: 'Nessuna modifica trovata',
    noChanges: 'Ancora nessuna modifica',
    clearFilters: 'Azzera i filtri',
    noMatchBody:
      'Nessuna modifica di questa persona, di questo tipo o in questi giorni.',
    noChangesBody: 'Ogni modifica fatta nel back office comparirà qui.',
    backwards:
      'Scegli una data di fine uguale o successiva a quella di inizio.',
    user: 'Utente',
    allUsers: 'Tutti gli utenti',
    anotherUser: 'Un altro utente',
    // "Account" keeps it neutral: "disattivato" or "disattivata" would guess.
    deactivatedUser: (name) => `${name} (account disattivato)`,
    actionType: 'Tipo di azione',
    allActions: 'Tutte le azioni',
    signIns: 'Accessi',
    dateRange: 'Intervallo di date',
    from: 'Dal',
    to: 'Al',
    changes: 'Modifiche',
    time: 'Data e ora',
    action: 'Azione',
    whatChanged: 'Elemento modificato',
    ipAddress: 'Indirizzo IP',
    showChangesOf: (summary) => `Mostra le modifiche: ${summary}`,
    deletedSince: 'Eliminato in seguito',
    notRecorded: 'Non registrato',
    loading: 'Caricamento del registro attività',
    changedFields: 'Campi modificati',
    noFields: 'Nessun campo da mostrare: l’azione dice già tutto.',
    removed: 'rimosso',
    auditTrail: 'Registro attività',
    loadingTrail: 'Caricamento del registro attività',
    trailFailed: 'Impossibile caricare il registro attività.',
    noneRecorded: 'Ancora nessuna modifica registrata.',
    recentActivity: 'Attività recenti',
    // Starts with what the link shows, "Vedi tutto" (WCAG 2.5.3).
    viewAllActivity: 'Vedi tutto il registro attività',
    loadingRecent: 'Caricamento delle attività recenti',
    recentFailed: 'Impossibile caricare le attività recenti.',
    noRecent:
      'Ancora nessuna modifica. Ogni modifica nel back office comparirà qui.',
    historyTitle: 'Cronologia',
    historyTimes: (timeZone) => `fuso orario: ${timeZone}`,
    loadingHistory: 'Caricamento della cronologia',
    historyFailed: 'Impossibile caricare la cronologia.',
    latestOf: (shown, total) => `Le ultime ${shown} di ${total} modifiche.`,
    todayOn: (day) => `Oggi · ${day}`,
    showChanges: 'Mostra modifiche',
    hideChanges: 'Nascondi modifiche',

    // A log line names the thing, then what happened to it; names follow a
    // colon, so no ending has to agree with them.
    summary: {
      PRODUCT_CREATED: ({ entity }) => `Prodotto creato: ${entity}`,
      PRODUCT_UPDATED: () => 'Informazioni generali aggiornate',
      PRODUCT_DELETED: ({ entity }) => `Prodotto eliminato: ${entity}`,
      PRODUCT_RESTORED: ({ entity }) => `Prodotto ripristinato: ${entity}`,
      MATERIALS_UPDATED: () => 'Materiali aggiornati',
      SUSTAINABILITY_UPDATED: () => 'Dati di sostenibilità aggiornati',
      IMAGE_ADDED: ({ cover }) =>
        cover
          ? 'Immagine di copertina aggiunta'
          : 'Immagine della galleria aggiunta',
      IMAGE_REPLACED: ({ cover }) =>
        cover
          ? 'Immagine di copertina sostituita'
          : 'Immagine della galleria sostituita',
      IMAGE_UPDATED: ({ cover }) =>
        cover
          ? 'Testo alternativo dell’immagine di copertina aggiornato'
          : 'Testo alternativo di un’immagine della galleria aggiornato',
      IMAGE_REMOVED: ({ cover }) =>
        cover
          ? 'Immagine di copertina rimossa'
          : 'Immagine della galleria rimossa',
      IMAGES_REORDERED: () => 'Immagini della galleria riordinate',
      CERTIFICATION_ADDED: ({ name }) => `Certificazione aggiunta: ${name}`,
      CERTIFICATION_UPDATED: ({ name }) => `Certificazione aggiornata: ${name}`,
      CERTIFICATION_REMOVED: ({ name }) => `Certificazione rimossa: ${name}`,
      DOCUMENT_ADDED: ({ name }) => `Documento aggiunto: ${name}`,
      DOCUMENT_REPLACED: ({ name }) => `Documento sostituito: ${name}`,
      DOCUMENT_UPDATED: ({ name }) => `Documento aggiornato: ${name}`,
      DOCUMENT_REMOVED: ({ name }) => `Documento rimosso: ${name}`,
      PASSPORT_PUBLISHED: ({ version }) => `Passaporto v${version} pubblicato`,
      PASSPORT_UNPUBLISHED: ({ version }) => `Passaporto v${version} ritirato`,
      USER_CREATED: ({ entity, role }) =>
        role
          ? `Utente creato: ${entity} · ${role}`
          : `Utente creato: ${entity}`,
      USER_UPDATED: ({ entity }) => `Utente aggiornato: ${entity}`,
      ROLE_CHANGED: ({ entity }) => `Ruolo cambiato: ${entity}`,
      PASSWORD_SET: ({ entity }) => `Nuova password impostata per ${entity}`,
      USER_DEACTIVATED: ({ entity }) => `Utente disattivato: ${entity}`,
      USER_REACTIVATED: ({ entity }) => `Utente riattivato: ${entity}`,
      PASSWORD_CHANGED: () => 'Password cambiata',
      CATEGORY_CREATED: ({ entity }) => `Categoria creata: ${entity}`,
      CATEGORY_RENAMED: ({ entity }) => `Categoria rinominata in ${entity}`,
      CATEGORY_ARCHIVED: ({ entity }) => `Categoria archiviata: ${entity}`,
      ORGANIZATION_UPDATED: () => 'Profilo dell’organizzazione aggiornato',
      LOGO_UPDATED: () => 'Logo aggiornato',
      LOGO_REMOVED: () => 'Logo rimosso',
      SIGNED_IN: () => 'Accesso effettuato',
    },

    // After the name, a whole verb: "Elena Rossi ha aggiornato i materiali".
    history: {
      PRODUCT_CREATED: () => 'ha creato il prodotto',
      PRODUCT_UPDATED: () => 'ha aggiornato le informazioni generali',
      PRODUCT_DELETED: () => 'ha eliminato il prodotto',
      PRODUCT_RESTORED: () => 'ha ripristinato il prodotto',
      MATERIALS_UPDATED: () => 'ha aggiornato i materiali',
      SUSTAINABILITY_UPDATED: () => 'ha aggiornato i dati di sostenibilità',
      IMAGE_ADDED: ({ cover }) =>
        cover
          ? 'ha aggiunto l’immagine di copertina'
          : 'ha aggiunto un’immagine alla galleria',
      IMAGE_REPLACED: ({ cover }) =>
        cover
          ? 'ha sostituito l’immagine di copertina'
          : 'ha sostituito un’immagine della galleria',
      IMAGE_UPDATED: ({ cover }) =>
        cover
          ? 'ha aggiornato il testo alternativo dell’immagine di copertina'
          : 'ha aggiornato il testo alternativo di un’immagine della galleria',
      IMAGE_REMOVED: ({ cover }) =>
        cover
          ? 'ha rimosso l’immagine di copertina'
          : 'ha rimosso un’immagine dalla galleria',
      IMAGES_REORDERED: () => 'ha riordinato le immagini della galleria',
      CERTIFICATION_ADDED: ({ name }) =>
        `ha aggiunto la certificazione ${name}`,
      CERTIFICATION_UPDATED: ({ name }) =>
        `ha aggiornato la certificazione ${name}`,
      CERTIFICATION_REMOVED: ({ name }) =>
        `ha rimosso la certificazione ${name}`,
      DOCUMENT_ADDED: ({ name }) => `ha aggiunto il documento ${name}`,
      DOCUMENT_REPLACED: ({ name }) => `ha sostituito il documento ${name}`,
      DOCUMENT_UPDATED: ({ name }) => `ha aggiornato il documento ${name}`,
      DOCUMENT_REMOVED: ({ name }) => `ha rimosso il documento ${name}`,
      PASSPORT_PUBLISHED: ({ version }) =>
        `ha pubblicato il passaporto v${version}`,
      PASSPORT_UNPUBLISHED: ({ version }) =>
        `ha ritirato il passaporto v${version}`,
      USER_CREATED: ({ entity, role }) =>
        role
          ? `ha creato l’utente ${entity} · ${role}`
          : `ha creato l’utente ${entity}`,
      USER_UPDATED: ({ entity }) => `ha aggiornato l’utente ${entity}`,
      ROLE_CHANGED: ({ entity }) => `ha cambiato il ruolo di ${entity}`,
      PASSWORD_SET: ({ entity }) =>
        `ha impostato una nuova password per ${entity}`,
      USER_DEACTIVATED: ({ entity }) => `ha disattivato ${entity}`,
      USER_REACTIVATED: ({ entity }) => `ha riattivato ${entity}`,
      PASSWORD_CHANGED: () => 'ha cambiato la propria password',
      CATEGORY_CREATED: ({ entity }) => `ha creato la categoria ${entity}`,
      CATEGORY_RENAMED: ({ entity }) =>
        `ha rinominato una categoria in ${entity}`,
      CATEGORY_ARCHIVED: ({ entity }) => `ha archiviato la categoria ${entity}`,
      ORGANIZATION_UPDATED: () =>
        'ha aggiornato il profilo dell’organizzazione',
      LOGO_UPDATED: () => 'ha aggiornato il logo',
      LOGO_REMOVED: () => 'ha rimosso il logo',
      SIGNED_IN: () => 'ha effettuato l’accesso',
    },

    activity: {
      PRODUCT_CREATED: 'ha creato',
      PRODUCT_UPDATED: 'ha aggiornato',
      PRODUCT_DELETED: 'ha eliminato',
      PRODUCT_RESTORED: 'ha ripristinato',
      MATERIALS_UPDATED: 'ha aggiornato i materiali di',
      SUSTAINABILITY_UPDATED: 'ha aggiornato i dati di sostenibilità di',
      IMAGE_ADDED: 'ha aggiunto un’immagine a',
      IMAGE_REPLACED: 'ha sostituito l’immagine di copertina di',
      IMAGE_UPDATED: 'ha aggiornato un’immagine di',
      IMAGE_REMOVED: 'ha rimosso un’immagine da',
      IMAGES_REORDERED: 'ha riordinato la galleria di',
      CERTIFICATION_ADDED: 'ha aggiunto una certificazione a',
      CERTIFICATION_UPDATED: 'ha aggiornato una certificazione di',
      CERTIFICATION_REMOVED: 'ha rimosso una certificazione da',
      DOCUMENT_ADDED: 'ha aggiunto un documento a',
      DOCUMENT_REPLACED: 'ha sostituito un documento di',
      DOCUMENT_UPDATED: 'ha aggiornato un documento di',
      DOCUMENT_REMOVED: 'ha rimosso un documento da',
      PASSPORT_PUBLISHED: 'ha pubblicato',
      PASSPORT_UNPUBLISHED: 'ha ritirato il passaporto di',
      USER_CREATED: 'ha aggiunto',
      USER_UPDATED: 'ha aggiornato l’account di',
      PASSWORD_CHANGED: 'ha cambiato la propria password',
      CATEGORY_CREATED: 'ha creato la categoria',
      CATEGORY_RENAMED: 'ha rinominato una categoria in',
      CATEGORY_ARCHIVED: 'ha archiviato la categoria',
      ORGANIZATION_UPDATED: 'ha aggiornato il profilo dell’organizzazione',
      LOGO_UPDATED: 'ha aggiornato il logo',
      LOGO_REMOVED: 'ha rimosso il logo',
      SIGNED_IN: 'ha effettuato l’accesso',
    },
    publishedVersion: (version) => ` · versione ${version}`,
    addedAs: (role) => ` come ${role}`,
  },
};
