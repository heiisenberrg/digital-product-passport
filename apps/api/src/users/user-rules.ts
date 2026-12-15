import {
  BusinessRuleError,
  type FieldIssue,
} from '../common/errors/domain-errors.js';

type Role = 'ADMIN' | 'EDITOR';

export interface UserState {
  id: string;
  role: Role;
  isActive: boolean;
}

export interface UserChange {
  role?: Role;
  isActive?: boolean;
  password?: string;
}

/**
 * Why an administrator can't make this change to a user, or null:
 * - the last active administrator stays an active administrator, so the
 *   organization is never left without one;
 * - nobody deactivates themselves (they'd be signed out mid-click);
 * - your own password is changed in Settings, where the current one is asked
 *   for, not reset here.
 * `activeAdmins` counts the organization's active administrators, read under
 * a lock so two changes at once can't both pass.
 */
export function userChangeError(
  actorId: string,
  target: UserState,
  change: UserChange,
  activeAdmins: number,
): BusinessRuleError | null {
  const lastAdmin = target.role === 'ADMIN' && target.isActive;
  if (lastAdmin && activeAdmins <= 1) {
    const issues: FieldIssue[] = [];
    if (change.role === 'EDITOR') {
      issues.push({
        path: 'role',
        message: 'You can’t change the role of the last active administrator.',
      });
    }
    if (change.isActive === false) {
      issues.push({
        path: 'isActive',
        message: 'You can’t deactivate the last active administrator.',
      });
    }
    const [first] = issues;
    if (first) return new BusinessRuleError(first.message, issues);
  }
  if (target.id === actorId) {
    if (change.isActive === false) {
      return fieldRule('isActive', 'You can’t deactivate your own account.');
    }
    if (change.password !== undefined) {
      return fieldRule('password', 'Change your own password in Settings.');
    }
  }
  return null;
}

function fieldRule(path: string, message: string): BusinessRuleError {
  return new BusinessRuleError(message, [{ path, message }]);
}
