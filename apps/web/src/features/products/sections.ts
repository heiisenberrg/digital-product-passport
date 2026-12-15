/**
 * The product editor's sections, one URL each, in the tab order. A section
 * joins this list in the branch that builds it, so no tab ever leads to a
 * page that doesn't exist yet.
 */
export const SECTIONS = [
  { key: 'general', label: 'General information', path: '/edit' },
  { key: 'materials', label: 'Materials', path: '/materials' },
  { key: 'sustainability', label: 'Sustainability', path: '/sustainability' },
  { key: 'certifications', label: 'Certifications', path: '/certifications' },
  { key: 'documents', label: 'Documents', path: '/documents' },
  { key: 'images', label: 'Images', path: '/images' },
  { key: 'preview', label: 'Preview', path: '/preview' },
] as const;

export type EditorSection = (typeof SECTIONS)[number]['key'];

/** "/products/{id}/materials" for the Materials tab. */
export function sectionHref(productId: string, section: EditorSection): string {
  const { path } = SECTIONS.find((item) => item.key === section)!;
  return `/products/${productId}${path}`;
}

export function sectionLabel(section: EditorSection): string {
  return SECTIONS.find((item) => item.key === section)!.label;
}
