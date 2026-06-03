import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dashboard — Support Admin',
  description: 'Customer Support Admin Dashboard',
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
