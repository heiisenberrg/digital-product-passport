/** @vitest-environment happy-dom */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LocaleScript } from './LocaleScript';

/** Runs the script as the browser does while reading the page. */
function runScript() {
  const page = document.createElement('div');
  page.innerHTML = renderToStaticMarkup(<LocaleScript />);
  new Function(page.querySelector('script')?.textContent ?? '')();
}

const html = document.documentElement;

describe('LocaleScript', () => {
  it('marks the page Italian and hides it when Italian was chosen', () => {
    document.cookie = 'locale=it; Path=/';

    runScript();

    expect(html.lang).toBe('it');
    expect(html).toHaveAttribute('data-locale-pending');
  });

  it('leaves the page alone otherwise', () => {
    document.cookie = 'locale=en; Path=/';

    runScript();

    expect(html.lang).toBe('en');
    expect(html).not.toHaveAttribute('data-locale-pending');
  });
});
