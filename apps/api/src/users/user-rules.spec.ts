import { userChangeError, type UserState } from './user-rules.js';

const admin: UserState = { id: 'admin-1', role: 'ADMIN', isActive: true };
const editor: UserState = { id: 'editor-1', role: 'EDITOR', isActive: true };
const issues = (error: ReturnType<typeof userChangeError>) =>
  error?.issues.map(({ path, message }) => `${path}: ${message}`);

describe('userChangeError', () => {
  describe('the last active administrator', () => {
    it('keeps the administrator role', () => {
      const error = userChangeError('editor-9', admin, { role: 'EDITOR' }, 1);
      expect(error?.message).toBe(
        'You can’t change the role of the last active administrator.',
      );
      expect(issues(error)).toEqual([
        'role: You can’t change the role of the last active administrator.',
      ]);
    });

    it('stays active', () => {
      const error = userChangeError('other', admin, { isActive: false }, 1);
      expect(issues(error)).toEqual([
        'isActive: You can’t deactivate the last active administrator.',
      ]);
    });

    it('reports both fields when both change', () => {
      const error = userChangeError(
        'other',
        admin,
        { role: 'EDITOR', isActive: false },
        1,
      );
      expect(issues(error)).toHaveLength(2);
    });

    it('may still get a new password, or be set to what it already is', () => {
      expect(
        userChangeError('other', admin, { password: 'x'.repeat(12) }, 1),
      ).toBeNull();
      expect(
        userChangeError('other', admin, { role: 'ADMIN', isActive: true }, 1),
      ).toBeNull();
    });
  });

  it('lets an administrator be demoted or deactivated while another stays', () => {
    expect(userChangeError('admin-2', admin, { role: 'EDITOR' }, 2)).toBeNull();
    expect(
      userChangeError('admin-2', admin, { isActive: false }, 2),
    ).toBeNull();
  });

  it('lets administrators demote themselves while another stays', () => {
    expect(userChangeError('admin-1', admin, { role: 'EDITOR' }, 2)).toBeNull();
  });

  it('refuses deactivating your own account', () => {
    const error = userChangeError('admin-1', admin, { isActive: false }, 2);
    expect(issues(error)).toEqual([
      'isActive: You can’t deactivate your own account.',
    ]);
  });

  it('sends your own password change to Settings', () => {
    const error = userChangeError(
      'admin-1',
      admin,
      { password: 'x'.repeat(12) },
      2,
    );
    expect(issues(error)).toEqual([
      'password: Change your own password in Settings.',
    ]);
  });

  it('allows any change to an editor', () => {
    expect(
      userChangeError(
        'admin-1',
        editor,
        { role: 'ADMIN', isActive: false, password: 'x'.repeat(12) },
        1,
      ),
    ).toBeNull();
  });

  it('allows reactivating a deactivated administrator', () => {
    const deactivated: UserState = { ...admin, id: 'admin-3', isActive: false };
    expect(
      userChangeError('admin-1', deactivated, { isActive: true }, 1),
    ).toBeNull();
  });
});
