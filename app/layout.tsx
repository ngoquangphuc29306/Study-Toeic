import type {Metadata, Viewport} from 'next';
import './globals.css'; // Global styles
import { AuthEventBridge } from '@/components/AuthEventBridge';
import { ChunkLoadRecovery } from '@/components/ChunkLoadRecovery';
import { ToastProvider } from '@/contexts/ToastContext';
import { buildThemeInitScript } from '@/lib/theme/theme';

export const metadata: Metadata = {
  title: 'Easy TOEIC',
  description: 'Ứng dụng học TOEIC thông minh',
};

// Lets the browser theme the canvas and native controls before the stylesheet applies.
export const viewport: Viewport = {
  colorScheme: 'light dark',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    // The init script may set data-theme before hydration, so this element's attributes can differ (and React must never re-assert one).
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: buildThemeInitScript() }} />
      </head>
      <body suppressHydrationWarning>
        <ToastProvider>
          <AuthEventBridge />
          <ChunkLoadRecovery />
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
