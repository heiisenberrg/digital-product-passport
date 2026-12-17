/**
 * Words for the app's frame and shared parts: navigation, toasts and errors,
 * sign-in, the status page and settings. `it` has the type of `en`, so a
 * missing or misspelled key fails the build.
 */

/** A sentence that can say how long to wait: the seconds from the API's Retry-After, if it sent one. */
type WaitSentence = (seconds: number | undefined) => string;

/**
 * English for any failure that has no sentence from the API, as it has always
 * been. Italian names each failure instead (see `errors`).
 */
const SAVE_FAILED = 'Couldn’t save your changes. Try again.';

// English keeps its sentences whatever the wait, as they have always been.
const tooManySignIns: WaitSentence = () =>
  'Too many sign-in attempts. Try again in a minute.';
const tooManyRequests: WaitSentence = () => SAVE_FAILED;

export const en = {
  /** The signed-in frame: sidebar, mobile bar and menu. */
  frame: {
    mainNav: 'Main',
    menu: 'Menu',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    account: 'Account',
  },

  /** The sidebar's groups and links, by their key in components/layout/nav.ts. */
  nav: {
    workspace: 'Workspace',
    dashboard: 'Dashboard',
    products: 'Products',
    passports: 'Product Passports',
    analytics: 'Analytics',
    administration: 'Administration',
    users: 'Users',
    categories: 'Categories',
    organization: 'Organization',
    account: 'Account',
    settings: 'Settings',
  },

  /** Light / Dark, in the sidebar and in Settings. */
  theme: {
    label: 'Theme',
    light: 'Light',
    dark: 'Dark',
    system: 'Match system',
  },

  /**
   * Each page's name in the browser tab: the English is its metadata title
   * (TabTitle adds " · DPP Studio").
   */
  tabTitles: {
    signIn: 'Sign in',
    dashboard: 'Dashboard',
    products: 'Products',
    deletedProducts: 'Deleted products',
    newProduct: 'New product',
    editProduct: 'Edit product',
    materials: 'Materials',
    sustainability: 'Sustainability',
    images: 'Images',
    documents: 'Documents',
    certifications: 'Certifications',
    preview: 'Preview',
    compareVersions: 'Compare versions',
    pastVersion: 'Past version',
    passports: 'Product Passports',
    analytics: 'Analytics',
    users: 'Users',
    categories: 'Categories',
    organization: 'Organization',
    auditLog: 'Audit log',
    settings: 'Settings',
  },

  /** Closing a toast. */
  dismiss: 'Dismiss',

  /** The request id an error shows, for an administrator to look up. */
  reference: {
    label: 'Reference',
    copy: 'Copy reference',
  },

  /**
   * An error toast's heading, by what failed (errorMessage). English says
   * SAVE_FAILED for each of them; a 404 or 409 with the API's own sentence
   * shows that sentence instead.
   */
  errors: {
    saveFailed: SAVE_FAILED,
    network: SAVE_FAILED,
    forbidden: SAVE_FAILED,
    notFound: SAVE_FAILED,
    conflict: SAVE_FAILED,
    tooLarge: SAVE_FAILED,
    tooManyRequests,
    serverError: SAVE_FAILED,
  },

  /** The page any failure to render shows (app/error.tsx). */
  errorPage: {
    title: 'Something went wrong',
    body: 'We couldn’t load this page. Try again in a moment. If it keeps happening, send the reference below to your administrator.',
  },

  /** The 403 page an editor sees on an administrators' page. */
  notAllowed: {
    title: 'You don’t have access to this page',
    body: 'This page is for administrators. Ask an administrator if you need something changed.',
    back: 'Back to Dashboard',
  },

  pagination: {
    label: 'Pagination',
    /** "1–25 of 33", the numbers already formatted. */
    range: (first: string, last: string, total: string) =>
      `${first}–${last} of ${total}`,
    rowsPerPage: 'Rows per page',
    previous: 'Previous',
    next: 'Next',
  },

  clearSearch: 'Clear search',

  /** What a screen reader says before a change marked in a comparison. */
  changes: {
    added: 'added: ',
    removed: 'removed: ',
  },

  /** An upload area's own words (the prompt and the link are the caller's). */
  upload: {
    release: 'Release to upload',
    uploading: (name: string) => `Uploading ${name}`,
    chooseOther: 'Choose other files',
    chooseAnother: 'Choose another file',
    uploaded: 'Uploaded',
    waiting: 'Waiting',
    /** The whole file is sent and the API is saving it: too late to cancel. */
    saving: 'Saving…',
    cancelUploading: (name: string) => `Cancel uploading ${name}`,
  },

  /** What an upload area takes, and why a file isn't taken (lib/files/file-rules.ts). */
  files: {
    image: {
      hint: 'JPEG, PNG or WebP up to 5 MB',
      wrongType: 'only JPEG, PNG or WebP images are accepted',
      tooLarge: 'images can be up to 5 MB',
    },
    pdf: {
      hint: 'PDF up to 20 MB',
      wrongType: 'only PDF files are accepted',
      tooLarge: 'PDFs can be up to 20 MB',
    },
    svgRefused: (name: string) => `${name}: SVG isn’t accepted.`,
    /** `rule` is the rule's wrongType. */
    typeRefused: (name: string, rule: string) => `${name}: ${rule}.`,
    /** `size` is formatted; `rule` is the rule's tooLarge. */
    sizeRefused: (name: string, size: string, rule: string) =>
      `${name} is ${size}; ${rule}.`,
    notUploaded: (name: string) => `${name}: it couldn’t be uploaded.`,
  },

  /** The sign-in form. Its heading and button are common.signIn. */
  signIn: {
    intro: 'Use your work email to access the back office.',
    wrongCredentials: 'Email or password is incorrect.',
    tooManyAttempts: tooManySignIns,
    failed:
      'Couldn’t sign in: the server didn’t answer. Try again in a moment.',
    sessionEnded: 'Your session ended. Sign in again.',
    email: 'Email',
    password: 'Password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    firstTitle: 'Choose a new password',
    firstIntro: (email: string) =>
      `You used a temporary password for ${email}. Choose a new one, then sign in again.`,
    different: 'Choose a password different from your temporary password.',
    firstInvalid:
      'The temporary password is no longer valid. Go back and sign in again.',
    firstFailed:
      'Couldn’t confirm the change. Try signing in with your new password.',
    changed: 'Password changed. Sign in with your new password.',
    backToSignIn: 'Back to sign in',
    showField: (field: string) => `Show ${field.toLowerCase()}`,
    hideField: (field: string) => `Hide ${field.toLowerCase()}`,
    forgot: 'Forgot your password? Ask an administrator to reset it.',
  },

  /** The sign-in page's dark half. */
  hero: {
    label: 'About DPP Studio',
    /** The headline, its middle word on a purple band. */
    headline: {
      before: 'Every product,',
      highlight: 'one',
      after: 'scannable source of truth.',
    },
    text: 'Create, publish and track Digital Product Passports — materials, sustainability, certifications and documents behind a single QR code.',
    verified: 'Verified Product',
    recycled: '76% recycled material',
  },

  /** The API's rule for new passwords (features/auth/passwords.ts). */
  password: {
    tooShort: (min: number) => `Use at least ${min} characters.`,
    hint: (min: number) => `At least ${min} characters.`,
  },

  /** Settings: the account, the password, the theme and the language. */
  settings: {
    account: 'Your account',
    intro: 'Your profile, password and how DPP Studio looks for you.',
    name: 'Name',
    email: 'Email',
    changePassword: 'Change password',
    currentPassword: 'Current password',
    newPassword: 'New password',
    confirmPassword: 'Confirm new password',
    enterCurrent: 'Enter your current password.',
    mismatch: 'Passwords don’t match.',
    changed: 'Password changed. You’re signed out everywhere else.',
    appearance: 'Appearance',
    appearanceSaved: 'Saved in this browser.',
    languageSaved: 'Saved in this browser.',
  },

  /** The System status page. */
  status: {
    title: 'System status',
    checkedAt: 'Checked at',
    refresh: 'Refresh',
    /** The banner, by overall state. */
    banner: {
      up: 'All systems up',
      'cache-down': 'Cache down · pages come from the database',
      'db-down': 'Database down',
      'api-down': 'API unreachable',
    },
    /** The tab's title, by overall state; the page's metadata uses the English. */
    tabTitle: {
      up: 'System status',
      'cache-down': 'System status · cache down',
      'db-down': 'System status · database down',
      'api-down': 'System status · API unreachable',
    },
    fromServer: 'From the server',
    fromServerText: 'The web server calls the API directly.',
    fromBrowser: 'From your browser',
    fromBrowserText:
      'Your browser calls the API through the web app’s /api address.',
    service: 'Service',
    state: 'Status',
    responseTime: 'Response time',
    /** A service's chip. */
    states: {
      up: 'Up',
      down: 'Down',
      off: 'Off',
      'not-checked': 'Not checked',
    },
    /** What went wrong, under a check; the probe itself gives the English. */
    reasons: {
      timeout: 'Can’t reach the API (no answer after 3 seconds).',
      unreachable: 'Can’t reach the API.',
      databaseDown: 'The API can’t reach the database.',
    },
  },
};

/** "1 secondo", "42 secondi". */
function seconds(count: number): string {
  return count === 1 ? '1 secondo' : `${count} secondi`;
}

export const it: typeof en = {
  frame: {
    mainNav: 'Principale',
    menu: 'Menu',
    openMenu: 'Apri il menu',
    closeMenu: 'Chiudi il menu',
    account: 'Account',
  },

  nav: {
    workspace: 'Area di lavoro',
    dashboard: 'Dashboard',
    products: 'Prodotti',
    passports: 'Passaporti',
    analytics: 'Analisi',
    administration: 'Amministrazione',
    users: 'Utenti',
    categories: 'Categorie',
    organization: 'Organizzazione',
    account: 'Account',
    settings: 'Impostazioni',
  },

  theme: {
    label: 'Tema',
    light: 'Chiaro',
    dark: 'Scuro',
    system: 'Segui il sistema',
  },

  tabTitles: {
    signIn: 'Accedi',
    dashboard: 'Dashboard',
    products: 'Prodotti',
    deletedProducts: 'Prodotti eliminati',
    newProduct: 'Nuovo prodotto',
    editProduct: 'Modifica prodotto',
    materials: 'Materiali',
    sustainability: 'Sostenibilità',
    images: 'Immagini',
    documents: 'Documenti',
    certifications: 'Certificazioni',
    preview: 'Anteprima',
    compareVersions: 'Confronta versioni',
    pastVersion: 'Versione precedente',
    passports: 'Passaporti',
    analytics: 'Analisi',
    users: 'Utenti',
    categories: 'Categorie',
    organization: 'Organizzazione',
    auditLog: 'Registro attività',
    settings: 'Impostazioni',
  },

  dismiss: 'Chiudi',

  reference: {
    label: 'Riferimento',
    copy: 'Copia il riferimento',
  },

  errors: {
    saveFailed: 'Impossibile salvare le modifiche. Riprova.',
    network:
      'Impossibile contattare il server. Controlla la connessione e riprova.',
    forbidden: 'Non hai i permessi per farlo.',
    notFound: 'Questo elemento non esiste più.',
    conflict: 'Impossibile completare l’operazione.',
    tooLarge: 'Il file è troppo grande.',
    tooManyRequests: (wait) =>
      wait === undefined
        ? 'Troppe richieste. Riprova tra poco.'
        : `Troppe richieste. Riprova tra ${seconds(wait)}.`,
    serverError: 'Errore del server. Riprova tra poco.',
  },

  errorPage: {
    title: 'Si è verificato un errore',
    body: 'Non è stato possibile caricare questa pagina. Riprova tra poco. Se succede ancora, invia il riferimento qui sotto al tuo amministratore.',
  },

  notAllowed: {
    title: 'Non hai accesso a questa pagina',
    body: 'Questa pagina è riservata agli amministratori. Se ti serve una modifica, chiedi a un amministratore.',
    back: 'Torna alla Dashboard',
  },

  pagination: {
    label: 'Paginazione',
    range: (first, last, total) => `${first}–${last} di ${total}`,
    rowsPerPage: 'Righe per pagina',
    previous: 'Precedente',
    next: 'Successiva',
  },

  clearSearch: 'Cancella la ricerca',

  changes: {
    added: 'aggiunto: ',
    removed: 'rimosso: ',
  },

  upload: {
    release: 'Rilascia per caricare',
    uploading: (name) => `Caricamento di ${name}`,
    chooseOther: 'Scegli altri file',
    chooseAnother: 'Scegli un altro file',
    uploaded: 'Caricato',
    waiting: 'In attesa',
    saving: 'Salvataggio…',
    cancelUploading: (name) => `Annulla il caricamento di ${name}`,
  },

  files: {
    image: {
      hint: 'JPEG, PNG o WebP fino a 5 MB',
      wrongType: 'sono accettate solo immagini JPEG, PNG o WebP',
      tooLarge: 'le immagini possono pesare al massimo 5 MB',
    },
    pdf: {
      hint: 'PDF fino a 20 MB',
      wrongType: 'sono accettati solo file PDF',
      tooLarge: 'i PDF possono pesare al massimo 20 MB',
    },
    svgRefused: (name) => `${name}: i file SVG non sono accettati.`,
    typeRefused: (name, rule) => `${name}: ${rule}.`,
    sizeRefused: (name, size, rule) => `${name} pesa ${size}; ${rule}.`,
    notUploaded: (name) => `${name}: non è stato possibile caricarlo.`,
  },

  signIn: {
    intro: 'Usa la tua email di lavoro per accedere al back office.',
    wrongCredentials: 'Email o password non corretti.',
    tooManyAttempts: (wait) =>
      wait === undefined
        ? 'Troppi tentativi di accesso. Riprova tra un minuto.'
        : `Troppi tentativi di accesso. Riprova tra ${seconds(wait)}.`,
    failed:
      'Accesso non riuscito: il server non ha risposto. Riprova tra poco.',
    sessionEnded: 'La sessione è scaduta. Accedi di nuovo.',
    email: 'Email',
    password: 'Password',
    showPassword: 'Mostra la password',
    hidePassword: 'Nascondi la password',
    firstTitle: 'Scegli una nuova password',
    firstIntro: (email) =>
      `Hai usato una password temporanea per ${email}. Scegline una nuova e accedi di nuovo.`,
    different: 'Scegli una password diversa da quella temporanea.',
    firstInvalid:
      'La password temporanea non è più valida. Torna indietro e accedi di nuovo.',
    firstFailed:
      'Impossibile confermare la modifica. Prova ad accedere con la nuova password.',
    changed: 'Password cambiata. Accedi con la nuova password.',
    backToSignIn: 'Torna all’accesso',
    showField: (field) => `Mostra ${field.toLowerCase()}`,
    hideField: (field) => `Nascondi ${field.toLowerCase()}`,
    forgot: 'Password dimenticata? Chiedi a un amministratore di reimpostarla.',
  },

  hero: {
    label: 'Informazioni su DPP Studio',
    headline: {
      before: 'Ogni prodotto,',
      highlight: 'un’unica',
      after: 'fonte di verità da scansionare.',
    },
    text: 'Crea, pubblica e monitora i passaporti digitali dei prodotti — materiali, sostenibilità, certificazioni e documenti dietro un solo codice QR.',
    verified: 'Prodotto verificato',
    recycled: '76% di materiale riciclato',
  },

  password: {
    tooShort: (min) => `Usa almeno ${min} caratteri.`,
    hint: (min) => `Almeno ${min} caratteri.`,
  },

  settings: {
    account: 'Il tuo account',
    intro: 'Il tuo profilo, la password e l’aspetto di DPP Studio.',
    name: 'Nome',
    email: 'Email',
    changePassword: 'Cambia password',
    currentPassword: 'Password attuale',
    newPassword: 'Nuova password',
    confirmPassword: 'Conferma la nuova password',
    enterCurrent: 'Inserisci la password attuale.',
    mismatch: 'Le password non coincidono.',
    changed: 'Password cambiata. Le altre sessioni sono state chiuse.',
    appearance: 'Aspetto',
    appearanceSaved: 'Salvato in questo browser.',
    languageSaved: 'Salvata in questo browser.',
  },

  status: {
    title: 'Stato del sistema',
    checkedAt: 'Controllato alle',
    refresh: 'Aggiorna',
    banner: {
      up: 'Tutti i sistemi sono operativi',
      'cache-down': 'Cache non disponibile · le pagine arrivano dal database',
      'db-down': 'Database non disponibile',
      'api-down': 'API non raggiungibile',
    },
    tabTitle: {
      up: 'Stato del sistema',
      'cache-down': 'Stato del sistema · cache non disponibile',
      'db-down': 'Stato del sistema · database non disponibile',
      'api-down': 'Stato del sistema · API non raggiungibile',
    },
    fromServer: 'Dal server',
    fromServerText: 'Il server web chiama direttamente l’API.',
    fromBrowser: 'Dal tuo browser',
    fromBrowserText:
      'Il tuo browser chiama l’API tramite l’indirizzo /api dell’app web.',
    service: 'Servizio',
    state: 'Stato',
    responseTime: 'Tempo di risposta',
    states: {
      up: 'Operativo',
      down: 'Non operativo',
      off: 'Disattivato',
      'not-checked': 'Non verificato',
    },
    reasons: {
      timeout:
        'Impossibile raggiungere l’API (nessuna risposta dopo 3 secondi).',
      unreachable: 'Impossibile raggiungere l’API.',
      databaseDown: 'L’API non riesce a raggiungere il database.',
    },
  },
};
