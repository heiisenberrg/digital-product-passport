import { formatsFor } from '@/i18n/format';
import { withArticle } from '@/i18n/italian';

/**
 * Words for the public passport page, its PDF and the passports list. `it`
 * has the type of `en`, so a missing or misspelled key fails the build. The
 * glossary's terms (Materials, Verified Product…) come from `common`.
 */

// A count as each language writes it: "1,234" · "1.234". Looked up when a
// sentence is made, not when this file loads.
const enNumber = (n: number) => formatsFor('en').number(n);
const itNumber = (n: number) => formatsFor('it').number(n);

/** "1 passport", "3 passports", as countOf() words them. */
const enPassports = (n: number) =>
  `${enNumber(n)} ${n === 1 ? 'passport' : 'passports'}`;
const itPassports = (n: number) =>
  `${itNumber(n)} ${n === 1 ? 'passaporto' : 'passaporti'}`;

export const en = {
  // The public page (PassportView); its PDF shares the words that match
  information: 'Information',
  gallery: 'Gallery',
  onThisPage: 'On this page',
  productInformation: 'Product information',
  passportInformation: 'Passport information',
  /** The warning when the page no longer matches its content hash. */
  mismatch: 'This page doesn’t match the published record.',
  mismatchAdvice: (organization: string) =>
    `Don’t rely on it; contact ${organization}.`,
  noDescription: 'No description yet.',
  category: 'Category',
  productionDate: 'Production date',
  noCoverImage: 'No cover image yet',
  material: 'Material',
  origin: 'Origin',
  /** A certification's state. */
  valid: 'Valid',
  expired: 'Expired',
  issued: 'Issued',
  expiredOn: 'Expired on',
  validUntil: 'Valid until',
  doesntExpire: 'Doesn’t expire',
  certificatePdf: 'Certificate PDF',
  noSustainability: 'No sustainability data yet',
  /** The water figure's unit. */
  litres: 'litres',
  notStated: 'Not stated',
  notFilledIn: 'Not filled in yet',
  notPublished: 'Not published yet',
  createdOnPublish: 'The passport ID and QR code are created on first publish.',
  passportId: 'Passport ID',
  created: 'Created',
  firstPublished: 'First published',
  status: 'Status',
  active: 'Active',
  verification: 'Verification',
  doesntMatch: 'Doesn’t match the published record',
  /** Followed by the hash's first 8 characters. */
  verifiedHash: 'Verified · content hash',
  qrAlt: 'QR code linking to this passport',
  scanToOpen: 'Scan to open this passport',
  privacy:
    'When this page is opened we record the time, IP address, browser, operating system, language and approximate country, to count visits.',
  poweredBy: 'Powered by DPP Studio',

  /** The page's title and description: tabs, search results, link previews. */
  meta: {
    notFound: 'Passport not found',
    gone: 'Passport no longer available',
    title: (product: string) => `${product} · Product Passport`,
    description: (product: string, organization: string) =>
      `The digital product passport of ${product} by ${organization}.`,
  },

  /** A link that leads nowhere any more (PassportGone). */
  gone: {
    withdrawnTitle: 'This passport is no longer available',
    withdrawnText: (organization: string, day: string) =>
      `${organization} withdrew this product on ${day}.`,
    notFoundTitle: 'We can’t find this passport',
    notFoundText: 'Check the link or scan the QR code again.',
  },

  pdfButton: {
    preparing: 'Preparing PDF…',
    /** For screen readers, while the button says the above. */
    preparingStatus: 'Preparing the PDF…',
    failed: 'Couldn’t create the PDF. Try again.',
  },

  /** The PDF's own words; the rest it shares with the page. */
  pdf: {
    mismatch: 'This passport doesn’t match its published record.',
    link: 'Link',
    // The certifications table's headings
    certification: 'Certification',
    issuer: 'Issuer',
    issued: 'Issued',
    validUntil: 'Valid until',
    // The documents table's headings
    type: 'Type',
    title: 'Title',
    documentsFromLink: 'Documents can be downloaded from the passport link.',
    generated: (day: string, version: number, url: string) =>
      `Generated ${day} from passport version ${version} · ${url}`,
    pageOf: (page: number, total: number) => `Page ${page} of ${total}`,
    /** The file is named after the SKU: "NVK-JKT-2041-passport.pdf". */
    fileWord: 'passport',
  },

  /** The back office's Passports page (PassportsView). */
  list: {
    title: 'Product Passports',
    summary: (all: number, active: number, withdrawn: number) =>
      all === 0
        ? '0 passports'
        : `${enPassports(all)} · ${enNumber(active)} active · ${enNumber(withdrawn)} withdrawn`,
    filter: 'Filter passports',
    tabs: { all: 'All', active: 'Active', withdrawn: 'Withdrawn' },
    loadFailed: 'Couldn’t load the passports.',
    /** After loadFailed, so it starts with a space. */
    reference: (requestId: string) => ` Reference ${requestId}.`,
    noneYet: 'No passports yet',
    goToProducts: 'Go to Products',
    appearWhenPublished: 'Passports appear here when you publish a product.',
    searchLabel: 'Search passports',
    searchPlaceholder: 'Search by product, SKU or passport ID',
    pastEnd: (page: number) => `Page ${page} is past the end`,
    firstPage: 'Go to the first page',
    matchesOnPages: (total: number, pages: number) =>
      `${enPassports(total)} match, on ${enNumber(pages)} ${pages === 1 ? 'page' : 'pages'}.`,
    noneMatch: (query: string) => `No passports match “${query}”`,
    /** Nothing in a tab, searched or not. */
    noneIn: {
      ALL: 'No passports',
      ACTIVE: 'No active passports',
      WITHDRAWN: 'No withdrawn passports',
    },
    /** Under noneMatch, when a tab narrowed the search. */
    among: {
      ACTIVE: 'Among the active passports.',
      WITHDRAWN: 'Among the withdrawn passports.',
    },
    clearSearch: 'Clear search',
    showAll: 'Show all passports',
    whenWithdrawn:
      'A passport is withdrawn when its product is deleted or unpublished.',
    whenActive: 'A passport is active while its product is published.',
    productDeleted: (day: string) => `Product deleted ${day}`,
    unpublishedOn: (day: string) => `Unpublished ${day}`,
    lastPublished: 'Last published',
    actions: 'Actions',
    showQr: (product: string) => `Show QR code for ${product}`,
    copyId: (product: string) => `Copy full passport ID for ${product}`,
    openPassport: (product: string) =>
      `Open passport for ${product} (opens in a new tab)`,
    downloadQr: (product: string) => `Download QR code for ${product}`,
    restoreProductOf: (product: string) => `Restore product ${product}`,
    restoreProduct: 'Restore product',
    openEditorFor: (product: string) => `Open editor for ${product}`,
    openEditor: 'Open editor',
    selected: 'Selected passport',
    downloadPng: 'Download PNG',
    downloadSvg: 'Download SVG',
    exportPdf: 'Export PDF',
    unpublish: 'Unpublish',
    /** In place of a deleted product's version history. */
    versionsAfterRestore:
      'Its versions show again once the product is restored.',
    loading: 'Loading passports',
  },
};

export const it: typeof en = {
  information: 'Informazioni',
  gallery: 'Galleria',
  onThisPage: 'In questa pagina',
  productInformation: 'Informazioni sul prodotto',
  passportInformation: 'Informazioni sul passaporto',
  mismatch: 'Questa pagina non corrisponde alla versione pubblicata.',
  mismatchAdvice: (organization) =>
    `Non farci affidamento: contatta ${organization}.`,
  noDescription: 'Ancora nessuna descrizione.',
  category: 'Categoria',
  productionDate: 'Data di produzione',
  noCoverImage: 'Ancora nessuna immagine di copertina',
  material: 'Materiale',
  origin: 'Origine',
  // "La certificazione": feminine.
  valid: 'Valida',
  expired: 'Scaduta',
  // Labels above a date: nouns, so no article ("il 9", "l’8") comes first.
  issued: 'Data di rilascio',
  expiredOn: 'Data di scadenza',
  validUntil: 'Data di scadenza',
  doesntExpire: 'Senza scadenza',
  certificatePdf: 'PDF del certificato',
  noSustainability: 'Ancora nessun dato di sostenibilità',
  litres: 'litri',
  notStated: 'Non indicato',
  notFilledIn: 'Non ancora compilato',
  notPublished: 'Non ancora pubblicato',
  createdOnPublish:
    'L’ID del passaporto e il codice QR vengono creati alla prima pubblicazione.',
  passportId: 'ID passaporto',
  created: 'Data di creazione',
  firstPublished: 'Prima pubblicazione',
  status: 'Stato',
  active: 'Attivo',
  verification: 'Verifica',
  doesntMatch: 'Non corrisponde alla versione pubblicata',
  verifiedHash: 'Verificato · impronta del contenuto',
  qrAlt: 'Codice QR che apre questo passaporto',
  scanToOpen: 'Scansiona per aprire questo passaporto',
  privacy:
    'Quando apri questa pagina registriamo l’ora, l’indirizzo IP, il browser, il sistema operativo, la lingua e il paese approssimativo, per contare le visite.',
  poweredBy: 'Realizzato con DPP Studio',

  meta: {
    notFound: 'Passaporto non trovato',
    gone: 'Passaporto non più disponibile',
    title: (product) => `${product} · Passaporto del prodotto`,
    description: (product, organization) =>
      `Il passaporto digitale del prodotto ${product} di ${organization}.`,
  },

  gone: {
    withdrawnTitle: 'Questo passaporto non è più disponibile',
    withdrawnText: (organization, day) =>
      `${organization} ha ritirato questo prodotto ${withArticle('il', day)}.`,
    notFoundTitle: 'Non troviamo questo passaporto',
    notFoundText: 'Controlla il link o scansiona di nuovo il codice QR.',
  },

  pdfButton: {
    preparing: 'Preparazione PDF…',
    preparingStatus: 'Preparazione del PDF in corso…',
    failed: 'Impossibile creare il PDF. Riprova.',
  },

  pdf: {
    mismatch: 'Questo passaporto non corrisponde alla versione pubblicata.',
    link: 'Link',
    certification: 'Certificazione',
    issuer: 'Ente certificatore',
    issued: 'Rilascio',
    validUntil: 'Scadenza',
    type: 'Tipo',
    title: 'Titolo',
    documentsFromLink: 'Puoi scaricare i documenti dal link del passaporto.',
    generated: (day, version, url) =>
      `Generato ${withArticle('il', day)} dalla versione ${version} del passaporto · ${url}`,
    pageOf: (page, total) => `Pagina ${page} di ${total}`,
    fileWord: 'passaporto',
  },

  list: {
    title: 'Passaporti dei prodotti',
    summary: (all, active, withdrawn) =>
      all === 0
        ? '0 passaporti'
        : `${itPassports(all)} · ${itNumber(active)} ${active === 1 ? 'attivo' : 'attivi'} · ${itNumber(withdrawn)} ${withdrawn === 1 ? 'ritirato' : 'ritirati'}`,
    filter: 'Filtra i passaporti',
    tabs: { all: 'Tutti', active: 'Attivi', withdrawn: 'Ritirati' },
    loadFailed: 'Impossibile caricare i passaporti.',
    reference: (requestId) => ` Riferimento ${requestId}.`,
    noneYet: 'Ancora nessun passaporto',
    goToProducts: 'Vai ai prodotti',
    appearWhenPublished:
      'I passaporti compaiono qui quando pubblichi un prodotto.',
    searchLabel: 'Cerca passaporti',
    searchPlaceholder: 'Cerca per prodotto, SKU o ID passaporto',
    pastEnd: (page) => `La pagina ${page} è oltre l’ultima`,
    firstPage: 'Vai alla prima pagina',
    matchesOnPages: (total, pages) =>
      `${itPassports(total)} ${total === 1 ? 'trovato' : 'trovati'}, su ${itNumber(pages)} ${pages === 1 ? 'pagina' : 'pagine'}.`,
    noneMatch: (query) => `Nessun passaporto corrisponde a “${query}”`,
    noneIn: {
      ALL: 'Nessun passaporto',
      ACTIVE: 'Nessun passaporto attivo',
      WITHDRAWN: 'Nessun passaporto ritirato',
    },
    among: {
      ACTIVE: 'Tra i passaporti attivi.',
      WITHDRAWN: 'Tra i passaporti ritirati.',
    },
    clearSearch: 'Cancella la ricerca',
    showAll: 'Mostra tutti i passaporti',
    whenWithdrawn:
      'Un passaporto viene ritirato quando il suo prodotto viene eliminato o non è più pubblicato.',
    whenActive: 'Un passaporto è attivo finché il suo prodotto è pubblicato.',
    productDeleted: (day) => `Prodotto eliminato ${withArticle('il', day)}`,
    unpublishedOn: (day) => `Ritirato ${withArticle('il', day)}`,
    lastPublished: 'Ultima pubblicazione',
    actions: 'Azioni',
    showQr: (product) => `Mostra il codice QR di ${product}`,
    copyId: (product) => `Copia l’ID completo del passaporto di ${product}`,
    openPassport: (product) =>
      `Apri il passaporto di ${product} (si apre in una nuova scheda)`,
    downloadQr: (product) => `Scarica il codice QR di ${product}`,
    restoreProductOf: (product) => `Ripristina il prodotto ${product}`,
    restoreProduct: 'Ripristina prodotto',
    openEditorFor: (product) => `Apri l’editor di ${product}`,
    openEditor: 'Apri editor',
    selected: 'Passaporto selezionato',
    downloadPng: 'Scarica PNG',
    downloadSvg: 'Scarica SVG',
    exportPdf: 'Esporta PDF',
    unpublish: 'Ritira il passaporto',
    versionsAfterRestore:
      'Le versioni tornano visibili quando il prodotto viene ripristinato.',
    loading: 'Caricamento dei passaporti',
  },
};
