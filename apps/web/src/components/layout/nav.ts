import BarChartOutlined from '@mui/icons-material/BarChartOutlined';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import ContactPageOutlined from '@mui/icons-material/ContactPageOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import type { ComponentType } from 'react';
import type { UserRole } from '@/features/auth/session';
import type { Messages } from '@/i18n/messages';

/** A name in the word file's `shell.nav`: the Sidebar shows it in the page's language. */
export type NavLabel = keyof Messages['shell']['nav'];

export interface NavItem {
  labelKey: NavLabel;
  href: string;
  icon: ComponentType<SvgIconProps>;
}

export interface NavGroup {
  labelKey: NavLabel;
  /** Hidden, label and all, from editors. */
  adminOnly?: boolean;
  items: NavItem[];
}

/**
 * The sidebar's links. Each page adds its item here when it lands: Product
 * Passports and Analytics under Workspace; Users, Categories and
 * Organization under Administration; Settings under Account.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'workspace',
    items: [
      { labelKey: 'dashboard', href: '/dashboard', icon: DashboardOutlined },
      { labelKey: 'products', href: '/products', icon: Inventory2Outlined },
      {
        labelKey: 'passports',
        href: '/passports',
        icon: ContactPageOutlined,
      },
      { labelKey: 'analytics', href: '/analytics', icon: BarChartOutlined },
    ],
  },
  {
    labelKey: 'administration',
    adminOnly: true,
    items: [
      { labelKey: 'users', href: '/users', icon: PeopleOutlined },
      { labelKey: 'categories', href: '/categories', icon: LocalOfferOutlined },
      {
        labelKey: 'organization',
        href: '/organization',
        icon: BusinessOutlined,
      },
    ],
  },
  {
    labelKey: 'account',
    items: [
      { labelKey: 'settings', href: '/settings', icon: SettingsOutlined },
    ],
  },
];

/** The groups this role sees, without empty ones. Unknown role (still loading): no admin group. */
export function visibleNavGroups(role: UserRole | undefined): NavGroup[] {
  return NAV_GROUPS.filter(
    (group) => group.items.length > 0 && (!group.adminOnly || role === 'ADMIN'),
  );
}

/** A link is active on its own page and on the pages under it (/products/123 → Products). */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
