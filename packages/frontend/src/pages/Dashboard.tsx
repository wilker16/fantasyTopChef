import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { leaguesApi } from '../api/leagues';
import { Navbar } from '../components/layout/Navbar';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import type { LeaguePublic } from '../types';

export const Dashboard: React.FC = () => {
  const { displayName, isAdmin } = useAuth();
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
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 py-10">

        {/* Page header */}
        <div className="flex items-end justify-between mb-8">
          <div>
            <p
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--brand)',
                marginBottom: '0.4rem',
              }}
            >
              Welcome back, {displayName}
            </p>
            <h1 className="font-display font-semibold" style={{ fontSize: '2rem', letterSpacing: '-0.035em', color: 'var(--ink)', lineHeight: 1.1 }}>
              My Leagues
            </h1>
          </div>
          <div className="flex gap-2 mb-1">
            <button
              onClick={() => navigate('/leagues/join')}
              className="btn-secondary"
            >
              Join League
            </button>
            {isAdmin && (
              <Link to="/admin/leagues/create" className="btn-primary">
                Create League
              </Link>
            )}
          </div>
        </div>

        {isLoading && <LoadingSpinner />}
        {error && (
          <div
            className="card"
            style={{ borderColor: '#fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: '0.875rem' }}
          >
            {error}
          </div>
        )}

        {/* Empty state */}
        {!isLoading && leagues.length === 0 && (
          <div className="card text-center py-16">
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '14px',
                background: '#fef7ee',
                border: '1px solid #fbd7af',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.5rem',
                margin: '0 auto 1.25rem',
              }}
            >
              🍴
            </div>
            <h2
              className="font-display font-semibold"
              style={{ fontSize: '1.25rem', letterSpacing: '-0.025em', color: 'var(--ink)', marginBottom: '0.5rem' }}
            >
              No leagues yet
            </h2>
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.9375rem', marginBottom: '1.5rem' }}>
              Join a league with an invite code to get started.
            </p>
            <button onClick={() => navigate('/leagues/join')} className="btn-primary">
              Join a League
            </button>
          </div>
        )}

        {/* League grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          {leagues.map((league) => (
            <Link
              key={league.leagueId}
              to={`/leagues/${league.leagueId}/standings`}
              className="card-interactive"
              style={{ textDecoration: 'none', display: 'block' }}
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3
                    className="font-display font-semibold"
                    style={{ fontSize: '1.125rem', letterSpacing: '-0.025em', color: 'var(--ink)', lineHeight: 1.25 }}
                  >
                    {league.name}
                  </h3>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                    Season {league.season}
                  </p>
                </div>
                {league.isCommissioner && (
                  <span className="badge-orange shrink-0">Commissioner</span>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  fontSize: '0.8125rem',
                  color: 'var(--ink-muted)',
                }}
              >
                <span>
                  Picks due{' '}
                  <span style={{ color: 'var(--ink-soft)', fontWeight: 500 }}>
                    {new Date(league.pickDeadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                </span>
                <span className={league.isActive ? 'badge-green' : 'badge-red'}>
                  {league.isActive ? 'Active' : 'Ended'}
                </span>
              </div>

              {/* Arrow indicator */}
              <div
                style={{
                  marginTop: '1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  color: 'var(--brand)',
                  letterSpacing: '-0.01em',
                }}
              >
                View standings
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path d="M2.5 7h9M7.5 3.5L11 7l-3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
};
