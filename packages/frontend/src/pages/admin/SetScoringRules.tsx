import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { leaguesApi } from '../../api/leagues';
import { Navbar } from '../../components/layout/Navbar';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { SCORING_CATEGORY_LABELS } from '../../types';
import type { ScoringRulesPublic, ScoringCategory } from '../../types';

const CATEGORIES: ScoringCategory[] = [
  'eliminationWin',
  'quickfireWin',
  'eliminationTopMention',
  'quickfireTopMention',
  'eliminationBottom3',
  'quickfireBottom3',
];

export const SetScoringRules: React.FC = () => {
  const { leagueId } = useParams<{ leagueId: string }>();
  const [rules, setRules] = useState<ScoringRulesPublic | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!leagueId) return;
    leaguesApi
      .getScoringRules(leagueId)
      .then(setRules)
      .catch((e) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, [leagueId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leagueId || !rules) return;
    setIsSaving(true);
    setError(null);
    try {
      const updated = await leaguesApi.setScoringRules(leagueId, rules);
      setRules(updated);
      setSaved(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save rules');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <><Navbar /><LoadingSpinner /></>;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-md mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Scoring Rules</h1>
        <p className="text-gray-500 mb-6 text-sm">
          Set the point values for each scoring category. Use negative numbers for penalties.
        </p>

        {error && <p className="text-red-500 mb-4">{error}</p>}

        {rules && (
          <form onSubmit={handleSave} className="card space-y-4">
            {CATEGORIES.map((cat) => (
              <div key={cat} className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700">
                  {SCORING_CATEGORY_LABELS[cat]}
                </label>
                <input
                  type="number"
                  value={rules[cat]}
                  onChange={(e) =>
                    setRules((prev) => prev ? { ...prev, [cat]: Number(e.target.value) } : prev)
                  }
                  className="w-20 border border-gray-300 rounded-lg px-3 py-1.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            ))}

            <button type="submit" disabled={isSaving} className="btn-primary w-full mt-2">
              {isSaving ? 'Saving…' : saved ? 'Saved ✓' : 'Save Rules'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
};
