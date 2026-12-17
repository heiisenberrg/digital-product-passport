/**
 * The CSS rules that style `element`, as Emotion wrote them into the page:
 * each sx becomes a class, and each rule goes in a <style> of its own, an
 * @media rule with its query. A DOM in Node runs no CSS animations and
 * can't tell whether `(scripting: enabled)` matches, so tests of motion read
 * the CSS instead.
 */
export function cssOf(element: Element): string[] {
  const classes = [...element.classList].filter((name) =>
    name.startsWith('css-'),
  );
  return [...document.querySelectorAll('style')]
    .map((style) => style.textContent ?? '')
    .filter((rule) =>
      // ".css-abc", but not ".css-abcd".
      classes.some((name) => new RegExp(`\\.${name}(?![\\w-])`).test(rule)),
    );
}
