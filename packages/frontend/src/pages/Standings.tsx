import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { scoringApi } from '../api/scoring';
import { Navbar } from '../components/layout/Navbar';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import type { StandingEntry } from '../types';

const MEDALS = ['🥇', '🥈', '🥉'];

export const Standings: React.FC = () => {
  const { leagueId } = useParams<{ leagueId: string }>();
  const [standings, setStandings] = useState<StandingEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!leagueId) return;
    scoringApi
      .standings(leagueId)
      .then(setStandings)
      .catch((e) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, [leagueId]);

  if (isLoading) return <><Navbar /><LoadingSpinner /></>;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">League Standings</h1>

        {error && <p className="text-red-500">{error}</p>}

        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="px-4 py-3 text-left text-gray-500 font-medium w-10">#</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Team</th>
                <th className="px-4 py-3 text-right text-gray-500 font-medium">Tiebreaker</th>
                <th className="px-4 py-3 text-right text-gray-500 font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {standings.map((entry, i) => (
                <tr
                  key={entry.userId}
                  className={`hover:bg-gray-50 transition-colors ${i === 0 ? 'bg-yellow-50' : ''}`}
                >
                  <td className="px-4 py-3 text-center text-lg">
                    {i < 3 ? MEDALS[i] : <span className="text-gray-400">{entry.rank}</span>}
                  </td>
                  <td className="px-4 py-3">
                    {entry.teamName && (
                      <div className="font-medium text-gray-900">{entry.teamName}</div>
                    )}
                    <span className={entry.teamName ? 'text-xs text-gray-500' : 'font-medium text-gray-900'}>
                      {entry.displayName}
                    </span>
                    {/* Episode score pills */}
                    <div className="flex flex-wrap gap-1 mt-1">
                      {Object.entries(entry.episodeScores)
                        .sort(([a], [b]) => Number(a) - Number(b))
                        .map(([ep, pts]) => (
                          <span
                            key={ep}
                            className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                              pts > 0 ? 'bg-green-100 text-green-700' : pts < 0 ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-500'
                            }`}
                          >
                            Ep{ep}: {pts > 0 ? '+' : ''}{pts}
                          </span>
                        ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-gray-500">
                    {entry.tiebreakerScore !== 0 && `+${entry.tiebreakerScore}`}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-lg text-brand-600">
                    {entry.totalPoints}
                  </td>
                </tr>
              ))}
              {standings.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-gray-400">
                    No scores yet — episode data hasn't been entered.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
};
