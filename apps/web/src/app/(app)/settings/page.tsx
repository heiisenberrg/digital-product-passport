import type { Metadata } from 'next';
import { SettingsView } from '@/features/settings/components/SettingsView';

export const metadata: Metadata = { title: 'Settings' };

/** Settings, for everyone signed in: their account, password and theme. */
export default function SettingsPage() {
  return <SettingsView />;
}
