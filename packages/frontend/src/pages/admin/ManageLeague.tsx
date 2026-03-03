import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { leaguesApi } from '../../api/leagues';
import { Navbar } from '../../components/layout/Navbar';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { useLeague } from '../../hooks/useLeague';

type Member = { userId: string; displayName: string; teamName?: string; isCommissioner: boolean; hasPaid?: boolean };

export const ManageLeague: React.FC = () => {
  const { leagueId } = useParams<{ leagueId: string }>();
  const { league, isLoading } = useLeague(leagueId);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    if (league?.inviteCode) setInviteCode(league.inviteCode);
  }, [league]);

  useEffect(() => {
    if (!leagueId) return;
    leaguesApi.members(leagueId).then(setMembers);
  }, [leagueId]);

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

  const togglePaid = async (member: Member) => {
    if (!leagueId) return;
    setTogglingId(member.userId);
    const newVal = !member.hasPaid;
    // Optimistic update
    setMembers((prev) => prev.map((m) => m.userId === member.userId ? { ...m, hasPaid: newVal } : m));
    try {
      await leaguesApi.updateMember(leagueId, member.userId, { hasPaid: newVal });
    } catch {
      // Revert on error
      setMembers((prev) => prev.map((m) => m.userId === member.userId ? { ...m, hasPaid: member.hasPaid } : m));
    } finally {
      setTogglingId(null);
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

        {/* Member payment status */}
        {members.length > 0 && (
          <div className="card mb-4">
            <h2 className="font-semibold text-gray-700 mb-3">Members & Payment Status</h2>
            <div className="divide-y divide-gray-100">
              {members.map((m) => (
                <div key={m.userId} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-medium text-gray-800 text-sm">{m.teamName ?? m.displayName}</span>
                    {m.teamName && <span className="text-xs text-gray-400 ml-1">({m.displayName})</span>}
                    {m.isCommissioner && <span className="ml-2 text-xs bg-brand-100 text-brand-700 px-1.5 py-0.5 rounded">Commissioner</span>}
                  </div>
                  <button
                    onClick={() => togglePaid(m)}
                    disabled={togglingId === m.userId}
                    className={`text-xs px-3 py-1 rounded-full border font-medium transition-colors ${
                      m.hasPaid
                        ? 'bg-green-100 border-green-300 text-green-700 hover:bg-green-200'
                        : 'bg-gray-100 border-gray-300 text-gray-500 hover:bg-gray-200'
                    }`}
                  >
                    {m.hasPaid ? 'Paid' : 'Unpaid'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Commissioner actions */}
        <div className="grid grid-cols-2 gap-3">
          <Link to={`/leagues/${leagueId}/scoring-rules`} className="card hover:shadow-md transition-shadow text-center">
            <div className="text-2xl mb-2">⚖️</div>
            <p className="font-medium text-gray-800">Scoring Rules</p>
            <p className="text-xs text-gray-500 mt-1">Set point values per category</p>
          </Link>
          <Link to={`/leagues/${leagueId}/recap`} className="card hover:shadow-md transition-shadow text-center">
            <div className="text-2xl mb-2">📝</div>
            <p className="font-medium text-gray-800">Episode Recaps</p>
            <p className="text-xs text-gray-500 mt-1">Write recap posts for each episode</p>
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
