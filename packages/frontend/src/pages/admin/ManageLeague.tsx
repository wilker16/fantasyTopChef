import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { leaguesApi } from '../../api/leagues';
import { Navbar } from '../../components/layout/Navbar';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { useLeague } from '../../hooks/useLeague';

export const ManageLeague: React.FC = () => {
  const { leagueId } = useParams<{ leagueId: string }>();
  const { league, isLoading } = useLeague(leagueId);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (league?.inviteCode) setInviteCode(league.inviteCode);
  }, [league]);

  const generateNewCode = async () => {
    if (!leagueId) return;
    setIsGenerating(true);
    try {
      const data = await leaguesApi.newInviteCode(leagueId);
      setInviteCode(data.inviteCode);
    } finally {
      setIsGenerating(false);
    }
  };

  const copyCode = () => {
    if (inviteCode) {
      navigator.clipboard.writeText(inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (isLoading) return <><Navbar /><LoadingSpinner /></>;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">
          Manage: {league?.name}
        </h1>

        {/* Invite code */}
        <div className="card mb-4">
          <h2 className="font-semibold text-gray-700 mb-3">Invite Code</h2>
          <div className="flex items-center gap-3">
            <span className="text-3xl font-mono font-bold text-brand-600 tracking-widest">
              {inviteCode ?? '——'}
            </span>
            <button onClick={copyCode} className="btn-secondary text-sm">
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <button onClick={generateNewCode} disabled={isGenerating} className="btn-secondary text-sm">
              {isGenerating ? '…' : 'Regenerate'}
            </button>
          </div>
        </div>

        {/* Commissioner actions */}
        <div className="grid grid-cols-2 gap-3">
          <Link to={`/leagues/${leagueId}/scoring-rules`} className="card hover:shadow-md transition-shadow text-center">
            <div className="text-2xl mb-2">⚖️</div>
            <p className="font-medium text-gray-800">Scoring Rules</p>
            <p className="text-xs text-gray-500 mt-1">Set point values per category</p>
          </Link>
          <Link to={`/leagues/${leagueId}/enter-scores`} className="card hover:shadow-md transition-shadow text-center">
            <div className="text-2xl mb-2">📺</div>
            <p className="font-medium text-gray-800">Enter Episode Results</p>
            <p className="text-xs text-gray-500 mt-1">After each episode airs</p>
          </Link>
          <Link to={`/leagues/${leagueId}/tiebreaker-setup`} className="card hover:shadow-md transition-shadow text-center">
            <div className="text-2xl mb-2">❓</div>
            <p className="font-medium text-gray-800">Tiebreaker Questions</p>
            <p className="text-xs text-gray-500 mt-1">Set and grade questions</p>
          </Link>
          <Link to={`/leagues/${leagueId}/standings`} className="card hover:shadow-md transition-shadow text-center">
            <div className="text-2xl mb-2">🏆</div>
            <p className="font-medium text-gray-800">View Standings</p>
            <p className="text-xs text-gray-500 mt-1">Current league rankings</p>
          </Link>
        </div>
      </main>
    </div>
  );
};
