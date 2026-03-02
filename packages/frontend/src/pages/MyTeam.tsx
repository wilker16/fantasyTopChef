import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { chefsApi } from '../api/chefs';
import { api } from '../api/client';
import { Navbar } from '../components/layout/Navbar';
import { ChefCard } from '../components/chefs/ChefCard';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { useLeague } from '../hooks/useLeague';
import type { ChefPublic, UserPicksPublic } from '../types';

const MAX_PICKS = 6;

export const MyTeam: React.FC = () => {
  const { leagueId } = useParams<{ leagueId: string }>();
  const { league } = useLeague(leagueId);
  const [chefs, setChefs] = useState<ChefPublic[]>([]);
  const [_picks, setPicks] = useState<UserPicksPublic | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [teamName, setTeamName] = useState('');
  const [isSavingTeamName, setIsSavingTeamName] = useState(false);
  const [teamNameSaved, setTeamNameSaved] = useState(false);

  const deadlinePassed = league ? new Date(league.pickDeadline) < new Date() : false;

  useEffect(() => {
    if (!leagueId) return;
    Promise.all([
      chefsApi.list(),
      api.get<UserPicksPublic | null>(`/api/v1/leagues/${leagueId}/picks`),
      api.get<{ teamName?: string }>(`/api/v1/leagues/${leagueId}/members/me`).catch(() => null),
    ])
      .then(([chefsData, picksData, memberData]) => {
        setChefs(chefsData);
        setPicks(picksData);
        if (picksData?.picks) setSelected(new Set(picksData.picks));
        if (memberData?.teamName) setTeamName(memberData.teamName);
      })
      .catch((e) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, [leagueId]);

  const handleSaveTeamName = async () => {
    if (!leagueId || !teamName.trim()) return;
    setIsSavingTeamName(true);
    try {
      await api.put(`/api/v1/leagues/${leagueId}/members/me`, { teamName: teamName.trim() });
      setTeamNameSaved(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save team name');
    } finally {
      setIsSavingTeamName(false);
    }
  };

  const toggleChef = (chefId: string) => {
    if (deadlinePassed) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(chefId)) {
        next.delete(chefId);
      } else if (next.size < MAX_PICKS) {
        next.add(chefId);
      }
      return next;
    });
    setSaved(false);
  };

  const handleSave = async () => {
    if (!leagueId || selected.size !== MAX_PICKS) return;
    setIsSaving(true);
    setError(null);
    try {
      await api.post(`/api/v1/leagues/${leagueId}/picks`, { picks: [...selected] });
      setSaved(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save picks');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <><Navbar /><LoadingSpinner /></>;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Team</h1>
            {!deadlinePassed && league && (
              <p className="text-gray-500 mt-1">
                Pick deadline:{' '}
                <span className="font-medium text-gray-700">
                  {new Date(league.pickDeadline).toLocaleString()}
                </span>
              </p>
            )}
          </div>

          {!deadlinePassed && (
            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-500">
                {selected.size}/{MAX_PICKS} selected
              </span>
              <button
                onClick={handleSave}
                disabled={selected.size !== MAX_PICKS || isSaving}
                className="btn-primary"
              >
                {isSaving ? 'Saving…' : saved ? 'Saved ✓' : 'Save Team'}
              </button>
            </div>
          )}
        </div>

        {/* Team Name */}
        <div className="card mb-6">
          <h2 className="font-semibold text-gray-700 mb-3">Team Name</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={teamName}
              onChange={(e) => { setTeamName(e.target.value); setTeamNameSaved(false); }}
              placeholder="e.g. Padma's Proteges"
              maxLength={50}
              className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <button
              onClick={handleSaveTeamName}
              disabled={!teamName.trim() || isSavingTeamName}
              className="btn-secondary text-sm"
            >
              {isSavingTeamName ? 'Saving…' : teamNameSaved ? 'Saved ✓' : 'Save'}
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-1">Shown in standings and smack talk</p>
        </div>

        {deadlinePassed && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6 text-amber-800 text-sm">
            The pick deadline has passed. Your team is locked in.
          </div>
        )}

        {error && <p className="text-red-500 mb-4">{error}</p>}

        {/* Selected team summary */}
        {selected.size > 0 && (
          <div className="card mb-6">
            <h2 className="font-semibold text-gray-700 mb-3">Your Team ({selected.size}/{MAX_PICKS})</h2>
            <div className="flex flex-wrap gap-2">
              {chefs
                .filter((c) => selected.has(c.chefId))
                .map((c) => (
                  <span key={c.chefId} className="badge badge-blue px-3 py-1 text-sm">
                    {c.name}
                  </span>
                ))}
            </div>
          </div>
        )}

        {/* Full chef grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {chefs.map((chef) => (
            <ChefCard
              key={chef.chefId}
              chef={chef}
              selected={selected.has(chef.chefId)}
              selectable={!deadlinePassed && (selected.size < MAX_PICKS || selected.has(chef.chefId))}
              onClick={() => toggleChef(chef.chefId)}
            />
          ))}
        </div>
      </main>
    </div>
  );
};
