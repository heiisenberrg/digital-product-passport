import type { AuthUser } from '../auth/authenticated-user.js';
import { requestOrigin } from '../common/http/request-context.js';
import type {
  AuditAction,
  AuditEntityType,
  Prisma,
  UserRole,
} from '../generated/prisma/client.js';
import type { FieldChange } from './audit-changes.js';

/** What an entry's sentence names besides its entity. */
export interface AuditDetails {
  /** The certification, the document's slot ("Warranty") or the image's file. */
  name?: string;
  /** PASSPORT_PUBLISHED: the new version; PASSPORT_UNPUBLISHED: the one taken offline. */
  version?: number;
  /** IMAGE_*: which picture. */
  image?: 'cover' | 'gallery';
  /** USER_CREATED: the new user's role. */
  role?: UserRole;
}

/** One change, as a service reports it. */
export interface AuditEntry {
  action: AuditAction;
  /** What the change was about, named as it is called now. */
  entity: { type: AuditEntityType; id: string; name: string };
  details?: AuditDetails;
  changes?: FieldChange[];
}

/**
 * Writes an audit log entry in the transaction that made the change: both are
 * saved, or neither. Who made it is `actor`; the request id and the client's
 * address come from the request being handled (request-context.ts).
 */
export async function recordChange(
  db: Prisma.TransactionClient,
  actor: AuthUser,
  entry: AuditEntry,
): Promise<void> {
  const { requestId, ipAddress } = requestOrigin();
  await db.auditLog.create({
    data: {
      organizationId: actor.organizationId,
      actorId: actor.id,
      action: entry.action,
      entityType: entry.entity.type,
      entityId: entry.entity.id,
      entityName: entry.entity.name,
      details: { ...entry.details },
      changes: (entry.changes ?? []).map((change) => ({ ...change })),
      requestId,
      ipAddress,
    },
    select: { id: true },
  });
}

/** "Administrator", "Editor": a role as the Users page names it. */
export function roleName(role: UserRole): string {
  return role === 'ADMIN' ? 'Administrator' : 'Editor';
}
