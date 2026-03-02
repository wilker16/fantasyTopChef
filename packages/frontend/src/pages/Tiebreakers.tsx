import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import { Navbar } from '../components/layout/Navbar';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import type { TiebreakerQuestionsPublic } from '../types';

interface TiebreakerAnswers {
  answers: Record<string, string>;
  submittedAt: string;
  score: number | null;
}

export const Tiebreakers: React.FC = () => {
  const { leagueId } = useParams<{ leagueId: string }>();
  const [questions, setQuestions] = useState<TiebreakerQuestionsPublic | null>(null);
  const [myAnswers, setMyAnswers] = useState<TiebreakerAnswers | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!leagueId) return;
    Promise.all([
      api.get<TiebreakerQuestionsPublic>(`/api/v1/leagues/${leagueId}/tiebreakers`),
      api.get<TiebreakerAnswers | null>(`/api/v1/leagues/${leagueId}/tiebreakers/answers/me`),
    ])
      .then(([q, a]) => {
        setQuestions(q);
        setMyAnswers(a);
        if (a?.answers) setAnswers(a.answers);
      })
      .catch((e) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, [leagueId]);

  const deadlinePassed =
    questions?.answerDeadline && new Date(questions.answerDeadline) < new Date();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leagueId) return;
    setIsSaving(true);
    setError(null);
    try {
      await api.post(`/api/v1/leagues/${leagueId}/tiebreakers/answers`, { answers });
      setSaved(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save answers');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <><Navbar /><LoadingSpinner /></>;

  const qs = questions?.questions ?? [];

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Tiebreaker Questions</h1>
        {questions?.answerDeadline && (
          <p className="text-gray-500 mb-6 text-sm">
            Answer deadline:{' '}
            <span className="font-medium">{new Date(questions.answerDeadline).toLocaleString()}</span>
          </p>
        )}

        {error && <p className="text-red-500 mb-4">{error}</p>}
        {qs.length === 0 && (
          <div className="card text-center py-12 text-gray-400">
            The commissioner hasn't set tiebreaker questions yet.
          </div>
        )}

        {qs.length > 0 && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {qs.map((q, i) => (
              <div key={q.questionId} className="card">
                <label className="block text-gray-700 font-medium mb-2">
                  {i + 1}. {q.text}{' '}
                  <span className="text-xs text-brand-500 font-normal">({q.pointValue} pts)</span>
                </label>

                {q.correctAnswer !== null && (
                  <div className="mb-2 text-sm text-green-700 bg-green-50 rounded-lg px-3 py-1.5">
                    Correct answer: <strong>{q.correctAnswer}</strong>
                  </div>
                )}

                <input
                  type="text"
                  value={answers[q.questionId] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.questionId]: e.target.value }))
                  }
                  disabled={!!deadlinePassed || !!myAnswers}
                  placeholder="Your answer…"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-gray-50 disabled:text-gray-400"
                />
              </div>
            ))}

            {!deadlinePassed && !myAnswers && (
              <button type="submit" disabled={isSaving} className="btn-primary w-full">
                {isSaving ? 'Saving…' : saved ? 'Saved ✓' : 'Submit Answers'}
              </button>
            )}

            {myAnswers && !deadlinePassed && (
              <p className="text-center text-sm text-gray-500">
                Answers submitted on {new Date(myAnswers.submittedAt).toLocaleString()}
              </p>
            )}
          </form>
        )}
      </main>
    </div>
  );
};
