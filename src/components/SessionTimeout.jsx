// src/components/SessionTimeout.jsx
import { AlertCircle } from 'lucide-react';
import { useIdleTimeout } from '../hooks/useIdleTimeout';

// Configurable via .env so you can test the demo without waiting an hour
// Default: 60 minutes timeout, 60 second warning
const TIMEOUT_MIN = Number(import.meta.env.VITE_SESSION_TIMEOUT_MIN || 60);
const WARNING_SEC = Number(import.meta.env.VITE_SESSION_WARNING_SEC || 60);

export default function SessionTimeout({ onTimeout }) {
  const { showWarning, secondsLeft, stayLoggedIn } = useIdleTimeout({
    timeoutMs: TIMEOUT_MIN * 60 * 1000,
    warningMs: WARNING_SEC * 1000,
    onTimeout,
  });

  if (!showWarning) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 text-center">
        <div className="flex justify-center mb-4">
          <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center">
            <AlertCircle className="w-7 h-7 text-amber-600" />
          </div>
        </div>
        <h3 className="text-xl font-bold text-secondary mb-2">Session Expiring</h3>
        <p className="text-gray-600 mb-5">
          You'll be logged out in{' '}
          <span className="font-bold text-amber-600">{secondsLeft}s</span>{' '}
          due to inactivity.
        </p>
        <button
          onClick={stayLoggedIn}
          className="bg-primary text-white px-6 py-2 rounded-xl font-semibold hover:bg-blue-700 transition"
        >
          Stay Logged In
        </button>
      </div>
    </div>
  );
}