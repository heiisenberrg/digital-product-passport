/**
 * Errors thrown by use cases and services when a business rule says no.
 *
 * They know nothing about HTTP: a use case throws `NotFoundError`, and the
 * ErrorResponseFilter turns it into a 404 response. That keeps business code
 * testable without Nest, and keeps every status code decision in one place.
 */
export abstract class DomainError extends Error {
  /** Machine-readable kind; the filter maps it to an HTTP status and an error type. */
  abstract readonly kind: DomainErrorKind;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export type DomainErrorKind =
  | 'not-found'
  | 'duplicate'
  | 'conflict'
  | 'business-rule'
  | 'forbidden'
  | 'gone';

/** A field-level error, e.g. `{ path: 'materials.2.percentage', message: 'Must be above 0' }`. */
export interface FieldIssue {
  path: string;
  message: string;
}

/** The thing asked for doesn't exist, or belongs to another organization. → 404 */
export class NotFoundError extends DomainError {
  readonly kind = 'not-found';

  constructor(entity: string) {
    super(`${entity} not found.`);
  }
}

/** The thing already exists, e.g. a SKU and serial number another product uses. → 409 */
export class DuplicateError extends DomainError {
  readonly kind = 'duplicate';

  constructor(
    message: string,
    readonly issues: FieldIssue[] = [],
  ) {
    super(message);
  }
}

/**
 * The thing is in the wrong state for this, e.g. unpublishing a product that
 * isn't published. → 409
 */
export class ConflictError extends DomainError {
  readonly kind = 'conflict';

  constructor(
    message: string,
    readonly issues: FieldIssue[] = [],
  ) {
    super(message);
  }
}

/**
 * The input is well-formed but breaks a business rule, e.g. materials that add up
 * to more than 100 %. Can name the fields at fault. → 422
 */
export class BusinessRuleError extends DomainError {
  readonly kind = 'business-rule';

  constructor(
    message: string,
    readonly issues: FieldIssue[] = [],
  ) {
    super(message);
  }
}

/** The user is signed in but may not do this. → 403 */
export class ForbiddenError extends DomainError {
  readonly kind = 'forbidden';
}

/**
 * It existed but was withdrawn, e.g. the passport of a deleted product. → 410
 * `extensions` become extra members of the error, for what the client
 * still needs to explain it (RFC 9457 allows them).
 */
export class GoneError extends DomainError {
  readonly kind = 'gone';

  constructor(
    message: string,
    readonly extensions: Record<string, unknown> = {},
  ) {
    super(message);
  }
}
