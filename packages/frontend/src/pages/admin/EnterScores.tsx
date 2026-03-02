import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { chefsApi } from '../../api/chefs';
import { adminEpisodesApi } from '../../api/scoring';
import { Navbar } from '../../components/layout/Navbar';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import type { ChefPublic, EpisodePublic } from '../../types';

type Category = 'quickfireWinner' | 'quickfireTop' | 'quickfireBottom3' | 'eliminationWinner' | 'eliminationTop' | 'eliminationBottom3';

const CATEGORY_LABELS: Record<Category, string> = {
  quickfireWinner: 'Quickfire Winner',
  quickfireTop: 'Quickfire Top Mention',
  quickfireBottom3: 'Quickfire Bottom 3',
  eliminationWinner: 'Elimination Winner',
  eliminationTop: 'Elimination Top Mention',
  eliminationBottom3: 'Elimination Bottom 3',
};

const SINGLE_SELECT: Category[] = ['quickfireWinner', 'eliminationWinner'];

const DEFAULT_FORM = {
  episodeNumber: 1,
  airDate: '',
  title: '',
  quickfireWinner: [] as string[],
  quickfireTop: [] as string[],
  quickfireBottom3: [] as string[],
  eliminationWinner: [] as string[],
  eliminationTop: [] as string[],
  eliminationBottom3: [] as string[],
  eliminated: '' as string,
};

export const EnterScores: React.FC = () => {
  const [chefs, setChefs] = useState<ChefPublic[]>([]);
  const [episodes, setEpisodes] = useState<EpisodePublic[]>([]);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([chefsApi.list(), adminEpisodesApi.list()])
      .then(([c, e]) => {
        setChefs(c);
        setEpisodes(e);
        // Pre-fill next episode number
        setForm((f) => ({ ...f, episodeNumber: (e.length ?? 0) + 1 }));
      })
      .finally(() => setIsLoading(false));
  }, []);

  const toggleChef = (cat: Category, chefId: string) => {
    setForm((prev) => {
      const current = prev[cat] as string[];
      if (SINGLE_SELECT.includes(cat)) {
        return { ...prev, [cat]: current.includes(chefId) ? [] : [chefId] };
      }
      return {
        ...prev,
        [cat]: current.includes(chefId) ? current.filter((id) => id !== chefId) : [...current, chefId],
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const isExisting = episodes.some((ep) => ep.episodeNumber === form.episodeNumber);
      if (isExisting) {
        await adminEpisodesApi.update(form.episodeNumber, {
          ...form,
          eliminated: form.eliminated || null,
        });
      } else {
        await adminEpisodesApi.create({
          ...form,
          eliminated: form.eliminated || null,
        });
      }
      setSuccess(true);
      // Reload episodes
      adminEpisodesApi.list().then(setEpisodes);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save episode');
    } finally {
      setIsSaving(false);
    }
  };

  const loadEpisode = (ep: EpisodePublic) => {
    setForm({
      episodeNumber: ep.episodeNumber,
      airDate: ep.airDate.split('T')[0],
      title: ep.title,
      quickfireWinner: ep.quickfireWinner,
      quickfireTop: ep.quickfireTop,
      quickfireBottom3: ep.quickfireBottom3,
      eliminationWinner: ep.eliminationWinner,
      eliminationTop: ep.eliminationTop,
      eliminationBottom3: ep.eliminationBottom3,
      eliminated: ep.eliminated ?? '',
    });
    setSuccess(false);
  };

  if (isLoading) return <><Navbar /><LoadingSpinner /></>;

  const activeChefs = chefs.filter((c) => !c.eliminated);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-8">
        <div className="mb-4">
          <Link to="/admin" className="text-sm text-gray-500 hover:text-gray-700">
            ← Back to Admin
          </Link>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Enter Episode Results</h1>

        {/* Past episodes list */}
        {episodes.length > 0 && (
          <div className="card mb-6">
            <h2 className="font-semibold text-gray-700 mb-3">Previous Episodes (click to edit)</h2>
            <div className="flex flex-wrap gap-2">
              {episodes.map((ep) => (
                <button
                  key={ep.episodeNumber}
                  onClick={() => loadEpisode(ep)}
                  className="text-sm px-3 py-1.5 rounded-lg border border-gray-200 hover:border-brand-400 hover:text-brand-600 transition-colors"
                >
                  Ep {ep.episodeNumber}: {ep.title}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="card space-y-6">
          {/* Episode meta */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Episode #</label>
              <input
                type="number"
                value={form.episodeNumber}
                onChange={(e) => setForm((f) => ({ ...f, episodeNumber: Number(e.target.value) }))}
                min={1}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Air Date</label>
              <input
                type="date"
                value={form.airDate}
                onChange={(e) => setForm((f) => ({ ...f, airDate: e.target.value }))}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Fire & Ice"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          {/* Per-category chef checkboxes */}
          {(Object.keys(CATEGORY_LABELS) as Category[]).map((cat) => (
            <div key={cat}>
              <h3 className="text-sm font-semibold text-gray-700 mb-2">
                {CATEGORY_LABELS[cat]}{' '}
                <span className="text-xs text-gray-400 font-normal">
                  {SINGLE_SELECT.includes(cat) ? '(select one)' : '(select all that apply)'}
                </span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {activeChefs.map((chef) => {
                  const isSelected = (form[cat] as string[]).includes(chef.chefId);
                  return (
                    <button
                      key={chef.chefId}
                      type="button"
                      onClick={() => toggleChef(cat, chef.chefId)}
                      className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                        isSelected
                          ? 'bg-brand-500 border-brand-500 text-white'
                          : 'border-gray-200 text-gray-600 hover:border-brand-300'
                      }`}
                    >
                      {chef.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Eliminated */}
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-2">Eliminated (if any)</h3>
            <select
              value={form.eliminated}
              onChange={(e) => setForm((f) => ({ ...f, eliminated: e.target.value }))}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="">— No elimination —</option>
              {activeChefs.map((c) => (
                <option key={c.chefId} value={c.chefId}>{c.name}</option>
              ))}
            </select>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}
          {success && <p className="text-green-600 text-sm">Episode saved! Scores have been recalculated.</p>}

          <button type="submit" disabled={isSaving} className="btn-primary w-full">
            {isSaving ? 'Saving & Recalculating…' : 'Save Episode Results'}
          </button>
        </form>
      </main>
    </div>
  );
};
