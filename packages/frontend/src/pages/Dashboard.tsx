import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { leaguesApi } from '../api/leagues';
import { Navbar } from '../components/layout/Navbar';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import type { LeaguePublic } from '../types';

export const Dashboard: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [leagues, setLeagues] = useState<LeaguePublic[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    leaguesApi
      .myLeagues()
      .then(setLeagues)
      .catch((e) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Leagues</h1>
            <p className="text-gray-500 mt-1">Welcome back, {user?.username}!</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => navigate('/leagues/join')}
              className="btn-secondary text-sm"
            >
              Join League
            </button>
            {isAdmin && (
              <Link to="/admin/leagues/create" className="btn-primary text-sm">
                Create League
              </Link>
            )}
          </div>
        </div>

        {isLoading && <LoadingSpinner />}
        {error && <p className="text-red-500">{error}</p>}

        {!isLoading && leagues.length === 0 && (
          <div className="card text-center py-12">
            <div className="text-5xl mb-4">🍴</div>
            <h2 className="text-lg font-semibold text-gray-700 mb-2">No leagues yet</h2>
            <p className="text-gray-500 mb-4">Join a league with an invite code to get started.</p>
            <button onClick={() => navigate('/leagues/join')} className="btn-primary">
              Join a League
            </button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {leagues.map((league) => (
            <Link
              key={league.leagueId}
              to={`/leagues/${league.leagueId}/standings`}
              className="card hover:shadow-md transition-shadow group"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900 group-hover:text-brand-600 transition-colors">
                    {league.name}
                  </h3>
                  <p className="text-sm text-gray-500 mt-0.5">Season {league.season}</p>
                </div>
                {league.isCommissioner && (
                  <span className="badge badge-blue">Commissioner</span>
                )}
              </div>
              <div className="mt-4 flex items-center gap-4 text-sm text-gray-500">
                <span>
                  Pick deadline:{' '}
                  <span className="text-gray-700">
                    {new Date(league.pickDeadline).toLocaleDateString()}
                  </span>
                </span>
                <span
                  className={`badge ${league.isActive ? 'badge-green' : 'badge-red'}`}
                >
                  {league.isActive ? 'Active' : 'Ended'}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
};
