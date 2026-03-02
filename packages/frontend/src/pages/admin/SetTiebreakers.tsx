import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { Navbar } from '../../components/layout/Navbar';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import type { TiebreakerQuestionsPublic, TiebreakerQuestion } from '../../types';

interface NewQuestion {
  text: string;
  type: 'chef_pick' | 'number' | 'free_text';
  pointValue: number;
}

const BLANK_QUESTION: NewQuestion = { text: '', type: 'free_text', pointValue: 5 };

export const SetTiebreakers: React.FC = () => {
  const { leagueId } = useParams<{ leagueId: string }>();
  const [questions, setQuestions] = useState<TiebreakerQuestionsPublic | null>(null);
  const [newQs, setNewQs] = useState<NewQuestion[]>([{ ...BLANK_QUESTION }]);
  const [answerDeadline, setAnswerDeadline] = useState('');
  const [correctAnswers, setCorrectAnswers] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!leagueId) return;
    api
      .get<TiebreakerQuestionsPublic>(`/api/v1/leagues/${leagueId}/tiebreakers`)
      .then((q) => {
        setQuestions(q);
        if (q.questions.length > 0) {
          setNewQs(q.questions.map((q) => ({ text: q.text, type: q.type, pointValue: q.pointValue })));
          // Pre-fill existing correct answers
          const answers: Record<string, string> = {};
          q.questions.forEach((q) => { if (q.correctAnswer) answers[q.questionId] = q.correctAnswer; });
          setCorrectAnswers(answers);
        }
        if (q.answerDeadline) setAnswerDeadline(q.answerDeadline.slice(0, 16));
      })
      .catch((e) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, [leagueId]);

  const saveQuestions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leagueId) return;
    setIsSaving(true);
    setError(null);
    try {
      const updated = await api.put<TiebreakerQuestionsPublic>(
        `/api/v1/leagues/${leagueId}/tiebreakers`,
        { questions: newQs, answerDeadline: answerDeadline ? new Date(answerDeadline).toISOString() : undefined }
      );
      setQuestions(updated);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setIsSaving(false);
    }
  };

  const gradeAnswers = async () => {
    if (!leagueId) return;
    setIsGrading(true);
    try {
      await api.post(`/api/v1/leagues/${leagueId}/tiebreakers/grade`, { answers: correctAnswers });
      alert('Grading complete! Scores have been updated.');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to grade');
    } finally {
      setIsGrading(false);
    }
  };

  const updateQ = (i: number, field: keyof NewQuestion, value: string | number) => {
    setNewQs((prev) => prev.map((q, idx) => (idx === i ? { ...q, [field]: value } : q)));
  };

  if (isLoading) return <><Navbar /><LoadingSpinner /></>;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Tiebreaker Setup</h1>

        {error && <p className="text-red-500 mb-4">{error}</p>}

        <form onSubmit={saveQuestions} className="card space-y-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Answer Deadline</label>
            <input
              type="datetime-local"
              value={answerDeadline}
              onChange={(e) => setAnswerDeadline(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {newQs.map((q, i) => (
            <div key={i} className="border border-gray-100 rounded-xl p-4 space-y-2 bg-gray-50">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-600">Question {i + 1}</span>
                {newQs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setNewQs((prev) => prev.filter((_, idx) => idx !== i))}
                    className="text-xs text-red-400 hover:text-red-600"
                  >
                    Remove
                  </button>
                )}
              </div>
              <input
                type="text"
                value={q.text}
                onChange={(e) => updateQ(i, 'text', e.target.value)}
                placeholder="e.g. Who wins the finale?"
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              <div className="flex gap-3">
                <select
                  value={q.type}
                  onChange={(e) => updateQ(i, 'type', e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="chef_pick">Chef Pick</option>
                  <option value="number">Number</option>
                  <option value="free_text">Free Text</option>
                </select>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-gray-500">Points:</label>
                  <input
                    type="number"
                    value={q.pointValue}
                    onChange={(e) => updateQ(i, 'pointValue', Number(e.target.value))}
                    min={0}
                    className="w-16 border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setNewQs((prev) => [...prev, { ...BLANK_QUESTION }])}
            className="btn-secondary w-full text-sm"
          >
            + Add Question
          </button>

          <button type="submit" disabled={isSaving} className="btn-primary w-full">
            {isSaving ? 'Saving…' : 'Save Questions'}
          </button>
        </form>

        {/* Grading section — shown after questions are saved and answers locked */}
        {questions && questions.questions.length > 0 && (
          <div className="card space-y-4">
            <h2 className="font-semibold text-gray-700">Grade Answers</h2>
            <p className="text-sm text-gray-500">
              Enter the correct answers below, then click Grade to update all scores.
            </p>
            {questions.questions.map((q: TiebreakerQuestion) => (
              <div key={q.questionId}>
                <label className="block text-sm text-gray-700 mb-1">{q.text}</label>
                <input
                  type="text"
                  value={correctAnswers[q.questionId] ?? ''}
                  onChange={(e) =>
                    setCorrectAnswers((prev) => ({ ...prev, [q.questionId]: e.target.value }))
                  }
                  placeholder="Correct answer…"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            ))}
            <button onClick={gradeAnswers} disabled={isGrading} className="btn-primary w-full">
              {isGrading ? 'Grading…' : 'Grade Answers'}
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
