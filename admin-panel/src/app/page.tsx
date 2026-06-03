import { redirect } from 'next/navigation';

/**
 * Root "/" redirects to the login page.
 * Authenticated users will be bounced to /dashboard by the login page itself.
 */
export default function RootPage() {
  redirect('/login');
}
