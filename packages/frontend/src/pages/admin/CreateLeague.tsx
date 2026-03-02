import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { leaguesApi } from '../../api/leagues';
import { Navbar } from '../../components/layout/Navbar';

export const CreateLeague: React.FC = () => {
  const [name, setName] = useState('');
  const [pickDeadline, setPickDeadline] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ leagueId: string; inviteCode: string } | null>(null);
  const navigate = useNavigate();

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !pickDeadline) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await leaguesApi.create({ name, pickDeadline: new Date(pickDeadline).toISOString() });
      setResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to create league');
    } finally {
      setIsLoading(false);
    }
  };

  if (result) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <main className="max-w-md mx-auto px-4 py-16">
          <div className="card text-center">
            <div className="text-5xl mb-4">🎉</div>
            <h1 className="text-xl font-bold text-gray-900 mb-2">League Created!</h1>
            <p className="text-gray-500 mb-6">Share this invite code with your league members.</p>
            <div className="bg-brand-50 border border-brand-200 rounded-xl py-4 px-6 mb-6">
              <p className="text-sm text-brand-600 mb-1">Invite Code</p>
              <p className="text-4xl font-bold font-mono tracking-widest text-brand-700">
                {result.inviteCode}
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => navigate(`/leagues/${result.leagueId}/manage`)}
                className="btn-primary flex-1"
              >
                Manage League
              </button>
              <button onClick={() => navigate('/admin')} className="btn-secondary flex-1">
                Back to Admin
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-md mx-auto px-4 py-16">
        <div className="card">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">Create League</h1>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">League Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. The Flavor Chasers"
                required
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Pick Deadline
              </label>
              <p className="text-xs text-gray-400 mb-1">
                Picks lock at this date/time. Set to after Week 1 airs.
              </p>
              <input
                type="datetime-local"
                value={pickDeadline}
                onChange={(e) => setPickDeadline(e.target.value)}
                required
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <button type="submit" disabled={isLoading} className="btn-primary w-full">
              {isLoading ? 'Creating…' : 'Create League'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
