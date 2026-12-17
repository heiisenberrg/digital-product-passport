import { withArticle } from '@/i18n/italian';

/**
 * Words for users, categories and the organization. `it` has the type of
 * `en`, so a missing or misspelled key fails the build. Names of people,
 * categories and the organization are data: they're never translated.
 */
export const en = {
  // Shared by the three pages
  adminOnly: 'visible to administrators only',
  actions: 'Actions',
  name: 'Name',
  saveChanges: 'Save changes',
  /** The API's request id, after a failed load: "Reference 7f9c…." */
  reference: (requestId: string) => `Reference ${requestId}.`,

  users: {
    createUser: 'Create user',
    searchLabel: 'Search users',
    searchPlaceholder: 'Search by name or email',
    loadFailed: 'Couldn’t load the users.',
    loading: 'Loading users',
    columns: {
      name: 'Name',
      email: 'Email',
      role: 'Role',
      status: 'Status',
      lastSignIn: 'Last sign-in',
    },
    // "5 people · 1 administrator · 4 editors"
    people: (count: number) => (count === 1 ? '1 person' : `${count} people`),
    administrators: (count: number) =>
      count === 1 ? '1 administrator' : `${count} administrators`,
    editors: (count: number) => (count === 1 ? '1 editor' : `${count} editors`),
    you: '(you)',
    active: 'Active',
    deactivated: 'Deactivated',
    /** Last sign-in: you, right now, or someone who never signed in. */
    now: 'Now',
    never: 'Never',
    editUser: (name: string) => `Edit ${name}`,
    deactivate: 'Deactivate',
    reactivate: 'Reactivate',
    deactivateUser: (name: string) => `Deactivate ${name}`,
    reactivateUser: (name: string) => `Reactivate ${name}`,
    reactivated: (name: string) => `Reactivated ${name}.`,
    noOneMatches: (search: string) => `No one matches “${search}”`,
    clearSearch: 'Clear search',

    /** The role cards, in Create user and Edit. */
    role: 'Role',
    roleDescription: {
      ADMIN:
        'Everything, including users, organization settings, categories and deleting products.',
      EDITOR: 'Create, edit and publish products. Read analytics.',
    },

    /** The rules that keep at least one administrator. */
    rules: {
      lastAdminDeactivate:
        'You can’t deactivate the last active administrator.',
      lastAdminRole:
        'You can’t change the role of the last active administrator.',
      lastAdminActive: 'The last active administrator stays active.',
      ownAccountActive: 'You can’t deactivate your own account.',
    },

    /** The API's rule for new passwords, in the dialogs' own words. */
    passwordTooShort: (min: number) => `Use at least ${min} characters.`,

    create: {
      temporaryPassword: 'Temporary Password',
      enterName: 'Enter their name.',
      enterEmail: 'Enter a valid email address.',
      passwordHint: (min: number) =>
        `At least ${min} characters. Share the password with them securely. They can change it in Settings.`,
      added: (name: string) => `Added ${name}.`,
    },

    edit: {
      saved: (name: string) => `Saved changes to ${name}.`,
      deactivatedCantSignIn: 'Deactivated users can’t sign in.',
      ownRoleHint: 'You’ll no longer see Users, Categories or Organization.',
      password: 'Password',
      // "Change your own password in [Settings], where …": the link between.
      ownPasswordBefore: 'Change your own password in ',
      ownPasswordAfter: ', where your current one is asked for.',
      newPassword: 'Set a new password',
      newPasswordPlaceholder: 'Leave empty to keep the current password',
      passwordHint: (min: number) =>
        `At least ${min} characters. Use this to reset a forgotten password, then share it with them securely.`,
    },

    deactivateDialog: {
      title: (name: string) => `Deactivate ${name}?`,
      body: 'They’re signed out at once and can’t sign in until reactivated.',
      done: (name: string) => `Deactivated ${name}.`,
      cantTitle: (name: string) => `Can’t deactivate ${name}`,
      ok: 'OK',
    },
  },

  categories: {
    add: 'Add category',
    count: (count: number) =>
      count === 1 ? '1 category' : `${count} categories`,
    productCount: (count: number) =>
      count === 1 ? '1 product' : `${count} products`,
    loadFailed: 'Couldn’t load the categories.',
    loading: 'Loading categories',
    emptyTitle: 'No categories yet',
    emptyBody:
      'Every product belongs to a category. Add the ones your catalogue uses.',
    rename: 'Rename',
    renameCategory: (name: string) => `Rename ${name}`,
    archive: 'Archive',
    archiveCategory: (name: string) => `Archive ${name}`,
    archivedCount: (count: number) => `Archived (${count})`,
    /** An archived category's day: "Archived 9 Dec 2026". */
    archivedOn: (date: string) => `Archived ${date}`,

    archiveDialog: {
      title: (name: string) => `Archive ${name}?`,
      body: 'It disappears from the category picker. Products that use it keep it, and the name can be used again.',
      done: (name: string) => `Archived “${name}”.`,
    },

    nameDialog: {
      renameTitle: 'Rename category',
      enterName: 'Enter a name.',
      currently: (name: string) =>
        `Currently “${name}”. Products keep their category when it’s renamed.`,
      pickerHint: 'Shown in the product editor’s category picker.',
      placeholder: 'e.g. Headwear',
      renamed: (name: string) => `Renamed to “${name}”.`,
      added: (name: string) => `Added “${name}”.`,
    },
  },

  organization: {
    profile: 'Profile',
    loadFailed: 'Couldn’t load the organization.',
    intro: 'Name, logo, website and brand colour appear on public passports.',
    website: 'Website',
    saved: 'Changes saved.',
    republishHint:
      'Published passports show saved changes when they’re published again.',

    logo: 'Logo',
    currentLogo: 'Current logo',
    noLogo: 'No logo',
    logoHint: 'Saved as soon as you choose it.',
    // The upload area: "Drag your logo here or [choose a file]".
    dropNew: 'Drag a new logo here or',
    drop: 'Drag your logo here or',
    chooseFile: 'choose a file',
    toReplace: 'to replace the logo',
    forLogo: 'for the logo',
    oneLogo: (fileName: string) => `${fileName}: the logo is one image.`,
    removeLogo: 'Remove logo',
    logoSaved: 'Logo saved.',
    logoRemoved: 'Logo removed.',

    brandColour: 'Brand colour',
    brandColourHint: 'Used on public passports',
    timeZone: 'Time zone',
    timeZoneHint: 'Analytics days start at midnight in this time zone',
    baseUrl: 'Public base URL',
    baseUrlHint: 'Set by the deployment',

    // Checked before sending, in the API's words
    enterName: 'Enter the organization’s name.',
    websiteFormat: 'Use a web address like https://nordvik.example.',
    colourFormat: 'Use a colour like #2F3281.',
  },
};

export const it: typeof en = {
  adminOnly: 'visibile solo agli amministratori',
  actions: 'Azioni',
  name: 'Nome',
  saveChanges: 'Salva modifiche',
  reference: (requestId) => `Riferimento: ${requestId}.`,

  users: {
    createUser: 'Crea utente',
    searchLabel: 'Cerca utenti',
    searchPlaceholder: 'Cerca per nome o email',
    loadFailed: 'Impossibile caricare gli utenti.',
    loading: 'Caricamento utenti',
    columns: {
      name: 'Nome',
      email: 'Email',
      role: 'Ruolo',
      status: 'Stato',
      lastSignIn: 'Ultimo accesso',
    },
    people: (count) => (count === 1 ? '1 persona' : `${count} persone`),
    administrators: (count) =>
      count === 1 ? '1 amministratore' : `${count} amministratori`,
    // "Editor" is the same in the singular and the plural.
    editors: (count) => `${count} editor`,
    you: '(tu)',
    active: 'Attivo',
    deactivated: 'Disattivato',
    now: 'Adesso',
    never: 'Mai',
    editUser: (name) => `Modifica ${name}`,
    deactivate: 'Disattiva',
    reactivate: 'Riattiva',
    deactivateUser: (name) => `Disattiva ${name}`,
    reactivateUser: (name) => `Riattiva ${name}`,
    reactivated: (name) => `Hai riattivato ${name}.`,
    noOneMatches: (search) => `Nessun utente trovato per “${search}”`,
    clearSearch: 'Cancella ricerca',

    role: 'Ruolo',
    roleDescription: {
      ADMIN:
        'Tutto, compresi utenti, impostazioni dell’organizzazione, categorie ed eliminazione dei prodotti.',
      EDITOR: 'Crea, modifica e pubblica prodotti. Consulta le analisi.',
    },

    rules: {
      lastAdminDeactivate:
        'Non puoi disattivare l’ultimo amministratore attivo.',
      lastAdminRole:
        'Non puoi cambiare il ruolo dell’ultimo amministratore attivo.',
      lastAdminActive: 'L’ultimo amministratore attivo resta attivo.',
      ownAccountActive: 'Non puoi disattivare il tuo account.',
    },

    passwordTooShort: (min) => `Usa almeno ${min} caratteri.`,

    create: {
      temporaryPassword: 'Password temporanea',
      enterName: 'Inserisci il nome.',
      enterEmail: 'Inserisci un indirizzo email valido.',
      passwordHint: (min) =>
        `Almeno ${min} caratteri. Condividi la password in modo sicuro: potrà cambiarla in Impostazioni.`,
      added: (name) => `Hai aggiunto ${name}.`,
    },

    edit: {
      saved: (name) => `Modifiche a ${name} salvate.`,
      deactivatedCantSignIn: 'Gli utenti disattivati non possono accedere.',
      ownRoleHint:
        'Non vedrai più le pagine Utenti, Categorie e Organizzazione.',
      password: 'Password',
      ownPasswordBefore: 'Cambia la tua password in ',
      ownPasswordAfter: ', dove ti viene chiesta quella attuale.',
      newPassword: 'Imposta una nuova password',
      newPasswordPlaceholder: 'Lascia vuoto per mantenere la password attuale',
      passwordHint: (min) =>
        `Almeno ${min} caratteri. Serve a reimpostare una password dimenticata; poi condividila in modo sicuro.`,
    },

    deactivateDialog: {
      title: (name) => `Disattivare ${name}?`,
      body: 'L’utente viene disconnesso subito e non può più accedere finché non lo riattivi.',
      done: (name) => `Hai disattivato ${name}.`,
      cantTitle: (name) => `Non puoi disattivare ${name}`,
      ok: 'OK',
    },
  },

  categories: {
    add: 'Aggiungi categoria',
    count: (count) => (count === 1 ? '1 categoria' : `${count} categorie`),
    productCount: (count) => (count === 1 ? '1 prodotto' : `${count} prodotti`),
    loadFailed: 'Impossibile caricare le categorie.',
    loading: 'Caricamento categorie',
    emptyTitle: 'Ancora nessuna categoria',
    emptyBody:
      'Ogni prodotto appartiene a una categoria. Aggiungi quelle del tuo catalogo.',
    rename: 'Rinomina',
    renameCategory: (name) => `Rinomina ${name}`,
    archive: 'Archivia',
    archiveCategory: (name) => `Archivia ${name}`,
    // "Categoria" is feminine: archiviate, archiviata.
    archivedCount: (count) => `Archiviate (${count})`,
    archivedOn: (date) => `Archiviata ${withArticle('il', date)}`,

    archiveDialog: {
      title: (name) => `Archiviare ${name}?`,
      body: 'Non comparirà più tra le categorie selezionabili. I prodotti che la usano la mantengono e il nome si potrà riutilizzare.',
      done: (name) => `Hai archiviato “${name}”.`,
    },

    nameDialog: {
      renameTitle: 'Rinomina categoria',
      enterName: 'Inserisci un nome.',
      currently: (name) =>
        `Nome attuale: “${name}”. I prodotti restano in questa categoria anche se la rinomini.`,
      pickerHint:
        'Compare tra le categorie selezionabili nell’editor dei prodotti.',
      placeholder: 'es. Cappelli',
      renamed: (name) => `Rinominata in “${name}”.`,
      added: (name) => `Hai aggiunto “${name}”.`,
    },
  },

  organization: {
    profile: 'Profilo',
    loadFailed: 'Impossibile caricare l’organizzazione.',
    intro:
      'Nome, logo, sito web e colore del brand compaiono sui passaporti pubblici.',
    website: 'Sito web',
    saved: 'Modifiche salvate.',
    republishHint:
      'I passaporti pubblicati mostrano le modifiche salvate quando li ripubblichi.',

    logo: 'Logo',
    currentLogo: 'Logo attuale',
    noLogo: 'Nessun logo',
    logoHint: 'Viene salvato appena lo scegli.',
    dropNew: 'Trascina qui un nuovo logo o',
    drop: 'Trascina qui il tuo logo o',
    chooseFile: 'scegli un file',
    toReplace: 'per sostituire il logo',
    forLogo: 'per il logo',
    oneLogo: (fileName) => `${fileName}: il logo è una sola immagine.`,
    removeLogo: 'Rimuovi logo',
    logoSaved: 'Logo salvato.',
    logoRemoved: 'Logo rimosso.',

    brandColour: 'Colore del brand',
    brandColourHint: 'Usato sui passaporti pubblici',
    timeZone: 'Fuso orario',
    timeZoneHint:
      'Nelle analisi, i giorni iniziano a mezzanotte in questo fuso orario',
    baseUrl: 'URL pubblico di base',
    baseUrlHint: 'Impostato dalla configurazione del server',

    enterName: 'Inserisci il nome dell’organizzazione.',
    websiteFormat: 'Usa un indirizzo web come https://nordvik.example.',
    colourFormat: 'Usa un colore come #2F3281.',
  },
};
