import type { Locale } from '@/i18n/locale';
import * as admin from './admin';
import * as catalogue from './catalogue';
import * as common from './common';
import * as editor from './editor';
import * as insights from './insights';
import * as passport from './passport';
import * as publishing from './publishing';
import * as shell from './shell';

/**
 * Every word of the interface, by area: `t.common.save`. English gives the
 * shape, and each area's Italian must match it.
 */
export type Messages = {
  common: typeof common.en;
  shell: typeof shell.en;
  catalogue: typeof catalogue.en;
  editor: typeof editor.en;
  publishing: typeof publishing.en;
  passport: typeof passport.en;
  insights: typeof insights.en;
  admin: typeof admin.en;
};

export const messages: Record<Locale, Messages> = {
  en: {
    common: common.en,
    shell: shell.en,
    catalogue: catalogue.en,
    editor: editor.en,
    publishing: publishing.en,
    passport: passport.en,
    insights: insights.en,
    admin: admin.en,
  },
  it: {
    common: common.it,
    shell: shell.it,
    catalogue: catalogue.it,
    editor: editor.it,
    publishing: publishing.it,
    passport: passport.it,
    insights: insights.it,
    admin: admin.it,
  },
};

/** The words for `locale`. Client components use useMessages() instead. */
export function messagesFor(locale: Locale): Messages {
  return messages[locale];
}
