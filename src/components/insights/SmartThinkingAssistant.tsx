import { useState } from 'react';
import { BrainCircuit, ChevronDown, ChevronUp, Loader2, Send, AlertCircle } from 'lucide-react';
import { useMediCare } from '../../context/MediCareContext';
import { useAuth } from '../../context/AuthContext';
import { calculateAdherenceStats } from '../../utils/scheduling';

export function SmartThinkingAssistant() {
  const { user } = useAuth();
  const { medicines, doses } = useMediCare();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [thoughts, setThoughts] = useState<string[]>([]);
  const [showThoughts, setShowThoughts] = useState(false);

  const presetQuestions = [
    'How can I organize my daily reminder times to reduce afternoon missed doses?',
    'Summarize my medication adherence patterns and refill readiness for my next doctor visit.',
  ];

  const runAnalysis = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (trimmed.length < 3) return;
    setLoading(true);
    setError(null);
    setAnswer(null);
    setThoughts([]);

    try {
      const stats = calculateAdherenceStats(doses, medicines, new Date().toISOString(), 14, user?.timeZone);
      const summaryContext = JSON.stringify({
        activeMedicines: medicines
          .filter((m) => m.status === 'active')
          .map((m) => ({
            name: m.medicineName,
            type: m.medicineType,
            times: m.reminderTimes,
            foodTiming: m.foodTiming,
            remainingQuantity: m.remainingQuantity,
            refillThreshold: m.refillThreshold,
            expiryDate: m.expiryDate,
          })),
        adherence14Days: {
          percentage: stats.adherencePercentage,
          taken: stats.takenCount,
          missed: stats.missedCount,
          medicineBreakdown: stats.medicineBreakdown,
        },
      });

      const res = await fetch('/api/insights/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          summaryContext,
          language: user?.preferredLanguage || 'en',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to analyze schedule insights.');
      } else {
        setAnswer(data.answer);
        setThoughts(Array.isArray(data.thoughtSummaries) ? data.thoughtSummaries : []);
      }
    } catch {
      setError('Network error while connecting to the analysis service.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="Smart Schedule and Adherence Insights"
      className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F6] text-[#0D7377] dark:bg-teal-950/60 dark:text-teal-400">
            <BrainCircuit className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-display font-semibold text-[#172B3A] dark:text-slate-100">
              Smart Schedule & Adherence Analyzer
            </h3>
            <p className="mt-0.5 text-xs text-[#738294] dark:text-slate-400">
              Deep-reasoning schedule insights and doctor-visit summaries based on your logged adherence data. Informational only — never replaces medical advice.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {presetQuestions.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setQuestion(q);
              void runAnalysis(q);
            }}
            className="rounded-lg border border-[#E8EDF2] bg-[#F7F9FC] px-3 py-1.5 text-left text-xs font-medium text-[#172B3A] hover:border-[#0D7377] hover:text-[#0D7377] transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runAnalysis(question);
        }}
        className="mt-4 flex flex-col gap-2 sm:flex-row"
      >
        <label htmlFor="smart-insight-query" className="sr-only">
          Ask a schedule or adherence question
        </label>
        <input
          id="smart-insight-query"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about reminder timing, adherence trends, or preparing questions for your pharmacist..."
          className="min-h-[42px] flex-1 rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm text-[#172B3A] placeholder:text-[#738294] focus:border-[#0D7377] focus:outline-none focus:ring-2 focus:ring-[#0D7377]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 3}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#0D7377] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0A5C5F] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          <span>{loading ? 'Thinking...' : 'Analyze'}</span>
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {answer && (
        <div className="mt-4 space-y-3 rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] p-4 dark:border-slate-800 dark:bg-slate-800/50">
          {thoughts.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowThoughts((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7377] dark:text-teal-400"
              >
                {showThoughts ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                <span>{showThoughts ? 'Hide reasoning trace' : 'View reasoning trace'}</span>
              </button>
              {showThoughts && (
                <div className="mt-2 rounded-lg border border-[#E8EDF2] bg-white p-3 text-xs leading-relaxed text-[#4A5D70] whitespace-pre-wrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  {thoughts.join('\n\n')}
                </div>
              )}
            </div>
          )}
          <div className="text-sm leading-relaxed text-[#172B3A] whitespace-pre-wrap dark:text-slate-200">
            {answer}
          </div>
        </div>
      )}
    </section>
  );
}
