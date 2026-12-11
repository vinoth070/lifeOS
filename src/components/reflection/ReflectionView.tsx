import React, { useMemo, useState } from 'react';
import { Mic, MicOff, Sparkles, Trash2 } from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import { addDays, formatReadableDate } from '../../lib/dates/dateUtils';
import type { NavSection, ReflectionEntry } from '../../types/lifeos';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface ReflectionViewProps {
  onAnalyzePatterns: () => void;
  onNavigate?: (sec: NavSection) => void;
}

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export const ReflectionView: React.FC<ReflectionViewProps> = ({ onAnalyzePatterns }) => {
  const { language, t } = useLanguage();
  const { todayStr, reflections, saveReflection, deleteReflection, showToast } = useLifeOS();

  const [date, setDate] = useState(todayStr);
  const [wentWell, setWentWell] = useState('');
  const [notAsPlanned, setNotAsPlanned] = useState('');
  const [mistakesNoticed, setMistakesNoticed] = useState('');
  const [whyHappened, setWhyHappened] = useState('');
  const [learned, setLearned] = useState('');
  const [improveTomorrow, setImproveTomorrow] = useState('');
  const [gratefulFor, setGratefulFor] = useState('');
  const [category, setCategory] = useState('personal');
  const [improvementAction, setImprovementAction] = useState('');
  const [followUpDate, setFollowUpDate] = useState(addDays(todayStr, 1));
  const [activeMicField, setActiveMicField] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReflectionEntry | null>(null);

  const sortedReflections = useMemo(
    () => [...reflections].sort((a, b) => b.date.localeCompare(a.date)),
    [reflections],
  );

  const speechSupported = Boolean(getSpeechCtor());

  const dictateInto = (fieldKey: string, setter: React.Dispatch<React.SetStateAction<string>>) => {
    const Ctor = getSpeechCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
    rec.interimResults = false;
    rec.continuous = false;
    setActiveMicField(fieldKey);
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript || '';
      if (text) {
        setter((prev) => (prev ? `${prev} ${text}` : text));
      }
    };
    rec.onerror = () => setActiveMicField(null);
    rec.onend = () => setActiveMicField(null);
    try {
      rec.start();
    } catch {
      setActiveMicField(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !wentWell.trim() &&
      !notAsPlanned.trim() &&
      !mistakesNoticed.trim() &&
      !learned.trim() &&
      !gratefulFor.trim()
    ) {
      return;
    }
    await saveReflection({
      date,
      wentWell: wentWell.trim().slice(0, 1500) || undefined,
      notAsPlanned: notAsPlanned.trim().slice(0, 1500) || undefined,
      mistakesNoticed: mistakesNoticed.trim().slice(0, 1500) || undefined,
      whyHappened: whyHappened.trim().slice(0, 1000) || undefined,
      learned: learned.trim().slice(0, 1000) || undefined,
      improveTomorrow: improveTomorrow.trim().slice(0, 1000) || undefined,
      gratefulFor: gratefulFor.trim().slice(0, 1000) || undefined,
      category,
      improvementAction: improvementAction.trim().slice(0, 500) || undefined,
      followUpDate: followUpDate || undefined,
    });
    setWentWell('');
    setNotAsPlanned('');
    setMistakesNoticed('');
    setWhyHappened('');
    setLearned('');
    setImproveTomorrow('');
    setGratefulFor('');
    setImprovementAction('');
    showToast(t.app.saved);
  };

  const fields = [
    { key: 'q1', label: t.reflection.q1, value: wentWell, setter: setWentWell },
    { key: 'q2', label: t.reflection.q2, value: notAsPlanned, setter: setNotAsPlanned },
    { key: 'q3', label: t.reflection.q3, value: mistakesNoticed, setter: setMistakesNoticed },
    { key: 'q4', label: t.reflection.q4, value: whyHappened, setter: setWhyHappened },
    { key: 'q5', label: t.reflection.q5, value: learned, setter: setLearned },
    { key: 'q6', label: t.reflection.q6, value: improveTomorrow, setter: setImproveTomorrow },
    { key: 'q7', label: t.reflection.q7, value: gratefulFor, setter: setGratefulFor },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.reflection.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.reflection.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onAnalyzePatterns}
          className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-accent inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <Sparkles className="w-4 h-4" />
          <span>{t.reflection.analyzePatterns}</span>
        </button>
      </div>

      {/* Structured 7-Question Reflection Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block text-sm font-medium">
            {t.expenses.date}
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
            />
          </label>
          <label className="block text-sm font-medium">
            {t.reflection.category}
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              {Object.entries(t.tasks.categories).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            {t.reflection.followUpDate}
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {fields.map((f) => (
            <div key={f.key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`ref-${f.key}`} className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {f.label}
                </label>
                {speechSupported && (
                  <button
                    type="button"
                    onClick={() => dictateInto(f.key, f.setter)}
                    aria-label={`${t.reflection.dictateHint}: ${f.label}`}
                    className={`min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center ${
                      activeMicField === f.key
                        ? 'bg-red-600 text-white'
                        : 'text-accent hover:bg-accent-soft'
                    }`}
                  >
                    {activeMicField === f.key ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}
              </div>
              <textarea
                id={`ref-${f.key}`}
                rows={2}
                value={f.value}
                onChange={(e) => f.setter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
          ))}

          <div className="space-y-1.5">
            <label htmlFor="ref-action" className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {t.reflection.improvementAction}
            </label>
            <textarea
              id="ref-action"
              rows={2}
              value={improvementAction}
              onChange={(e) => setImprovementAction(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="min-h-[46px] px-6 rounded-xl btn-accent text-sm font-semibold"
        >
          {t.reflection.saveReflection}
        </button>
      </form>

      {/* Past Reflections History */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">{t.reflection.pastEntries}</h2>
        {sortedReflections.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
            {t.reflection.emptyEntries}
          </div>
        ) : (
          <div className="space-y-4">
            {sortedReflections.map((entry) => (
              <article
                key={entry.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold">
                      {formatReadableDate(entry.date, language)}
                    </h3>
                    {entry.followUpDate && (
                      <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
                        {t.reflection.followUpDate}: {entry.followUpDate}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(entry)}
                    aria-label={`${t.app.delete}: ${entry.date}`}
                    className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-red-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <dl className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  {entry.wentWell && (
                    <div>
                      <dt className="text-xs font-medium text-slate-500">{t.reflection.q1}</dt>
                      <dd className="mt-0.5 text-slate-800 dark:text-slate-200">{entry.wentWell}</dd>
                    </div>
                  )}
                  {entry.mistakesNoticed && (
                    <div>
                      <dt className="text-xs font-medium text-slate-500">{t.reflection.q3}</dt>
                      <dd className="mt-0.5 text-slate-800 dark:text-slate-200">{entry.mistakesNoticed}</dd>
                    </div>
                  )}
                  {entry.learned && (
                    <div>
                      <dt className="text-xs font-medium text-slate-500">{t.reflection.q5}</dt>
                      <dd className="mt-0.5 text-slate-800 dark:text-slate-200">{entry.learned}</dd>
                    </div>
                  )}
                  {entry.improveTomorrow && (
                    <div>
                      <dt className="text-xs font-medium text-slate-500">{t.reflection.q6}</dt>
                      <dd className="mt-0.5 text-slate-800 dark:text-slate-200">{entry.improveTomorrow}</dd>
                    </div>
                  )}
                  {entry.gratefulFor && (
                    <div>
                      <dt className="text-xs font-medium text-slate-500">{t.reflection.q7}</dt>
                      <dd className="mt-0.5 text-slate-800 dark:text-slate-200">{entry.gratefulFor}</dd>
                    </div>
                  )}
                  {entry.improvementAction && (
                    <div>
                      <dt className="text-xs font-medium text-accent">{t.reflection.improvementAction}</dt>
                      <dd className="mt-0.5 text-slate-800 dark:text-slate-200">{entry.improvementAction}</dd>
                    </div>
                  )}
                </dl>
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteReflection(deleteTarget.id);
            setDeleteTarget(null);
            showToast(t.app.saved);
          }
        }}
      />
    </div>
  );
};
