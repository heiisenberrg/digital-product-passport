import { BadRequestException } from '@nestjs/common';
import type { FieldIssue } from '../errors/domain-errors.js';

/** One issue as a Standard Schema validator (Zod here) reports it. */
export interface SchemaIssue {
  readonly message: string;
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>;
}

/**
 * Thrown by the global validation pipe when a body, query or route param doesn't
 * match its Zod schema. Unlike Nest's default (a list of strings), it keeps each
 * issue's field path, so the web app can put each message under its own input.
 */
export class RequestValidationException extends BadRequestException {
  readonly issues: FieldIssue[];

  constructor(issues: readonly SchemaIssue[]) {
    super('Your request has invalid fields.');
    this.issues = issues.map((issue) => ({
      path: formatPath(issue.path),
      message: issue.message,
    }));
  }
}

/** `['materials', 2, 'percentage']` → `'materials.2.percentage'`; no path → `''` (the whole value). */
function formatPath(path: SchemaIssue['path']): string {
  if (!path) return '';
  return path
    .map((segment) =>
      typeof segment === 'object' ? String(segment.key) : String(segment),
    )
    .join('.');
}
