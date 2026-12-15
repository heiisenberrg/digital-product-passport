import { PassportNotFound } from '@/features/passports/components/PassportGone';

/** An unknown or malformed passport link: the design's "We can’t find this passport". */
export default function PassportNotFoundPage() {
  return <PassportNotFound />;
}
