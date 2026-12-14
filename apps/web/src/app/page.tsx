import { redirect } from 'next/navigation';

/** Until the signed-in app exists, the home page is the System status page. */
export default function Home() {
  redirect('/status');
}
