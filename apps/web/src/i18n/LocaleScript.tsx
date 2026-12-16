import { LOCALE_COOKIE, LOCALE_PENDING_ATTRIBUTE } from './locale';

// Runs while the browser reads the HTML, before anything is painted.
const SCRIPT = `if (document.cookie.split('; ').includes('${LOCALE_COOKIE}=it')) {
  document.documentElement.lang = 'it';
  document.documentElement.setAttribute('${LOCALE_PENDING_ATTRIBUTE}', '');
}`;

// Hidden while pending. The animation shows the page after 1 s whatever
// happens, so a page whose JavaScript fails never stays blank.
const STYLE = `html[${LOCALE_PENDING_ATTRIBUTE}] body {
  visibility: hidden;
  animation: locale-reveal 0s 1s forwards;
}
@keyframes locale-reveal {
  to { visibility: visible; }
}`;

/**
 * Pages are prebuilt in English. For a visitor who chose Italian, this hides
 * the page before its first paint until I18nProvider has rendered it in
 * Italian, so English never flashes. The same trick InitColorSchemeScript
 * uses for the theme: a script that runs before React does.
 */
export function LocaleScript() {
  return (
    <>
      <style>{STYLE}</style>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </>
  );
}
