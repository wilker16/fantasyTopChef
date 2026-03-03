import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

export const Landing: React.FC = () => {
  const { user, isLoading, signIn } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && user) navigate('/dashboard');
  }, [user, isLoading, navigate]);

  if (isLoading) return <LoadingSpinner fullscreen />;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--nav-bg)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top accent line */}
      <div style={{ height: '3px', background: 'var(--brand)', flexShrink: 0 }} />

      {/* Main hero */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '4rem 1.5rem',
          position: 'relative',
          overflow: 'hidden',
          textAlign: 'center',
        }}
      >
        {/* Warm radial glow behind the headline */}
        <div
          aria-hidden
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -58%)',
            width: '720px',
            height: '720px',
            background: 'radial-gradient(ellipse at center, rgba(241,114,38,0.10) 0%, transparent 65%)',
            pointerEvents: 'none',
          }}
        />

        {/* Season pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '5px 14px',
            borderRadius: '100px',
            background: 'rgba(241,114,38,0.10)',
            border: '1px solid rgba(241,114,38,0.22)',
            color: '#f8ba7d',
            fontSize: '0.6875rem',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: '2rem',
            position: 'relative',
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: 'var(--brand)',
              display: 'inline-block',
              boxShadow: '0 0 6px rgba(241,114,38,0.8)',
            }}
          />
          Season 23 · Charlotte, NC
        </div>

        {/* Headline */}
        <h1
          className="font-display"
          style={{
            fontSize: 'clamp(3rem, 10vw, 6.5rem)',
            fontWeight: 600,
            lineHeight: 1.0,
            letterSpacing: '-0.045em',
            color: 'rgba(255,255,255,0.93)',
            marginBottom: '0.25em',
            position: 'relative',
          }}
        >
          Top Chef
        </h1>
        <h1
          className="font-display"
          style={{
            fontSize: 'clamp(3rem, 10vw, 6.5rem)',
            fontWeight: 600,
            lineHeight: 1.0,
            letterSpacing: '-0.045em',
            color: 'var(--brand)',
            marginBottom: '1.75rem',
            position: 'relative',
          }}
        >
          Fantasy
        </h1>

        {/* Subtext */}
        <p
          style={{
            maxWidth: '340px',
            color: 'rgba(255,255,255,0.38)',
            fontSize: '1rem',
            lineHeight: 1.65,
            letterSpacing: '-0.01em',
            marginBottom: '2.75rem',
            position: 'relative',
          }}
        >
          Draft six cheftestants. Score points each episode.
          Dominate your league all season long.
        </p>

        {/* CTA button */}
        <button
          onClick={signIn}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '10px',
            padding: '14px 30px',
            borderRadius: '12px',
            background: 'var(--brand)',
            color: '#ffffff',
            fontSize: '0.9375rem',
            fontWeight: 600,
            letterSpacing: '-0.015em',
            border: 'none',
            cursor: 'pointer',
            boxShadow: '0 2px 10px rgba(241,114,38,0.35), 0 1px 2px rgba(0,0,0,0.25)',
            transition: 'all 0.18s cubic-bezier(0.4,0,0.2,1)',
            position: 'relative',
          }}
          onMouseEnter={e => {
            const el = e.currentTarget as HTMLButtonElement;
            el.style.background = 'var(--brand-hover)';
            el.style.transform = 'translateY(-2px)';
            el.style.boxShadow = '0 6px 20px rgba(241,114,38,0.45), 0 2px 4px rgba(0,0,0,0.25)';
          }}
          onMouseLeave={e => {
            const el = e.currentTarget as HTMLButtonElement;
            el.style.background = 'var(--brand)';
            el.style.transform = 'translateY(0)';
            el.style.boxShadow = '0 2px 10px rgba(241,114,38,0.35), 0 1px 2px rgba(0,0,0,0.25)';
          }}
        >
          Sign In to Play
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M3 8h10M9 4l4 4-4 4"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {/* Hint */}
        <p
          style={{
            marginTop: '1.75rem',
            fontSize: '0.75rem',
            color: 'rgba(255,255,255,0.20)',
            letterSpacing: '0.01em',
            position: 'relative',
          }}
        >
          Need an invite code? Ask your league commissioner.
        </p>
      </div>

      {/* Footer rule */}
      <div
        style={{
          borderTop: '1px solid rgba(255,255,255,0.06)',
          padding: '1.25rem',
          textAlign: 'center',
        }}
      >
        <p
          style={{
            fontSize: '0.6875rem',
            color: 'rgba(255,255,255,0.18)',
            letterSpacing: '0.08em',
            fontWeight: 600,
            textTransform: 'uppercase',
          }}
        >
          Top Chef Fantasy · Season 23
        </p>
      </div>
    </div>
  );
};
