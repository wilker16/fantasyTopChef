import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

export const Landing: React.FC = () => {
  const { user, isLoading, signIn } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && user) navigate('/dashboard');
  }, [user, isLoading, navigate]);

  if (isLoading) return <LoadingSpinner fullscreen />;

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-600 to-brand-800 flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="text-8xl mb-6">🍳</div>
        <h1 className="text-4xl font-bold text-white mb-3">Top Chef Fantasy</h1>
        <p className="text-brand-200 text-lg mb-2">Season 23</p>
        <p className="text-brand-100 mb-10">
          Draft your team of cheftestants, score points each week, and dominate your league.
        </p>

        <button
          onClick={signIn}
          className="w-full flex items-center justify-center gap-3 bg-white text-gray-700 font-semibold py-3 px-6 rounded-xl shadow-lg hover:shadow-xl hover:bg-gray-50 transition-all"
        >
          Sign In / Create Account
        </button>

        <p className="text-brand-300 text-sm mt-6">
          Need an invite code? Ask your league commissioner.
        </p>
      </div>
    </div>
  );
};
