import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { scoringApi } from '../api/scoring';
import { Navbar } from '../components/layout/Navbar';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { SCORING_CATEGORY_LABELS } from '../types';
import type { MyScorePublic } from '../types';

export const ScoreDetail: React.FC = () => {
  const { leagueId } = useParams<{ leagueId: string }>();
  const [scores, setScores] = useState<MyScorePublic | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!leagueId) return;
    scoringApi
      .myScores(leagueId)
      .then(setScores)
      .finally(() => setIsLoading(false));
  }, [leagueId]);

  if (isLoading) return <><Navbar /><LoadingSpinner /></>;

  const episodes = scores
    ? Object.entries(scores.episodeScores).sort(([a], [b]) => Number(a) - Number(b))
    : [];

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">My Score Breakdown</h1>
          <div className="text-right">
            <div className="text-3xl font-bold text-brand-600">{scores?.totalPoints ?? 0}</div>
            <div className="text-sm text-gray-500">total points</div>
          </div>
        </div>

        {episodes.length === 0 && (
          <div className="card text-center py-12 text-gray-400">
            No episode scores yet.
          </div>
        )}

        {episodes.map(([epNum, epScore]) => (
          <div key={epNum} className="card mb-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-gray-900">Episode {epNum}</h2>
              <span className={`text-lg font-bold ${epScore.points >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                {epScore.points >= 0 ? '+' : ''}{epScore.points} pts
              </span>
            </div>

            {epScore.breakdown.length === 0 ? (
              <p className="text-sm text-gray-400">No points scored this episode.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-400 text-xs uppercase">
                    <th className="pb-2">Chef</th>
                    <th className="pb-2">Category</th>
                    <th className="pb-2 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {epScore.breakdown.map((line, i) => (
                    <tr key={i}>
                      <td className="py-1.5 font-medium text-gray-700">{line.chefName}</td>
                      <td className="py-1.5 text-gray-500">
                        {SCORING_CATEGORY_LABELS[line.category]}
                      </td>
                      <td className={`py-1.5 text-right font-medium ${line.points >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                        {line.points >= 0 ? '+' : ''}{line.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}

        {(scores?.tiebreakerScore ?? 0) !== 0 && (
          <div className="card">
            <div className="flex justify-between items-center">
              <span className="font-semibold text-gray-700">Tiebreaker Bonus</span>
              <span className="text-lg font-bold text-brand-600">+{scores!.tiebreakerScore}</span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
