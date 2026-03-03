import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { scoringApi } from '../../api/scoring';
import { leaguesApi } from '../../api/leagues';
import { Navbar } from '../../components/layout/Navbar';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import type { EpisodePublic } from '../../types';

export const EpisodeRecap: React.FC = () => {
  const { leagueId } = useParams<{ leagueId: string }>();
  const [episodes, setEpisodes] = useState<EpisodePublic[]>([]);
  const [selected, setSelected] = useState<EpisodePublic | null>(null);
  const [recap, setRecap] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!leagueId) return;
    scoringApi
      .getEpisodes(leagueId)
      .then(setEpisodes)
      .finally(() => setIsLoading(false));
  }, [leagueId]);

  const handleSelect = (ep: EpisodePublic) => {
    setSelected(ep);
    setRecap(ep.recap ?? '');
    setSuccess(false);
    setError(null);
  };

  const handleSave = async () => {
    if (!selected || !leagueId) return;
    setIsSaving(true);
    setError(null);
    setSuccess(false);
    try {
      await leaguesApi.updateEpisodeRecap(leagueId, selected.episodeNumber, recap);
      setEpisodes((prev) =>
        prev.map((e) => (e.episodeNumber === selected.episodeNumber ? { ...e, recap } : e))
      );
      setSelected((prev) => (prev ? { ...prev, recap } : prev));
      setSuccess(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save recap');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <><Navbar /><LoadingSpinner /></>;

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-4">
          <Link
            to={`/leagues/${leagueId}/manage`}
            className="text-sm"
            style={{ color: 'var(--ink-muted)' }}
          >
            ← Back to League Management
          </Link>
        </div>

        <h1
          className="font-display font-semibold mb-6"
          style={{ fontSize: '1.75rem', letterSpacing: '-0.035em', color: 'var(--ink)' }}
        >
          Episode Recaps
        </h1>

        {episodes.length === 0 ? (
          <div className="card text-center py-12" style={{ color: 'var(--ink-muted)' }}>
            No episodes have been scored yet. Enter episode results first.
          </div>
        ) : (
          <>
            {/* Episode selector */}
            <div className="card mb-4">
              <h2
                className="font-semibold mb-3"
                style={{ fontSize: '0.875rem', color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}
              >
                Select an Episode
              </h2>
              <div className="flex flex-wrap gap-2">
                {episodes.map((ep) => (
                  <button
                    key={ep.episodeNumber}
                    onClick={() => handleSelect(ep)}
                    style={{
                      fontSize: '0.8125rem',
                      padding: '6px 14px',
                      borderRadius: '8px',
                      border: `1px solid ${selected?.episodeNumber === ep.episodeNumber ? 'var(--brand)' : 'var(--card-border)'}`,
                      background: selected?.episodeNumber === ep.episodeNumber ? 'var(--brand)' : '#ffffff',
                      color: selected?.episodeNumber === ep.episodeNumber ? '#ffffff' : 'var(--ink-soft)',
                      fontWeight: 500,
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      position: 'relative',
                    }}
                  >
                    Ep {ep.episodeNumber}
                    {ep.recap && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '-3px',
                          right: '-3px',
                          width: '8px',
                          height: '8px',
                          borderRadius: '50%',
                          background: 'var(--brand)',
                          border: '1.5px solid #fff',
                        }}
                      />
                    )}
                  </button>
                ))}
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-faint)', marginTop: '10px' }}>
                Orange dot = recap already written
              </p>
            </div>

            {/* Recap editor */}
            {selected && (
              <div className="card">
                <h2
                  className="font-display font-semibold mb-1"
                  style={{ fontSize: '1.125rem', letterSpacing: '-0.025em', color: 'var(--ink)' }}
                >
                  Episode {selected.episodeNumber}{selected.title ? `: ${selected.title}` : ''}
                </h2>
                <p style={{ fontSize: '0.8125rem', color: 'var(--ink-muted)', marginBottom: '1rem' }}>
                  {new Date(selected.airDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                </p>

                <label
                  className="label"
                  style={{ marginBottom: '0.5rem', display: 'block' }}
                >
                  Recap
                </label>
                <textarea
                  rows={8}
                  value={recap}
                  onChange={(e) => { setRecap(e.target.value); setSuccess(false); }}
                  placeholder="Write your recap here — it'll appear on the Scores page above each episode's point breakdown..."
                  className="input"
                  style={{ resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.6 }}
                />

                {error && (
                  <p style={{ color: '#b91c1c', fontSize: '0.875rem', marginTop: '0.5rem' }}>{error}</p>
                )}
                {success && (
                  <p style={{ color: '#15803d', fontSize: '0.875rem', marginTop: '0.5rem' }}>
                    Recap saved! Members will see it on the Scores page.
                  </p>
                )}

                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="btn-primary mt-4"
                  style={{ width: '100%' }}
                >
                  {isSaving ? 'Saving…' : 'Save Recap'}
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
