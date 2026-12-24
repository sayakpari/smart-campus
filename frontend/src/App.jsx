import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext.jsx';
import { ToastProvider } from '@/context/ToastContext.jsx';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import AppRoutes from '@/routes/AppRoutes.jsx';
import ServerWakeBanner from '@/components/ServerWakeBanner.jsx';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
            <ServerWakeBanner />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
