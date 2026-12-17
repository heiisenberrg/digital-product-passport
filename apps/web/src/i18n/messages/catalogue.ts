import { formatsFor } from '@/i18n/format';
import { withArticle } from '@/i18n/italian';

/**
 * Words for the product list: filters, quick search, new product and deleted
 * products, plus the editor's section names, the publish checklist and the
 * document slots (sections.ts, readiness.ts, api.ts). `it` has the type of
 * `en`, so a missing or misspelled key fails the build.
 */

// Counts in each language's digits: "1,234" · "1.234".
const enNumber = formatsFor('en').number;
const itNumber = formatsFor('it').number;

/** "1 product", "12 products": the noun the count needs. */
function enCount(n: number, one: string, many: string): string {
  return `${enNumber(n)} ${n === 1 ? one : many}`;
}

function itCount(n: number, one: string, many: string): string {
  return `${itNumber(n)} ${n === 1 ? one : many}`;
}

export const en = {
  // Both lists
  newProduct: 'New product',
  /** After "Couldn’t load the products.": the request's ID, for support. */
  reference: (requestId: string) => `Reference ${requestId}.`,
  pastTheEnd: (page: number) => `Page ${page} is past the end`,
  firstPage: 'Go to the first page',
  image: 'Image',
  productName: 'Product name',
  actions: 'Actions',
  /** A category archived since. */
  archived: (category: string) => `${category} (archived)`,

  /** A product's status pill, beyond Draft and Published. */
  status: {
    changesPending: 'Published · changes pending',
    compareChanges: 'Compare the saved changes with the live passport',
  },

  /** The Products page. */
  list: {
    productCount: (n: number) => enCount(n, 'product', 'products'),
    publishedCount: (n: number) => `${enNumber(n)} published`,
    draftCount: (n: number) => enCount(n, 'draft', 'drafts'),
    changesPendingCount: (n: number) => `${enNumber(n)} with changes pending`,
    loadFailed: 'Couldn’t load the products.',
    emptyTitle: 'No products yet',
    createFirst: 'Create your first product',
    emptyBody:
      'Add a product with its materials, sustainability data, certifications and documents. Publishing it creates the passport and its QR code.',
    pastTheEndBody: (total: number, pages: number) =>
      `${enCount(total, 'product', 'products')} match, on ${enCount(pages, 'page', 'pages')}.`,
    skuSerial: 'SKU · serial',
    qrCode: 'QR code',
    onPublish: 'On publish',
    notPublished: 'Not published',
    /** "7 of 48" in bold, then "products match". */
    matchCount: (total: number, all: number) => ({
      matched: `${enNumber(total)} of ${enNumber(all)}`,
      rest: total === 1 ? 'product matches' : 'products match',
    }),
    noMatchFor: (q: string) => `No products match “${q}”`,
    noMatchForFilters: 'No products match these filters',
    clearSearch: 'Clear search',
    clearFilters: 'Clear filters',
    edited: (date: string) => `Edited ${date}`,
    passportWithdrawn: 'Passport withdrawn',
    loading: 'Loading products',
  },

  /** A product's actions: the table's buttons and the phone card's menu. */
  row: {
    editOf: (name: string) => `Edit ${name}`,
    openPassport: 'Open passport',
    openPassportOf: (name: string) =>
      `Open the passport of ${name} (opens in a new tab)`,
    downloadQr: 'Download QR code',
    downloadQrOf: (name: string) => `Download QR code for ${name}`,
    showQrOf: (name: string) => `Show QR code for ${name}`,
    deleteOf: (name: string) => `Delete ${name}`,
    moreActionsFor: (name: string) => `More actions for ${name}`,
    actionsFor: (name: string) => `Actions for ${name}`,
    // Why a passport action is off: the tooltip, and a few words.
    withdrawnTip: 'The passport is withdrawn. Publish again to make it public.',
    withdrawnShort: 'passport withdrawn',
    unpublishedTip: 'Available after publishing',
    unpublishedShort: 'available after publishing',
    afterPublishing: 'after publishing',
  },

  /** The search card above the list, and its filters. */
  filters: {
    searchLabel: 'Search products',
    searchPlaceholder: 'Search by name, SKU or serial number',
    status: 'Status',
    category: 'Category',
    // The value field's placeholder, per filter.
    findStatus: 'Find a status',
    findCategory: 'Find a category',
    findCountry: 'Find a country of origin',
    removeOf: (label: string) => `Remove filter ${label}`,
    clearAll: 'Clear all',
    add: 'Add filter',
    filterBy: 'Filter by',
    nothingMatches: 'Nothing matches',
  },

  /** The header's quick search. */
  quickSearch: {
    label: 'Search products',
    searching: 'Searching…',
    noMatchesFor: (q: string) => `No matches for “${q}”`,
    found: (n: number) => `${enCount(n, 'product', 'products')} found`,
    matches: 'Product matches',
    searchAllFor: (q: string) => `Search all products for “${q}” →`,
    // The keyboard hints under the list.
    enter: 'Enter',
    move: 'move',
    open: 'open',
    close: 'close',
  },

  /** "Active · Deleted (2)", for administrators. */
  nav: {
    label: 'Product list',
    active: 'Active',
    deleted: 'Deleted',
    deletedCount: (n: number) => `Deleted (${enNumber(n)})`,
  },

  /** The grey tag after an editor field's label. */
  neededToPublish: 'Needed to publish',

  /** Products › Deleted. */
  deleted: {
    subtitle: 'Deleted products · administrators only',
    intro:
      'Deleted products keep their scan history. Restoring one makes its passport active again with the same ID and QR code.',
    loadFailed: 'Couldn’t load the deleted products.',
    emptyTitle: 'No deleted products',
    backToProducts: 'Back to products',
    emptyBody:
      'A product an administrator deletes shows here, and can be restored.',
    pastTheEndBody: (total: number, pages: number) =>
      `${enCount(total, 'deleted product', 'deleted products')}, on ${enCount(pages, 'page', 'pages')}.`,
    sku: 'SKU',
    deletedColumn: 'Deleted',
    deletedOn: (date: string) => `Deleted ${date}`,
    noPassport: 'No passport · never published',
    restoreOf: (name: string) => `Restore ${name}`,
    loading: 'Loading deleted products',
  },

  /** "Delete Arctic Trail Shell Jacket?" */
  deleteDialog: {
    title: (name: string) => `Delete ${name}?`,
    confirm: 'Delete product',
    published:
      'Its passport is withdrawn: the QR code and link will show ‘This passport is no longer available’. Scan history is kept.',
    draft:
      'It has never been published, so no passport or QR code is affected.',
    cantUndo: 'You can’t undo this in the app.',
    done: (name: string) => `Deleted “${name}”.`,
  },

  /** "Restore Fjord Fleece Mid Layer?" */
  restoreDialog: {
    title: (name: string) => `Restore ${name}?`,
    ok: 'OK',
    confirm: 'Restore product',
    /** When the API refuses; its own sentence goes with it. */
    cantRestore: 'Can’t restore',
    neverPublished:
      'It returns to your product list as a draft. It was never published, so it has no passport.',
    asItWas: (version: number) =>
      `It returns to your product list as it was. Its passport becomes active again with the same ID, QR code and version ${version}.`,
    staysWithdrawn:
      'It returns to your product list as a draft. Its passport stays withdrawn until you publish it again.',
    done: (name: string) => `Restored “${name}”.`,
  },

  /** The product editor's tabs (sections.ts). */
  sections: {
    general: 'General information',
    materials: 'Materials',
    sustainability: 'Sustainability',
    certifications: 'Certifications',
    documents: 'Documents',
    images: 'Images',
    preview: 'Preview',
  },

  /** What publishing needs (readiness.ts). */
  readiness: {
    thingsNeeded: (n: number) =>
      `${n} ${n === 1 ? 'thing' : 'things'} needed to publish`,
    basics: 'Name, SKU, serial number, category',
    details: 'Description, production date, country of origin',
    coverImage: 'Cover image',
    sustainability: 'Sustainability · all 5 fields',
    materials: 'Materials total 100%',
    missing: 'Missing',
    filledOf5: (filled: number) => `${filled} of 5`,
    noMaterials: 'None added · optional',
    certifications: 'Certifications',
    certificationsCount: (n: number) => `Certifications · ${n}`,
    noCertifications: 'None',
    expired: (n: number) => `${n} expired`,
    valid: 'Valid',
    allValid: 'All valid',
    documents: 'Documents',
    documentsCount: (n: number) => `Documents · ${n} of 3`,
    noDocuments: 'None',
    galleryImages: 'Gallery images',
    noGalleryImages: 'None',
    // The blocked publish dialog: each missing thing, and where it stands.
    detailNames: {
      description: 'Description',
      productionDate: 'Production date',
      originCountry: 'Country of origin',
    },
    and: 'and',
    sustainabilityNow: (filled: number) =>
      `Sustainability · all 5 fields (now ${filled} of 5)`,
    materialsNow: (percent: string) => `Materials total 100% (now ${percent})`,
  },

  /** The passport's download slots (api.ts DOCUMENT_NAMES). */
  documentNames: {
    user_manual: 'User manual',
    warranty: 'Warranty',
    technical_datasheet: 'Technical datasheet',
  },
};

export const it: typeof en = {
  newProduct: 'Nuovo prodotto',
  reference: (requestId) => `Riferimento: ${requestId}.`,
  pastTheEnd: (page) => `La pagina ${page} è oltre l’ultima`,
  firstPage: 'Vai alla prima pagina',
  image: 'Immagine',
  productName: 'Nome prodotto',
  actions: 'Azioni',
  // "Categoria" is feminine.
  archived: (category) => `${category} (archiviata)`,

  status: {
    changesPending: 'Pubblicato · modifiche in attesa',
    compareChanges: 'Confronta le modifiche salvate con il passaporto online',
  },

  list: {
    productCount: (n) => itCount(n, 'prodotto', 'prodotti'),
    publishedCount: (n) => itCount(n, 'pubblicato', 'pubblicati'),
    draftCount: (n) => itCount(n, 'bozza', 'bozze'),
    changesPendingCount: (n) => `${itNumber(n)} con modifiche in attesa`,
    loadFailed: 'Impossibile caricare i prodotti.',
    emptyTitle: 'Ancora nessun prodotto',
    createFirst: 'Crea il tuo primo prodotto',
    emptyBody:
      'Aggiungi un prodotto con materiali, dati di sostenibilità, certificazioni e documenti. Pubblicandolo crei il passaporto e il suo codice QR.',
    pastTheEndBody: (total, pages) =>
      `${itCount(total, 'prodotto trovato', 'prodotti trovati')}, in ${itCount(pages, 'pagina', 'pagine')}.`,
    skuSerial: 'SKU · n. di serie',
    qrCode: 'Codice QR',
    onPublish: 'Alla pubblicazione',
    notPublished: 'Non pubblicato',
    // "7 su 48 prodotti corrispondono": the noun agrees with the 48, the
    // verb with the 7.
    matchCount: (total, all) => ({
      matched: `${itNumber(total)} su ${itNumber(all)}`,
      rest: `${all === 1 ? 'prodotto' : 'prodotti'} ${total === 1 ? 'corrisponde' : 'corrispondono'}`,
    }),
    noMatchFor: (q) => `Nessun prodotto corrisponde a “${q}”`,
    noMatchForFilters: 'Nessun prodotto corrisponde a questi filtri',
    clearSearch: 'Cancella la ricerca',
    clearFilters: 'Rimuovi i filtri',
    edited: (date) => `Modificato ${withArticle('il', date)}`,
    passportWithdrawn: 'Passaporto ritirato',
    loading: 'Caricamento dei prodotti',
  },

  row: {
    editOf: (name) => `Modifica ${name}`,
    openPassport: 'Apri il passaporto',
    openPassportOf: (name) =>
      `Apri il passaporto di ${name} (si apre in una nuova scheda)`,
    downloadQr: 'Scarica il codice QR',
    downloadQrOf: (name) => `Scarica il codice QR di ${name}`,
    showQrOf: (name) => `Mostra il codice QR di ${name}`,
    deleteOf: (name) => `Elimina ${name}`,
    moreActionsFor: (name) => `Altre azioni per ${name}`,
    actionsFor: (name) => `Azioni per ${name}`,
    withdrawnTip:
      'Il passaporto è ritirato. Pubblica di nuovo per renderlo visibile.',
    withdrawnShort: 'passaporto ritirato',
    unpublishedTip: 'Disponibile dopo la pubblicazione',
    unpublishedShort: 'disponibile dopo la pubblicazione',
    afterPublishing: 'dopo la pubblicazione',
  },

  filters: {
    searchLabel: 'Cerca prodotti',
    searchPlaceholder: 'Cerca per nome, SKU o numero di serie',
    status: 'Stato',
    category: 'Categoria',
    // Each with the article its noun needs.
    findStatus: 'Cerca uno stato',
    findCategory: 'Cerca una categoria',
    findCountry: 'Cerca un paese di origine',
    removeOf: (label) => `Rimuovi il filtro ${label}`,
    clearAll: 'Cancella tutto',
    add: 'Aggiungi filtro',
    filterBy: 'Filtra per',
    nothingMatches: 'Nessun risultato',
  },

  quickSearch: {
    label: 'Cerca prodotti',
    searching: 'Ricerca in corso…',
    noMatchesFor: (q) => `Nessun risultato per “${q}”`,
    found: (n) => itCount(n, 'prodotto trovato', 'prodotti trovati'),
    matches: 'Prodotti trovati',
    searchAllFor: (q) => `Cerca “${q}” in tutti i prodotti →`,
    // The key's name on an Italian keyboard.
    enter: 'Invio',
    move: 'sposta',
    open: 'apri',
    close: 'chiudi',
  },

  nav: {
    label: 'Elenco prodotti',
    active: 'Attivi',
    deleted: 'Eliminati',
    deletedCount: (n) => `Eliminati (${itNumber(n)})`,
  },

  neededToPublish: 'Necessario per pubblicare',

  deleted: {
    subtitle: 'Prodotti eliminati · solo amministratori',
    intro:
      'I prodotti eliminati conservano lo storico delle scansioni. Se ne ripristini uno, il suo passaporto torna attivo con lo stesso ID e lo stesso codice QR.',
    loadFailed: 'Impossibile caricare i prodotti eliminati.',
    emptyTitle: 'Nessun prodotto eliminato',
    backToProducts: 'Torna ai prodotti',
    emptyBody:
      'I prodotti eliminati da un amministratore compaiono qui e si possono ripristinare.',
    pastTheEndBody: (total, pages) =>
      `${itCount(total, 'prodotto eliminato', 'prodotti eliminati')}, in ${itCount(pages, 'pagina', 'pagine')}.`,
    sku: 'SKU',
    deletedColumn: 'Eliminato',
    deletedOn: (date) => `Eliminato ${withArticle('il', date)}`,
    noPassport: 'Nessun passaporto · mai pubblicato',
    restoreOf: (name) => `Ripristina ${name}`,
    loading: 'Caricamento dei prodotti eliminati',
  },

  deleteDialog: {
    title: (name) => `Eliminare ${name}?`,
    confirm: 'Elimina prodotto',
    published:
      'Il suo passaporto verrà ritirato: il codice QR e il link mostreranno ‘Questo passaporto non è più disponibile’. Lo storico delle scansioni resta.',
    draft:
      'Non è mai stato pubblicato: nessun passaporto o codice QR ne risente.',
    cantUndo: 'Non puoi annullare l’operazione dall’app.',
    done: (name) => `“${name}” eliminato.`,
  },

  restoreDialog: {
    title: (name) => `Ripristinare ${name}?`,
    ok: 'OK',
    confirm: 'Ripristina prodotto',
    cantRestore: 'Impossibile ripristinare',
    neverPublished:
      'Torna nel tuo elenco prodotti come bozza. Non è mai stato pubblicato, quindi non ha un passaporto.',
    asItWas: (version) =>
      `Torna nel tuo elenco prodotti così com’era. Il suo passaporto si riattiva con lo stesso ID, lo stesso codice QR e la versione ${version}.`,
    staysWithdrawn:
      'Torna nel tuo elenco prodotti come bozza. Il suo passaporto resta ritirato finché non lo pubblichi di nuovo.',
    done: (name) => `“${name}” ripristinato.`,
  },

  sections: {
    general: 'Informazioni generali',
    materials: 'Materiali',
    sustainability: 'Sostenibilità',
    certifications: 'Certificazioni',
    documents: 'Documenti',
    images: 'Immagini',
    preview: 'Anteprima',
  },

  readiness: {
    thingsNeeded: (n) =>
      n === 1
        ? 'Manca 1 elemento per pubblicare'
        : `Mancano ${n} elementi per pubblicare`,
    basics: 'Nome, SKU, numero di serie, categoria',
    details: 'Descrizione, data di produzione, paese di origine',
    coverImage: 'Immagine di copertina',
    sustainability: 'Sostenibilità · tutti e 5 i campi',
    materials: 'Materiali · totale 100%',
    missing: 'Mancante',
    filledOf5: (filled) => `${filled} su 5`,
    noMaterials: 'Nessuno aggiunto · facoltativo',
    certifications: 'Certificazioni',
    certificationsCount: (n) => `Certificazioni · ${n}`,
    // "None" takes the gender of what it counts.
    noCertifications: 'Nessuna',
    expired: (n) => (n === 1 ? '1 scaduta' : `${n} scadute`),
    valid: 'Valida',
    allValid: 'Tutte valide',
    documents: 'Documenti',
    documentsCount: (n) => `Documenti · ${n} su 3`,
    noDocuments: 'Nessuno',
    galleryImages: 'Immagini della galleria',
    noGalleryImages: 'Nessuna',
    detailNames: {
      description: 'Descrizione',
      productionDate: 'Data di produzione',
      originCountry: 'Paese di origine',
    },
    and: 'e',
    sustainabilityNow: (filled) =>
      `Sostenibilità · tutti e 5 i campi (ora ${filled} su 5)`,
    materialsNow: (percent) => `Materiali · totale 100% (ora ${percent})`,
  },

  documentNames: {
    user_manual: 'Manuale d’uso',
    warranty: 'Garanzia',
    technical_datasheet: 'Scheda tecnica',
  },
};
