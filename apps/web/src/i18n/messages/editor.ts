/**
 * Words for the product editor's forms: general, materials, sustainability,
 * images, documents and certifications. `it` has the type of `en`, so a
 * missing or misspelled key fails the build.
 */
export const en = {
  // Shared by several tabs
  saveChanges: 'Save changes',
  changesSaved: 'Changes saved.',
  liveOnPublish: 'Saved changes go live when you publish again.',
  deleteProduct: 'Delete product',
  chooseFile: 'choose a file',
  /** "e.g. Warranty", in a field's placeholder. */
  example: (text: string) => `e.g. ${text}`,
  /** A share of 100 with the language's decimal mark: "99.5%". */
  percent: (value: number) => `${value}%`,
  atMostTwoDecimals: 'Use at most two decimals.',

  /** Around every tab: the loading, missing and failed states, and the rail. */
  page: {
    passportStatus: 'Passport status',
    notFound: 'This product doesn’t exist or was deleted.',
    backToProducts: 'Back to Products',
    loadError: 'Couldn’t load this product.',
    loadingProduct: 'Loading product',
  },

  /** Breadcrumb, title, status, actions and tabs. */
  header: {
    newProduct: 'New product',
    breadcrumb: 'Breadcrumb',
    newProductHint:
      'Fill in the required fields and create the product. You can publish later.',
    draftWithdrawn: 'Draft · passport withdrawn',
    publishedVersion: (version: number) => `Published · v${version}`,
    neverPublished: 'Never published',
    sections: 'Editor sections',
    createFirst: 'Create the product first',
    createFirstToUnlock: 'Create the product first to unlock the other tabs.',
    /** The tabs, by section key (sections.ts). */
    tabs: {
      general: 'General information',
      materials: 'Materials',
      sustainability: 'Sustainability',
      certifications: 'Certifications',
      documents: 'Documents',
      images: 'Images',
      preview: 'Preview',
    },
    thingsNeeded: (count: number) =>
      `${count} ${count === 1 ? 'thing' : 'things'} needed to publish`,
    versionHistory: 'Version history',
    exportPdf: 'Export PDF',
    openPassport: 'Open passport',
    passportWithdrawn:
      'The passport is withdrawn. Publish again to make it public.',
    afterFirstPublish: 'Available after the first publish',
    publishVersion: (version: number) => `Publish v${version}`,
    moreActions: 'More actions',
    unpublish: 'Unpublish',
  },

  /** The General information tab. */
  general: {
    identification: 'Identification',
    requiredToSave: 'Required to save',
    name: 'Product name',
    namePlaceholder: 'e.g. Arctic Trail Shell Jacket',
    identityHint: 'The SKU and serial number together must be unique.',
    classification: 'Classification & origin',
    category: 'Category',
    activeCategoriesOnly: 'Only active categories are listed.',
    manageCategories: 'Manage categories',
    categoryPlaceholder: 'Choose a category',
    archivedCategory: (name: string) => `${name} (archived)`,
    productionDate: 'Production date',
    countryPlaceholder: 'Choose a country',
    description: 'Description',
    descriptionHint: 'Plain language for consumers.',
    descriptionPlaceholder:
      'What the product is, what it’s made for and how to care for it.',
    status: 'Status',
    statusHint: 'Changes only when you publish.',
    create: 'Create product',
    created: (name: string) => `Created “${name}”.`,
    // Checked before sending, in the API's words.
    enterName: 'Enter the product name.',
    enterSku: 'Enter the SKU.',
    enterSerialNumber: 'Enter the serial number.',
    chooseCategory: 'Choose a category.',
  },

  /** The Materials tab. */
  materials: {
    loadError: 'Couldn’t load the materials.',
    title: 'Material composition',
    intro:
      'Optional. If you add materials, they must total 100%. The passport shows these names exactly as written.',
    over: (total: string) =>
      `The total is ${total}. Bring it down to 100% to save the list.`,
    nameColumn: 'Material name',
    orderColumn: 'Order and remove',
    namePlaceholder: 'e.g. Recycled polyester',
    /** A row without a name yet, as announced: "material 2". */
    unnamed: (position: number) => `material ${position}`,
    nameOf: (position: number) => `Name of material ${position}`,
    percentageOf: (name: string) => `Percentage for ${name}`,
    countryOf: (name: string) => `Country of origin for ${name}`,
    notSpecified: 'Not specified',
    isRecyclable: (name: string) => `${name} is recyclable`,
    moveUp: (name: string) => `Move ${name} up`,
    moveDown: (name: string) => `Move ${name} down`,
    remove: (name: string) => `Remove ${name}`,
    removed: (name: string) => `Removed ${name}.`,
    moved: (name: string, position: number, count: number) =>
      `Moved ${name} to position ${position} of ${count}.`,
    none: 'No materials added',
    noneHint: 'Optional. If you add materials, they must total 100%.',
    add: 'Add material',
    total: 'Material total',
    ready: '100% · ready to publish',
    under: (total: string, missing: string) =>
      `${total} · add ${missing} to publish`,
    overBy: (total: string, extra: string) => `${total} · over by ${extra}`,
    // Checked before sending, in the API's words.
    enterName: 'Enter the material name.',
    enterPercentage: 'Enter a percentage.',
    enterNumber: 'Enter a number, like 12.5.',
    percentageRange: 'Use a percentage above 0 and up to 100.',
  },

  /** The Sustainability tab. */
  sustainability: {
    loadError: 'Couldn’t load the sustainability figures.',
    nothingYet:
      'No sustainability data yet. All five fields are needed to publish.',
    title: 'Sustainability',
    intro:
      'Five fields, all needed to publish. Shown as cards on the passport.',
    /** Each figure: its label, its card's title, its unit, the API's range, a hint or ''. */
    figures: {
      carbonFootprintKgCo2e: {
        label: 'Carbon footprint',
        short: 'Carbon footprint',
        unit: 'kg CO₂e',
        range: 'Use a number from 0 to 99,999,999.99.',
        hint: '',
      },
      waterConsumptionLiters: {
        label: 'Water consumption',
        short: 'Water consumption',
        unit: 'litres',
        range: 'Use a number from 0 to 9,999,999,999.99.',
        hint: '',
      },
      recycledContentPct: {
        label: 'Recycled material',
        short: 'Recycled material',
        unit: '%',
        range: 'Use a percentage from 0 to 100.',
        hint: '',
      },
      repairabilityScore: {
        label: 'Repairability score',
        short: 'Repairability',
        unit: '/ 10',
        range: 'Use a score from 0 to 10.',
        hint: '0–10, one decimal',
      },
    },
    recyclable: 'Recyclable',
    preview: 'How it appears on the passport',
    notSet: 'Not set',
    // Checked before sending, in the API's words.
    enterNumber: 'Enter a number.',
    oneDecimal: 'Use one decimal at most, like 8.4.',
  },

  /** The Images tab: the cover and the gallery. */
  images: {
    loadError: 'Couldn’t load the images.',
    coverIsOne: (file: string) => `${file}: the cover is one image.`,
    galleryFull: (file: string, max: number) =>
      `${file}: the gallery is full (${max} images).`,
    coverSaved: 'Cover image saved.',
    added: (count: number) =>
      count === 1 ? 'Image added.' : `${count} images added.`,
    imageRemoved: 'Image removed.',
    coverRemoved: 'Cover image removed.',
    moved: (position: number, count: number) =>
      `Moved image to position ${position} of ${count}.`,
    noCover: 'No cover image yet',
    neededToPublish: 'Needed to publish',
    cover: 'Cover image',
    coverHint: 'Shown in the passport header and the product list.',
    altText: 'Alt text',
    altPlaceholder: 'What the picture shows',
    dragNewImage: 'Drag a new image here or',
    dragImage: 'Drag an image here or',
    toReplaceCover: 'to replace the cover image',
    forCover: 'for the cover image',
    removeCover: 'Remove cover image',
    gallery: 'Gallery',
    optional: 'Optional.',
    dragToReorder:
      'Drag an image to change the order, or use Move up and Move down.',
    upTo: (max: number) => `Up to ${max} images.`,
    dragImages: (room: number) => `Drag up to ${room} images here or`,
    chooseFiles: 'choose files',
    forGallery: 'for the gallery',
    /** IMAGE_RULE's hint (lib/files/file-rules.ts), for each picture. */
    galleryRule: 'JPEG, PNG or WebP up to 5 MB each',
    galleryIsFull: (max: number) =>
      `The gallery is full (${max} images). Remove one to add another.`,
    noGallery: 'No gallery images yet.',
    savedAtOnce: 'Uploads and removals are saved at once.',
  },

  /** The gallery's cards, and the words read out while one is dragged. */
  gallery: {
    /** An image without alt text, by its place: "Image 3". */
    unnamed: (position: number) => `Image ${position}`,
    pickedUp: (name: string, position: number) =>
      `${name} picked up. Drop it at position ${position}, or press Esc to cancel.`,
    over: (name: string, position: number) =>
      `${name} is over position ${position}.`,
    notOver: (name: string) => `${name} is no longer over a position.`,
    dropped: (name: string, position: number) =>
      `${name} dropped at position ${position}. Save changes to keep the new order.`,
    droppedNowhere: (name: string) => `${name} dropped.`,
    cancelled: (name: string, position: number) =>
      `Moving ${name} was cancelled. It stays at position ${position}.`,
    instructions:
      'To move a picture, press Space or Enter, then the arrow keys. Press Space or Enter again to drop it, or Esc to cancel.',
    order: 'Gallery order',
    dropHere: (position: number) => `Drop here · position ${position}`,
    noAlt: 'No alt text',
    picture: (position: number, alt: string) =>
      `Picture ${position}${alt ? `: ${alt}` : ''}`,
    altText: 'Alt text',
    /** Completes "Alt text" for screen readers: "for image 2". */
    forImage: (position: number) => `for image ${position}`,
    moveUp: (position: number) => `Move image ${position} up`,
    moveDown: (position: number) => `Move image ${position} down`,
    remove: (position: number) => `Remove image ${position}`,
  },

  /** The Documents tab: one PDF per kind. */
  documents: {
    loadError: 'Couldn’t load the documents.',
    enterTitle: 'Enter a title.',
    oneEach: (file: string) => `${file}: a slot holds one PDF.`,
    added: (title: string) => `${title} added.`,
    replaced: (title: string) => `${title} replaced.`,
    removed: (title: string) => `Removed ${title}.`,
    intro:
      'Optional. Visitors can download these from the passport. PDF only, up to 20 MB each.',
    /** Each kind's name, and the phrases that name it with its article. */
    kinds: {
      user_manual: {
        name: 'User manual',
        forIt: 'for the user manual',
        toReplace: 'to replace the user manual',
        remove: 'Remove user manual',
      },
      warranty: {
        name: 'Warranty',
        forIt: 'for the warranty',
        toReplace: 'to replace the warranty',
        remove: 'Remove warranty',
      },
      technical_datasheet: {
        name: 'Technical datasheet',
        forIt: 'for the technical datasheet',
        toReplace: 'to replace the technical datasheet',
        remove: 'Remove technical datasheet',
      },
    },
    dragNewPdf: 'Drag a new PDF here or',
    dragPdf: 'Drag a PDF here or',
    title: 'Title',
    savedAtOnce: 'Uploads, replacements and removals are saved at once.',
  },

  /** The Certifications tab and its dialog. */
  certifications: {
    removed: (name: string) => `Removed “${name}”.`,
    intro:
      'Optional. Each certification needs a PDF. Changes save when you save the dialog.',
    add: 'Add certification',
    loadError: 'Couldn’t load the certifications.',
    none: 'No certifications yet',
    noneHint:
      'Add one with its certificate PDF. They’re shown on the passport.',
    expired: 'Expired',
    valid: 'Valid',
    expiredHint: 'Still shown on the passport, with an Expired chip',
    edit: (name: string) => `Edit ${name}`,
    remove: (name: string) => `Remove ${name}`,
    issuingAuthority: 'Issuing authority',
    issueDate: 'Issue date',
    expiryDate: 'Expiry date',
    doesNotExpire: 'Doesn’t expire',
    download: (file: string) => `Download ${file}`,
    // The dialog
    editTitle: 'Edit certification',
    save: 'Save certification',
    saved: 'Certification saved.',
    added: (name: string) => `Added “${name}”.`,
    name: 'Certification name',
    namePlaceholder: 'e.g. Fair Wear Leader',
    authorityPlaceholder: 'Organisation that issued it',
    certificatePdf: 'Certificate PDF',
    replacesPdf: 'replaces the current PDF',
    dragAnotherPdf: 'Drag another PDF here or',
    dragCertificate: 'Drag the certificate PDF here or',
    forCertificate: 'for the certificate',
    onePdf: 'Drop one PDF: the certificate is one file.',
    // Checked before sending, in the API's words.
    enterName: 'Enter the certification name.',
    enterAuthority: 'Enter the issuing authority.',
    enterIssueDate: 'Enter the issue date.',
    choosePdf: 'Choose the certificate PDF.',
    expiryBeforeIssue: 'The expiry date must be after the issue date.',
  },
};

export const it: typeof en = {
  saveChanges: 'Salva modifiche',
  changesSaved: 'Modifiche salvate.',
  liveOnPublish:
    'Le modifiche salvate andranno online alla prossima pubblicazione.',
  deleteProduct: 'Elimina prodotto',
  chooseFile: 'scegli un file',
  example: (text) => `es. ${text}`,
  // Italian writes a decimal comma: "99,5%".
  percent: (value) => `${String(value).replace('.', ',')}%`,
  atMostTwoDecimals: 'Usa al massimo due decimali.',

  page: {
    passportStatus: 'Stato del passaporto',
    notFound: 'Questo prodotto non esiste o è stato eliminato.',
    backToProducts: 'Torna ai prodotti',
    loadError: 'Impossibile caricare il prodotto.',
    loadingProduct: 'Caricamento del prodotto',
  },

  header: {
    newProduct: 'Nuovo prodotto',
    breadcrumb: 'Percorso di navigazione',
    newProductHint:
      'Compila i campi obbligatori e crea il prodotto. Potrai pubblicarlo più tardi.',
    draftWithdrawn: 'Bozza · passaporto ritirato',
    publishedVersion: (version) => `Pubblicato · v${version}`,
    neverPublished: 'Mai pubblicato',
    sections: 'Sezioni dell’editor',
    createFirst: 'Crea prima il prodotto',
    createFirstToUnlock:
      'Crea prima il prodotto per sbloccare le altre schede.',
    tabs: {
      general: 'Informazioni generali',
      materials: 'Materiali',
      sustainability: 'Sostenibilità',
      certifications: 'Certificazioni',
      documents: 'Documenti',
      images: 'Immagini',
      preview: 'Anteprima',
    },
    thingsNeeded: (count) =>
      count === 1
        ? 'Manca 1 elemento per pubblicare'
        : `Mancano ${count} elementi per pubblicare`,
    versionHistory: 'Cronologia versioni',
    exportPdf: 'Esporta PDF',
    openPassport: 'Apri passaporto',
    passportWithdrawn:
      'Il passaporto è ritirato. Pubblicalo di nuovo per renderlo pubblico.',
    afterFirstPublish: 'Disponibile dopo la prima pubblicazione',
    publishVersion: (version) => `Pubblica v${version}`,
    moreActions: 'Altre azioni',
    unpublish: 'Ritira il passaporto',
  },

  general: {
    identification: 'Identificazione',
    requiredToSave: 'Obbligatorio per salvare',
    name: 'Nome del prodotto',
    namePlaceholder: 'es. Giacca impermeabile Arctic Trail',
    identityHint: 'La coppia SKU e numero di serie deve essere unica.',
    classification: 'Classificazione e origine',
    category: 'Categoria',
    activeCategoriesOnly: 'Sono elencate solo le categorie attive.',
    manageCategories: 'Gestisci categorie',
    categoryPlaceholder: 'Scegli una categoria',
    archivedCategory: (name) => `${name} (archiviata)`,
    productionDate: 'Data di produzione',
    countryPlaceholder: 'Scegli un paese',
    description: 'Descrizione',
    descriptionHint: 'Un linguaggio semplice, pensato per i consumatori.',
    descriptionPlaceholder:
      'Cos’è il prodotto, a cosa serve e come prendersene cura.',
    status: 'Stato',
    statusHint: 'Cambia solo quando pubblichi.',
    create: 'Crea prodotto',
    created: (name) => `Prodotto “${name}” creato.`,
    enterName: 'Inserisci il nome del prodotto.',
    enterSku: 'Inserisci lo SKU.',
    enterSerialNumber: 'Inserisci il numero di serie.',
    chooseCategory: 'Scegli una categoria.',
  },

  materials: {
    loadError: 'Impossibile caricare i materiali.',
    title: 'Composizione dei materiali',
    intro:
      'I materiali sono facoltativi. Se ne aggiungi, il totale deve essere 100%. Il passaporto mostra i nomi esattamente come li scrivi.',
    over: (total) =>
      `Il totale è ${total}. Riportalo al 100% per salvare l’elenco.`,
    nameColumn: 'Nome del materiale',
    orderColumn: 'Ordina e rimuovi',
    namePlaceholder: 'es. Poliestere riciclato',
    unnamed: (position) => `materiale ${position}`,
    nameOf: (position) => `Nome del materiale ${position}`,
    percentageOf: (name) => `Percentuale di ${name}`,
    countryOf: (name) => `Paese di origine di ${name}`,
    notSpecified: 'Non specificato',
    isRecyclable: (name) => `${name} è riciclabile`,
    moveUp: (name) => `Sposta ${name} in alto`,
    moveDown: (name) => `Sposta ${name} in basso`,
    remove: (name) => `Rimuovi ${name}`,
    removed: (name) => `Hai rimosso ${name}.`,
    moved: (name, position, count) =>
      `Hai spostato ${name} in posizione ${position} di ${count}.`,
    none: 'Nessun materiale aggiunto',
    noneHint:
      'I materiali sono facoltativi. Se ne aggiungi, il totale deve essere 100%.',
    add: 'Aggiungi materiale',
    total: 'Totale dei materiali',
    ready: '100% · pronto per la pubblicazione',
    under: (total, missing) => `${total} · aggiungi ${missing} per pubblicare`,
    overBy: (total, extra) => `${total} · ${extra} in più`,
    enterName: 'Inserisci il nome del materiale.',
    enterPercentage: 'Inserisci una percentuale.',
    enterNumber: 'Inserisci un numero, come 12,5.',
    percentageRange: 'Usa una percentuale maggiore di 0 e fino a 100.',
  },

  sustainability: {
    loadError: 'Impossibile caricare i dati di sostenibilità.',
    nothingYet:
      'Ancora nessun dato di sostenibilità. Per pubblicare servono tutti e cinque i campi.',
    title: 'Sostenibilità',
    intro:
      'Cinque campi, tutti necessari per pubblicare. Sul passaporto appaiono come schede.',
    figures: {
      carbonFootprintKgCo2e: {
        label: 'Impronta di carbonio',
        short: 'Impronta di carbonio',
        unit: 'kg CO₂e',
        range: 'Usa un numero da 0 a 99.999.999,99.',
        hint: '',
      },
      waterConsumptionLiters: {
        label: 'Consumo di acqua',
        short: 'Consumo di acqua',
        unit: 'litri',
        range: 'Usa un numero da 0 a 9.999.999.999,99.',
        hint: '',
      },
      recycledContentPct: {
        label: 'Materiale riciclato',
        short: 'Materiale riciclato',
        unit: '%',
        range: 'Usa una percentuale da 0 a 100.',
        hint: '',
      },
      repairabilityScore: {
        label: 'Indice di riparabilità',
        short: 'Riparabilità',
        unit: '/ 10',
        range: 'Usa un punteggio da 0 a 10.',
        hint: '0–10, un decimale',
      },
    },
    recyclable: 'Riciclabile',
    preview: 'Come appare sul passaporto',
    notSet: 'Non impostato',
    enterNumber: 'Inserisci un numero.',
    oneDecimal: 'Usa al massimo un decimale, come 8,4.',
  },

  images: {
    loadError: 'Impossibile caricare le immagini.',
    coverIsOne: (file) => `${file}: la copertina è una sola immagine.`,
    galleryFull: (file, max) =>
      `${file}: la galleria è piena (${max} immagini).`,
    coverSaved: 'Immagine di copertina salvata.',
    added: (count) =>
      count === 1 ? 'Immagine aggiunta.' : `${count} immagini aggiunte.`,
    imageRemoved: 'Immagine rimossa.',
    coverRemoved: 'Immagine di copertina rimossa.',
    moved: (position, count) =>
      `Immagine spostata in posizione ${position} di ${count}.`,
    noCover: 'Ancora nessuna immagine di copertina',
    neededToPublish: 'Serve per pubblicare',
    cover: 'Immagine di copertina',
    coverHint:
      'Appare nell’intestazione del passaporto e nell’elenco dei prodotti.',
    altText: 'Testo alternativo',
    altPlaceholder: 'Cosa mostra l’immagine',
    dragNewImage: 'Trascina qui una nuova immagine o',
    dragImage: 'Trascina qui un’immagine o',
    toReplaceCover: 'per sostituire l’immagine di copertina',
    forCover: 'per l’immagine di copertina',
    removeCover: 'Rimuovi l’immagine di copertina',
    gallery: 'Galleria',
    optional: 'Facoltativa.',
    dragToReorder:
      'Trascina un’immagine per cambiare l’ordine, oppure usa Sposta in alto e Sposta in basso.',
    upTo: (max) => `Fino a ${max} immagini.`,
    dragImages: (room) => `Trascina qui fino a ${room} immagini o`,
    chooseFiles: 'scegli i file',
    forGallery: 'per la galleria',
    galleryRule: 'JPEG, PNG o WebP fino a 5 MB ciascuna',
    galleryIsFull: (max) =>
      `La galleria è piena (${max} immagini). Rimuovine una per aggiungerne un’altra.`,
    noGallery: 'Ancora nessuna immagine nella galleria.',
    savedAtOnce: 'Caricamenti e rimozioni vengono salvati subito.',
  },

  // "Rilasciala" is "drop it": an image (immagine) is feminine.
  gallery: {
    unnamed: (position) => `Immagine ${position}`,
    pickedUp: (name, position) =>
      `Hai afferrato ${name}. Rilasciala in posizione ${position} o premi Esc per annullare.`,
    over: (name, position) => `${name} è sopra la posizione ${position}.`,
    notOver: (name) => `${name} non è più sopra una posizione.`,
    dropped: (name, position) =>
      `Hai rilasciato ${name} in posizione ${position}. Salva le modifiche per mantenere il nuovo ordine.`,
    droppedNowhere: (name) => `Hai rilasciato ${name}.`,
    cancelled: (name, position) =>
      `Spostamento di ${name} annullato. Resta in posizione ${position}.`,
    instructions:
      'Per spostare un’immagine, premi Spazio o Invio, poi usa le frecce. Premi di nuovo Spazio o Invio per rilasciarla, o Esc per annullare.',
    order: 'Ordine della galleria',
    dropHere: (position) => `Rilascia qui · posizione ${position}`,
    noAlt: 'Nessun testo alternativo',
    picture: (position, alt) => `Immagine ${position}${alt ? `: ${alt}` : ''}`,
    altText: 'Testo alternativo',
    forImage: (position) => `dell’immagine ${position}`,
    moveUp: (position) => `Sposta l’immagine ${position} in alto`,
    moveDown: (position) => `Sposta l’immagine ${position} in basso`,
    remove: (position) => `Rimuovi l’immagine ${position}`,
  },

  // A title is the brand's own text, so the sentence names it after a colon.
  documents: {
    loadError: 'Impossibile caricare i documenti.',
    enterTitle: 'Inserisci un titolo.',
    oneEach: (file) => `${file}: qui va un solo PDF.`,
    added: (title) => `Documento aggiunto: ${title}.`,
    replaced: (title) => `Documento sostituito: ${title}.`,
    removed: (title) => `Documento rimosso: ${title}.`,
    intro:
      'I documenti sono facoltativi. Chi visita il passaporto può scaricarli. Solo PDF, fino a 20 MB ciascuno.',
    kinds: {
      user_manual: {
        name: 'Manuale d’uso',
        forIt: 'per il manuale d’uso',
        toReplace: 'per sostituire il manuale d’uso',
        remove: 'Rimuovi il manuale d’uso',
      },
      warranty: {
        name: 'Garanzia',
        forIt: 'per la garanzia',
        toReplace: 'per sostituire la garanzia',
        remove: 'Rimuovi la garanzia',
      },
      technical_datasheet: {
        name: 'Scheda tecnica',
        forIt: 'per la scheda tecnica',
        toReplace: 'per sostituire la scheda tecnica',
        remove: 'Rimuovi la scheda tecnica',
      },
    },
    dragNewPdf: 'Trascina qui un nuovo PDF o',
    dragPdf: 'Trascina qui un PDF o',
    title: 'Titolo',
    savedAtOnce:
      'Caricamenti, sostituzioni e rimozioni vengono salvati subito.',
  },

  certifications: {
    removed: (name) => `Certificazione “${name}” rimossa.`,
    intro:
      'Le certificazioni sono facoltative. Ognuna richiede un PDF. Le modifiche vengono salvate quando le confermi nella finestra.',
    add: 'Aggiungi certificazione',
    loadError: 'Impossibile caricare le certificazioni.',
    none: 'Ancora nessuna certificazione',
    noneHint:
      'Aggiungine una con il PDF del certificato. Le certificazioni appaiono sul passaporto.',
    expired: 'Scaduta',
    valid: 'Valida',
    expiredHint: 'Resta visibile sul passaporto, con l’etichetta Scaduta',
    edit: (name) => `Modifica ${name}`,
    remove: (name) => `Rimuovi ${name}`,
    issuingAuthority: 'Ente certificatore',
    issueDate: 'Data di rilascio',
    expiryDate: 'Data di scadenza',
    doesNotExpire: 'Non scade',
    download: (file) => `Scarica ${file}`,
    editTitle: 'Modifica certificazione',
    save: 'Salva certificazione',
    saved: 'Certificazione salvata.',
    added: (name) => `Certificazione “${name}” aggiunta.`,
    name: 'Nome della certificazione',
    namePlaceholder: 'es. Fair Wear Leader',
    authorityPlaceholder: 'L’organizzazione che l’ha rilasciata',
    certificatePdf: 'PDF del certificato',
    replacesPdf: 'sostituisce il PDF attuale',
    dragAnotherPdf: 'Trascina qui un altro PDF o',
    dragCertificate: 'Trascina qui il PDF del certificato o',
    forCertificate: 'per il certificato',
    onePdf: 'Trascina un solo PDF: il certificato è un unico file.',
    enterName: 'Inserisci il nome della certificazione.',
    enterAuthority: 'Inserisci l’ente certificatore.',
    enterIssueDate: 'Inserisci la data di rilascio.',
    choosePdf: 'Scegli il PDF del certificato.',
    expiryBeforeIssue:
      'La data di scadenza deve essere successiva alla data di rilascio.',
  },
};
