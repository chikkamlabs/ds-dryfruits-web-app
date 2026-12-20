import type { Metadata } from 'next';
import './globals.css';
import QZTrayLoader from '@/components/QZTrayLoader';

export const metadata: Metadata = {
  title: 'ds-dryfruits-web-app',
  description: 'Welcome to DS Dry Fruits Web Application',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <QZTrayLoader />

        {children}
      </body>
    </html>
  );
}