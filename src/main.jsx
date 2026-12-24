import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { AttendeeProvider } from './context/AttendeeContext.jsx';
import { APP_NAME } from './components/Logo.jsx';
import './index.css';

document.title = APP_NAME;

// API errors are already shown as toasts, so they must not also appear as
// "Uncaught (in promise)" noise when a page does not catch them.
window.addEventListener('unhandledrejection', (event) => {
  if (event.reason?.isApiError) event.preventDefault();
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <ErrorBoundary>
      <AuthProvider>
        <AttendeeProvider>
          <App />
        </AttendeeProvider>
      </AuthProvider>
    </ErrorBoundary>
    <Toaster
      position="top-center"
      richColors
      closeButton
      duration={4500}
      toastOptions={{ style: { fontFamily: 'var(--font-sans)', borderRadius: '16px' } }}
    />
  </BrowserRouter>
);
