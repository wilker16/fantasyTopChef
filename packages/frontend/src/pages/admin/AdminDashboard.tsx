import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { Navbar } from '../../components/layout/Navbar';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import type { LeaguePublic } from '../../types';

export const AdminDashboard: React.FC = () => {
  const [leagues, setLeagues] = useState<LeaguePublic[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    api.get<LeaguePublic[]>('/api/v1/admin/leagues')
      .then(setLeagues)
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <><Navbar /><LoadingSpinner /></>;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-4">
          <Link to="/dashboard" className="text-sm text-gray-500 hover:text-gray-700">
            ← Back to Dashboard
          </Link>
        </div>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <div className="flex gap-2">
            <Link to="/admin/enter-scores" className="btn-secondary">
              Enter Episode Scores
            </Link>
            <Link to="/admin/leagues/create" className="btn-primary">
              Create League
            </Link>
          </div>
        </div>

        <div className="card mb-6">
          <h2 className="font-semibold text-gray-700 mb-4">All Leagues</h2>
          {leagues.length === 0 && <p className="text-gray-400 text-sm">No leagues yet.</p>}
          <div className="space-y-2">
            {leagues.map((league) => (
              <div key={league.leagueId} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                <div>
                  <span className="font-medium text-gray-800">{league.name}</span>
                  {league.inviteCode && (
                    <span className="ml-2 text-xs font-mono text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                      {league.inviteCode}
                    </span>
                  )}
                </div>
                <Link
                  to={`/leagues/${league.leagueId}/manage`}
                  className="text-sm text-brand-600 hover:underline"
                >
                  Manage
                </Link>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};
