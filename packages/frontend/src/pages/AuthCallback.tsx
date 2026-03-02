import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

/**
 * Handles the OAuth redirect from Cognito Hosted UI.
 * Amplify automatically exchanges the auth code for tokens;
 * this page just waits and redirects to dashboard.
 */
export const AuthCallback: React.FC = () => {
  const { refreshSession } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    refreshSession().then(() => navigate('/dashboard', { replace: true }));
  }, [refreshSession, navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <LoadingSpinner size="lg" />
      <p className="text-gray-500">Signing you in…</p>
    </div>
  );
};
