import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { leaguesApi } from '../api/leagues';
import { Navbar } from '../components/layout/Navbar';

export const JoinLeague: React.FC = () => {
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const { leagueId } = await leaguesApi.join(code.trim().toUpperCase());
      navigate(`/leagues/${leagueId}/standings`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to join league');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-md mx-auto px-4 py-16">
        <div className="card">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Join a League</h1>
          <p className="text-gray-500 mb-6">Enter the 6-character invite code from your commissioner.</p>

          <form onSubmit={handleJoin} className="space-y-4">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABC123"
              maxLength={6}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-2xl tracking-widest font-mono text-center uppercase focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <button
              type="submit"
              disabled={isLoading || code.length < 6}
              className="btn-primary w-full py-3"
            >
              {isLoading ? 'Joining…' : 'Join League'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
