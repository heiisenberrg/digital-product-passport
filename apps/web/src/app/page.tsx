import { redirect } from 'next/navigation';

/** The home page is the Dashboard (signed out, the route guard sends you to sign-in first). */
export default function Home() {
  redirect('/dashboard');
}
