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

export interface NavItem {
  label: string;
  href: string;
  icon: ComponentType<SvgIconProps>;
}

export interface NavGroup {
  label: string;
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
    label: 'Workspace',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: DashboardOutlined },
      { label: 'Products', href: '/products', icon: Inventory2Outlined },
      {
        label: 'Product Passports',
        href: '/passports',
        icon: ContactPageOutlined,
      },
      { label: 'Analytics', href: '/analytics', icon: BarChartOutlined },
    ],
  },
  {
    label: 'Administration',
    adminOnly: true,
    items: [
      { label: 'Users', href: '/users', icon: PeopleOutlined },
      { label: 'Categories', href: '/categories', icon: LocalOfferOutlined },
      { label: 'Organization', href: '/organization', icon: BusinessOutlined },
    ],
  },
  {
    label: 'Account',
    items: [{ label: 'Settings', href: '/settings', icon: SettingsOutlined }],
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
