import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';

export const Navbar: React.FC = () => {
  const { user, signOut, isAdmin, displayName } = useAuth();
  const { leagueId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const isActive = (path: string) => location.pathname.startsWith(path);

  const navLinks = leagueId
    ? [
        { to: `/leagues/${leagueId}/standings`,  label: 'Standings'   },
        { to: `/leagues/${leagueId}/team`,        label: 'My Team'     },
        { to: `/leagues/${leagueId}/scores`,      label: 'Scores'      },
        { to: `/leagues/${leagueId}/tiebreakers`, label: 'Tiebreakers' },
        { to: `/leagues/${leagueId}/chat`,        label: 'Smack Talk'  },
      ]
    : [];

  return (
    <header
      style={{ background: 'var(--nav-bg)', height: 'var(--nav-h)', position: 'sticky', top: 0, zIndex: 50 }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between">

        {/* Left: logo + league nav */}
        <div className="flex items-center gap-5">
          <Link to="/dashboard" className="flex items-center gap-2.5 shrink-0">
            <span
              style={{
                fontSize: '1.25rem',
                lineHeight: 1,
                filter: 'drop-shadow(0 0 8px rgba(241,114,38,0.5))',
              }}
            >
              🔥
            </span>
            <span
              className="font-display font-semibold hidden sm:block"
              style={{
                fontSize: '1.0625rem',
                letterSpacing: '-0.025em',
                color: 'rgba(255,255,255,0.92)',
              }}
            >
              Top Chef{' '}
              <span style={{ color: 'var(--brand)' }}>Fantasy</span>
            </span>
          </Link>

          {navLinks.length > 0 && (
            <nav className="flex items-center gap-0.5">
              {navLinks.map(({ to, label }) => {
                const active = isActive(to);
                return (
                  <Link
                    key={to}
                    to={to}
                    style={{
                      fontSize: '0.8125rem',
                      fontWeight: 500,
                      padding: '5px 10px',
                      borderRadius: '6px',
                      letterSpacing: '-0.01em',
                      color: active ? '#ffffff' : 'rgba(255,255,255,0.45)',
                      background: active ? 'rgba(255,255,255,0.09)' : 'transparent',
                      textDecoration: 'none',
                      transition: 'color 0.15s, background 0.15s',
                      position: 'relative',
                    }}
                    onMouseEnter={e => {
                      if (!active) {
                        (e.currentTarget as HTMLAnchorElement).style.color = 'rgba(255,255,255,0.80)';
                        (e.currentTarget as HTMLAnchorElement).style.background = 'rgba(255,255,255,0.05)';
                      }
                    }}
                    onMouseLeave={e => {
                      if (!active) {
                        (e.currentTarget as HTMLAnchorElement).style.color = 'rgba(255,255,255,0.45)';
                        (e.currentTarget as HTMLAnchorElement).style.background = 'transparent';
                      }
                    }}
                  >
                    {label}
                    {active && (
                      <span
                        style={{
                          position: 'absolute',
                          bottom: '-1px',
                          left: '10px',
                          right: '10px',
                          height: '2px',
                          background: 'var(--brand)',
                          borderRadius: '2px',
                        }}
                      />
                    )}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        {/* Right: admin badge + user */}
        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link
              to="/admin"
              style={{
                fontSize: '0.6875rem',
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                padding: '4px 10px',
                borderRadius: '6px',
                background: 'rgba(241,114,38,0.15)',
                color: '#f49449',
                border: '1px solid rgba(241,114,38,0.22)',
                textDecoration: 'none',
                transition: 'background 0.15s',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLAnchorElement).style.background = 'rgba(241,114,38,0.25)';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLAnchorElement).style.background = 'rgba(241,114,38,0.15)';
              }}
            >
              Admin
            </Link>
          )}

          {user && (
            <div className="flex items-center gap-3">
              <span
                className="hidden sm:block"
                style={{
                  fontSize: '0.8125rem',
                  fontWeight: 500,
                  color: 'rgba(255,255,255,0.55)',
                  letterSpacing: '-0.01em',
                }}
              >
                {displayName}
              </span>
              <button
                onClick={handleSignOut}
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  color: 'rgba(255,255,255,0.30)',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  transition: 'color 0.15s',
                  letterSpacing: '-0.01em',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.65)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.30)';
                }}
              >
                Sign out
              </button>
            </div>
          )}
        </div>

      </div>
    </header>
  );
};
