import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';

export const Navbar: React.FC = () => {
  const { user, signOut, isAdmin, displayName } = useAuth();
  const { leagueId } = useParams();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <header className="bg-white border-b border-gray-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-6">
            <Link to="/dashboard" className="flex items-center gap-2">
              <span className="text-2xl">🍳</span>
              <span className="font-bold text-lg text-brand-600 hidden sm:block">
                Top Chef Fantasy
              </span>
            </Link>

            {leagueId && (
              <nav className="flex items-center gap-1 text-sm">
                <Link
                  to={`/leagues/${leagueId}/standings`}
                  className="px-3 py-1.5 rounded-md text-gray-600 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                >
                  Standings
                </Link>
                <Link
                  to={`/leagues/${leagueId}/team`}
                  className="px-3 py-1.5 rounded-md text-gray-600 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                >
                  My Team
                </Link>
                <Link
                  to={`/leagues/${leagueId}/scores`}
                  className="px-3 py-1.5 rounded-md text-gray-600 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                >
                  Scores
                </Link>
                <Link
                  to={`/leagues/${leagueId}/tiebreakers`}
                  className="px-3 py-1.5 rounded-md text-gray-600 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                >
                  Tiebreakers
                </Link>
                <Link
                  to={`/leagues/${leagueId}/chat`}
                  className="px-3 py-1.5 rounded-md text-gray-600 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                >
                  Smack Talk
                </Link>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
              <Link to="/admin" className="text-sm text-brand-600 font-medium hover:underline">
                Admin
              </Link>
            )}
            {user && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600 hidden sm:block">
                  {displayName}
                </span>
                <button
                  onClick={handleSignOut}
                  className="text-sm text-gray-500 hover:text-gray-700"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
