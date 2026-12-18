/**
 * Words for publishing: the publish and withdraw dialogs, the QR code, the
 * passport preview, versions and compare. `it` has the type of `en`, so a
 * missing or misspelled key fails the build.
 */
export const en = {
  // Said in more than one place
  passportId: 'Passport ID',
  downloadQr: 'Download QR',
  qrCode: 'QR code',
  backToEditor: 'Back to editor',
  versionHistory: 'Version history',
  /** "Version 3": a heading, a breadcrumb. */
  versionN: (version: number) => `Version ${version}`,
  /** The publish button: "Publish v4". */
  publishV: (version: number) => `Publish v${version}`,
  /** Why Publish is disabled: the live version already shows the saved data. */
  nothingToPublish: (liveVersion: number) =>
    `Nothing new to publish since v${liveVersion}.`,

  /** The header's Publish dialog: confirm, blocked, then live. */
  publishDialog: {
    confirmFirst: (name: string) => `Publish ${name}?`,
    confirmNext: (version: number) => `Publish version ${version}?`,
    firstBody:
      'This creates its permanent passport ID and QR code and makes the passport public.',
    nextBody:
      'The public passport updates to your saved changes. The passport ID and QR code stay the same.',
    publishing: 'Publishing…',
    failed: 'Couldn’t publish. Try again.',
    checking: 'Checking what’s needed to publish',
    completeThese: 'Complete these before publishing:',
    live: (version: number) => `Version ${version} is live`,
    openPassport: 'Open passport',
    copyPassportId: 'Copy passport ID',
    frozen:
      'This version is frozen: later edits don’t change it until you publish again.',
  },

  /** Unpublish: the passport is withdrawn, the product a draft again. */
  unpublishDialog: {
    title: (name: string) => `Unpublish ${name}?`,
    body: (nextVersion: number) =>
      `Its public passport is withdrawn: the QR code and link show ‘This passport is no longer available’. The product stays as a draft and keeps its passport ID and QR code. Publishing again makes the passport active as version ${nextVersion}.`,
    confirm: 'Unpublish',
    done: (name: string) => `Unpublished “${name}”.`,
  },

  qrDialog: {
    alt: 'QR code linking to the product passport',
    downloadSvg: 'Download SVG',
    downloadPng: 'Download PNG',
    passportLink: 'Passport link',
    copyPassportLink: 'Copy passport link',
    /** Beside a withdrawn passport's greyed code, where its downloads were. */
    withdrawn:
      'This passport is withdrawn: its QR code and link show ‘This passport is no longer available’.',
  },

  /** The editor rail's "Product passport" card. */
  statusCard: {
    title: 'Product passport',
    active: 'Active',
    showQr: 'Show QR code',
    firstPublished: 'First published',
    status: 'Status',
    unpublished: 'Unpublished',
    lastVersion: 'Last version',
    passportIdKept: 'Passport ID · kept',
    publishAgain: (nextVersion: number) =>
      `Publishing again makes this passport active as v${nextVersion}.`,
    copyLink: 'Copy link',
    linkCopied: 'Link copied',
    passportLinkCopied: 'Passport link copied',
    createdOnFirstPublish: 'Created on first publish',
    neverPublished: 'Draft · never published',
    notCreated: 'Not created yet',
  },

  /** The editor rail's "Ready to publish" card. */
  readyCard: {
    title: 'Ready to publish',
    ready: 'Ready',
    needed: (count: number) => `${count} needed`,
    done: 'Done',
    missing: 'Missing',
    needsALook: 'Needs a look',
    optional: 'Optional',
    checking: 'Checking what publishing needs',
  },

  /** The editor's Preview tab. */
  preview: {
    notice: 'Preview of your saved changes. Not public until you publish.',
    width: 'Preview width',
    desktop: 'Desktop',
    mobile: 'Mobile',
    failed: 'Couldn’t load the preview.',
    loading: 'Loading the preview',
    unassigned: '(assigned when published)',
    address: 'Passport address',
    region: 'Passport preview',
  },

  /** The Version history drawer. */
  history: {
    loading: 'Loading versions',
    failed: 'Couldn’t load the versions.',
    list: 'Versions',
    pending: 'Saved changes, not yet published',
    lastSaved: (when: string, who: string) => `Last saved ${when} by ${who}`,
    compareWithLive: 'Compare with live',
    none: 'No versions yet. The first publish creates version 1.',
    live: 'Live',
    view: 'View',
    viewLabel: (version: number) => `View version ${version}`,
    compareWithPrevious: 'Compare with previous',
    compareWithPreviousLabel: (version: number) =>
      `Compare with previous: version ${version - 1} to ${version}`,
  },

  /** One past version, and a version that doesn't exist. */
  pastVersion: {
    publishedBy: (version: number, date: string, who: string) =>
      `Version ${version} · published ${date} by ${who}.`,
    isLive: 'This is the live passport.',
    notLive: (liveVersion: number) =>
      `This isn’t the live passport; the live version is ${liveVersion}.`,
    notLiveWithdrawn:
      'This isn’t the live passport: the passport is withdrawn.',
    backOfficeOnly:
      'Only the back office can see past versions. The public page always shows the live one.',
    breadcrumb: 'Breadcrumb',
    notFound: 'This version doesn’t exist.',
    hasVersions: (name: string, latest: number) =>
      `${name} has versions 1 to ${latest}.`,
    notPublished: (name: string) => `${name} hasn’t been published yet.`,
    loading: 'Loading version',
  },

  /** The Compare page. */
  compare: {
    title: (from: number, to: number) => `Compare v${from} → v${to}`,
    savedTitle: (from: number, live: boolean) =>
      `${live ? `Live (v${from})` : `v${from}`} → saved changes`,
    /** The saved side, in the cover image's "After · saved". */
    saved: 'saved',
    /** "v2 (live)" */
    version: (version: number, live: boolean) =>
      `v${version}${live ? ' (live)' : ''}`,
    pendingSaved: (when: string, who: string) =>
      `saved ${when} by ${who} · not yet published`,
    nothingPending: 'saved changes · nothing new to publish',
    /** Saved data a publish would change, though no product change is pending (a new company profile). */
    savedChanges: 'saved changes',
    removed: 'Removed',
    added: 'Added',
    onlyChanged: 'Only changed sections are expanded.',
    /** `live`: version `from` is the live one, so a publish would only repeat it. */
    sameAsSaved: (from: number, live: boolean) =>
      `The saved data is what version ${from} shows${live ? ': nothing new to publish' : ''}.`,
    sameContent: (from: number, to: number) =>
      `Versions ${from} and ${to} show the same content.`,
    noChanges: 'No changes',
    sections: {
      general: 'General',
      materials: 'Materials',
      sustainability: 'Sustainability',
      certifications: 'Certifications',
      documents: 'Documents',
      images: 'Images',
      organization: 'Organization',
    },
    description: 'Description',
    /** Totals, already formatted: "100". */
    totalSame: (total: string) => `Both versions total ${total}%.`,
    totalChanged: (before: string, after: string) =>
      `The total went from ${before}% to ${after}%.`,
    organizationNote: 'The organization’s profile, as each version froze it.',
    notSet: 'not set',
    /** After an item's name: "PU coating removed". Italian agrees with the noun. */
    marks: {
      materials: { added: 'added', removed: 'removed' },
      certifications: { added: 'added', removed: 'removed' },
      documents: { added: 'added', removed: 'removed' },
    },
    coverDescription: 'Cover image description',
    cover: {
      added: 'Cover image added',
      removed: 'Cover image removed',
      replaced: 'Cover image replaced',
    },
    before: (label: string) => `Before · ${label}`,
    after: (label: string) => `After · ${label}`,
    galleryAdded: (count: number) =>
      count === 1 ? 'Gallery image added' : `${count} gallery images added`,
    galleryRemoved: (count: number) =>
      count === 1 ? 'Gallery image removed' : `${count} gallery images removed`,
    galleryReordered: 'Gallery order changed',
    /** `position` counts from 1, in the newer gallery. */
    galleryDescription: (position: number) =>
      `Gallery image ${position} description`,
  },

  /** What changed, field by field (versions/diff.ts). */
  changes: {
    name: 'Name',
    sku: 'SKU',
    serialNumber: 'Serial number',
    category: 'Category',
    productionDate: 'Production date',
    countryOfOrigin: 'Country of origin',
    origin: 'Origin',
    recyclable: 'Recyclable',
    yes: 'Yes',
    no: 'No',
    carbonFootprint: 'Carbon footprint',
    waterConsumption: 'Water consumption',
    /** After the number, with its space: "86 litres". */
    litres: ' litres',
    recycledMaterial: 'Recycled material',
    repairabilityScore: 'Repairability score',
    recyclableProduct: 'Recyclable product',
    validUntil: (date: string) => `valid until ${date}`,
    noExpiry: 'no expiry date',
    issuedBy: 'Issued by',
    issued: 'Issued',
    validUntilLabel: 'Valid until',
    certificate: 'Certificate',
    title: 'Title',
    file: 'File',
    website: 'Website',
    brandColour: 'Brand colour',
    logo: 'Logo',
    newLogo: 'New logo',
  },
};

export const it: typeof en = {
  passportId: 'ID passaporto',
  downloadQr: 'Scarica QR',
  qrCode: 'Codice QR',
  backToEditor: 'Torna all’editor',
  versionHistory: 'Cronologia versioni',
  versionN: (version) => `Versione ${version}`,
  publishV: (version) => `Pubblica v${version}`,
  nothingToPublish: (liveVersion) =>
    `Niente di nuovo da pubblicare rispetto alla v${liveVersion}.`,

  publishDialog: {
    confirmFirst: (name) => `Vuoi pubblicare ${name}?`,
    confirmNext: (version) => `Vuoi pubblicare la versione ${version}?`,
    firstBody:
      'Crea l’ID permanente del passaporto e il codice QR, e rende pubblico il passaporto.',
    nextBody:
      'Il passaporto pubblico si aggiorna con le modifiche salvate. L’ID del passaporto e il codice QR restano gli stessi.',
    publishing: 'Pubblicazione…',
    failed: 'Pubblicazione non riuscita. Riprova.',
    checking: 'Verifica di cosa serve per pubblicare',
    completeThese: 'Completa questi punti prima di pubblicare:',
    live: (version) => `La versione ${version} è online`,
    openPassport: 'Apri passaporto',
    copyPassportId: 'Copia ID passaporto',
    frozen:
      'Questa versione è bloccata: le modifiche successive non la cambiano finché non pubblichi di nuovo.',
  },

  unpublishDialog: {
    title: (name) => `Vuoi ritirare ${name}?`,
    body: (nextVersion) =>
      `Il passaporto pubblico viene ritirato: il codice QR e il link mostrano ‘Questo passaporto non è più disponibile’. Il prodotto torna in bozza e mantiene l’ID del passaporto e il codice QR. Una nuova pubblicazione riattiva il passaporto come versione ${nextVersion}.`,
    confirm: 'Ritira',
    done: (name) => `Hai ritirato “${name}”.`,
  },

  qrDialog: {
    alt: 'Codice QR che porta al passaporto del prodotto',
    downloadSvg: 'Scarica SVG',
    downloadPng: 'Scarica PNG',
    passportLink: 'Link del passaporto',
    copyPassportLink: 'Copia il link del passaporto',
    withdrawn:
      'Questo passaporto è ritirato: il codice QR e il link mostrano ‘Questo passaporto non è più disponibile’.',
  },

  statusCard: {
    title: 'Passaporto del prodotto',
    active: 'Attivo',
    showQr: 'Mostra il codice QR',
    firstPublished: 'Prima pubblicazione',
    status: 'Stato',
    unpublished: 'Ritiro',
    lastVersion: 'Ultima versione',
    passportIdKept: 'ID passaporto · mantenuto',
    publishAgain: (nextVersion) =>
      `Una nuova pubblicazione riattiva il passaporto come v${nextVersion}.`,
    copyLink: 'Copia link',
    linkCopied: 'Link copiato',
    passportLinkCopied: 'Link del passaporto copiato',
    createdOnFirstPublish: 'Creato alla prima pubblicazione',
    neverPublished: 'Bozza · mai pubblicato',
    notCreated: 'Non ancora creato',
  },

  readyCard: {
    title: 'Pronto da pubblicare',
    ready: 'Pronto',
    needed: (count) => (count === 1 ? 'Manca 1' : `Mancano ${count}`),
    done: 'Fatto',
    missing: 'Mancante',
    needsALook: 'Da controllare',
    optional: 'Facoltativi',
    checking: 'Verifica di cosa serve per pubblicare',
  },

  preview: {
    notice:
      'Anteprima delle modifiche salvate. Non è pubblica finché non pubblichi.',
    width: 'Larghezza dell’anteprima',
    desktop: 'Desktop',
    mobile: 'Mobile',
    failed: 'Impossibile caricare l’anteprima.',
    loading: 'Caricamento dell’anteprima',
    unassigned: '(assegnato alla pubblicazione)',
    address: 'Indirizzo del passaporto',
    region: 'Anteprima del passaporto',
  },

  history: {
    loading: 'Caricamento delle versioni',
    failed: 'Impossibile caricare le versioni.',
    list: 'Versioni',
    pending: 'Modifiche salvate, non ancora pubblicate',
    lastSaved: (when, who) => `Salvate l’ultima volta ${when} da ${who}`,
    compareWithLive: 'Confronta con la versione online',
    none: 'Ancora nessuna versione. La prima pubblicazione crea la versione 1.',
    live: 'Online',
    view: 'Visualizza',
    viewLabel: (version) => `Visualizza la versione ${version}`,
    compareWithPrevious: 'Confronta con la precedente',
    compareWithPreviousLabel: (version) =>
      `Confronta con la precedente: dalla versione ${version - 1} alla ${version}`,
  },

  pastVersion: {
    // "pubblicata il 9 dic" but "l’8 dic": with the date last, no article.
    publishedBy: (version, date, who) =>
      `Versione ${version} · pubblicata da ${who}, ${date}.`,
    isLive: 'Questo è il passaporto online.',
    notLive: (liveVersion) =>
      `Questo non è il passaporto online: quella online è la versione ${liveVersion}.`,
    notLiveWithdrawn:
      'Questo non è il passaporto online: il passaporto è stato ritirato.',
    backOfficeOnly:
      'Solo il back office vede le versioni precedenti. La pagina pubblica mostra sempre quella online.',
    breadcrumb: 'Percorso di navigazione',
    notFound: 'Questa versione non esiste.',
    hasVersions: (name, latest) =>
      latest === 1
        ? `${name} ha solo la versione 1.`
        : `${name} ha le versioni da 1 a ${latest}.`,
    notPublished: (name) =>
      `Non c’è ancora nessuna versione pubblicata di ${name}.`,
    loading: 'Caricamento della versione',
  },

  compare: {
    title: (from, to) => `Confronta v${from} → v${to}`,
    savedTitle: (from, live) =>
      `${live ? `Online (v${from})` : `v${from}`} → modifiche salvate`,
    saved: 'modifiche salvate',
    version: (version, live) => `v${version}${live ? ' (online)' : ''}`,
    pendingSaved: (when, who) =>
      `modifiche salvate ${when} da ${who} · non ancora pubblicate`,
    nothingPending: 'modifiche salvate · niente di nuovo da pubblicare',
    savedChanges: 'modifiche salvate',
    removed: 'Rimosso',
    added: 'Aggiunto',
    onlyChanged: 'Solo le sezioni modificate sono espanse.',
    sameAsSaved: (from, live) =>
      `I dati salvati sono quelli della versione ${from}${live ? ': niente di nuovo da pubblicare' : ''}.`,
    sameContent: (from, to) =>
      `Le versioni ${from} e ${to} hanno lo stesso contenuto.`,
    noChanges: 'Nessuna modifica',
    sections: {
      general: 'Generale',
      materials: 'Materiali',
      sustainability: 'Sostenibilità',
      certifications: 'Certificazioni',
      documents: 'Documenti',
      images: 'Immagini',
      organization: 'Organizzazione',
    },
    description: 'Descrizione',
    totalSame: (total) => `In entrambe le versioni il totale è ${total}%.`,
    // "dal 96%" but "dall’80%": an arrow, like the rest of the page, needs no article.
    totalChanged: (before, after) =>
      `Il totale cambia: ${before}% → ${after}%.`,
    organizationNote:
      'Il profilo dell’organizzazione, come fissato in ogni versione.',
    notSet: 'non impostato',
    marks: {
      materials: { added: 'aggiunto', removed: 'rimosso' },
      certifications: { added: 'aggiunta', removed: 'rimossa' },
      documents: { added: 'aggiunto', removed: 'rimosso' },
    },
    coverDescription: 'Descrizione dell’immagine di copertina',
    cover: {
      added: 'Immagine di copertina aggiunta',
      removed: 'Immagine di copertina rimossa',
      replaced: 'Immagine di copertina sostituita',
    },
    before: (label) => `Prima · ${label}`,
    after: (label) => `Dopo · ${label}`,
    galleryAdded: (count) =>
      count === 1
        ? 'Immagine della galleria aggiunta'
        : `${count} immagini della galleria aggiunte`,
    galleryRemoved: (count) =>
      count === 1
        ? 'Immagine della galleria rimossa'
        : `${count} immagini della galleria rimosse`,
    galleryReordered: 'Ordine della galleria modificato',
    galleryDescription: (position) =>
      `Descrizione dell’immagine ${position} della galleria`,
  },

  changes: {
    name: 'Nome',
    sku: 'SKU',
    serialNumber: 'Numero di serie',
    category: 'Categoria',
    productionDate: 'Data di produzione',
    countryOfOrigin: 'Paese di origine',
    origin: 'Origine',
    recyclable: 'Riciclabile',
    yes: 'Sì',
    no: 'No',
    carbonFootprint: 'Impronta di carbonio',
    waterConsumption: 'Consumo di acqua',
    litres: ' litri',
    recycledMaterial: 'Materiale riciclato',
    repairabilityScore: 'Indice di riparabilità',
    recyclableProduct: 'Prodotto riciclabile',
    // "fino al 9 giu" but "fino all’8 giu": a noun needs no article.
    validUntil: (date) => `scadenza ${date}`,
    noExpiry: 'senza scadenza',
    issuedBy: 'Rilasciata da',
    issued: 'Data di rilascio',
    validUntilLabel: 'Scadenza',
    certificate: 'Certificato',
    title: 'Titolo',
    file: 'File',
    website: 'Sito web',
    brandColour: 'Colore del brand',
    logo: 'Logo',
    newLogo: 'Nuovo logo',
  },
};
