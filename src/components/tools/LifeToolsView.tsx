import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Pause,
  Phone,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import type { GoalCategory, NoteKind } from '../../types/lifeos';
import { ConfirmDialog } from '../common/ConfirmDialog';

type ToolTab =
  | 'goals'
  | 'focus'
  | 'shopping'
  | 'vault'
  | 'documents'
  | 'emergency'
  | 'decisions'
  | 'milestones';

const VALID_TOOL_TABS: ToolTab[] = [
  'goals',
  'focus',
  'shopping',
  'vault',
  'documents',
  'emergency',
  'decisions',
  'milestones',
];

interface LifeToolsViewProps {
  initialTab?: string;
}

export const LifeToolsView: React.FC<LifeToolsViewProps> = ({ initialTab }) => {
  const { t } = useLanguage();
  const {
    todayStr,
    goals,
    notes,
    saveGoal,
    updateGoal,
    deleteGoal,
    saveNote,
    updateNote,
    deleteNote,
    exportAllJson,
    restoreFromJson,
    showToast,
  } = useLifeOS();

  const resolvedInitial: ToolTab =
    initialTab && VALID_TOOL_TABS.includes(initialTab as ToolTab)
      ? (initialTab as ToolTab)
      : 'goals';

  const [activeTab, setActiveTab] = useState<ToolTab>(resolvedInitial);

  useEffect(() => {
    if (initialTab && VALID_TOOL_TABS.includes(initialTab as ToolTab)) {
      setActiveTab(initialTab as ToolTab);
    }
  }, [initialTab]);

  // Goal Form
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCat, setGoalCat] = useState<GoalCategory>('health');
  const [goalDate, setGoalDate] = useState('');
  const [goalVision, setGoalVision] = useState('');

  // Focus Timer
  const [focusDurationSec, setFocusDurationSec] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Generic Note Form (shopping / vault / documents / emergency / decisions / milestones)
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [notePhone, setNotePhone] = useState('');
  const [noteRelation, setNoteRelation] = useState('');
  const [noteOutcome, setNoteOutcome] = useState('');
  const [noteCategory, setNoteCategory] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<{ type: 'goal' | 'note'; id: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const tabKindMap: Partial<Record<ToolTab, NoteKind>> = {
    shopping: 'shopping',
    vault: 'vault',
    documents: 'document',
    emergency: 'emergency',
    decisions: 'decision',
    milestones: 'milestone',
  };

  const currentKind = tabKindMap[activeTab];
  const filteredNotes = useMemo(
    () => (currentKind ? notes.filter((n) => n.kind === currentKind) : []),
    [notes, currentKind],
  );

  const handleDownloadBackup = () => {
    const json = exportAllJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LIFEOS_Backup_${todayStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t.app.saved);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = await restoreFromJson(text);
      showToast(`${t.app.saved} (${count})`);
    } catch {
      showToast(t.app.syncError);
    } finally {
      e.target.value = '';
    }
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    await saveGoal({
      title: goalTitle.trim().slice(0, 160),
      category: goalCat,
      targetDate: goalDate || undefined,
      progress: 0,
      status: 'active',
      visionNote: goalVision.trim().slice(0, 500) || undefined,
    });
    setGoalTitle('');
    setGoalDate('');
    setGoalVision('');
    showToast(t.app.saved);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentKind || !noteTitle.trim()) return;
    await saveNote({
      kind: currentKind,
      title: noteTitle.trim().slice(0, 200),
      content: noteContent.trim().slice(0, 3000) || undefined,
      category: noteCategory.trim().slice(0, 60) || undefined,
      checked: currentKind === 'shopping' ? false : undefined,
      phone: notePhone.trim().slice(0, 40) || undefined,
      relation: noteRelation.trim().slice(0, 80) || undefined,
      date: todayStr,
      outcome: noteOutcome.trim().slice(0, 1000) || undefined,
    });
    setNoteTitle('');
    setNoteContent('');
    setNotePhone('');
    setNoteRelation('');
    setNoteOutcome('');
    setNoteCategory('');
    showToast(t.app.saved);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.tools.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.tools.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs sm:text-sm font-medium inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>{t.tools.exportBackup}</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs sm:text-sm font-medium inline-flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            <span>{t.tools.restoreBackup}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleRestoreFile}
            className="hidden"
          />
        </div>
      </div>

      {/* Horizontal Tool Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(Object.keys(t.tools.tabs) as ToolTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`min-h-[42px] px-3.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeTab === tab
                ? 'btn-accent'
                : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t.tools.tabs[tab]}
          </button>
        ))}
      </div>

      {/* GOALS & VISION BOARD */}
      {activeTab === 'goals' && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddGoal}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="font-display text-base font-bold">{t.tools.addGoal}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder={t.tasks.taskTitle}
                className="sm:col-span-6 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
              <select
                value={goalCat}
                onChange={(e) => setGoalCat(e.target.value as GoalCategory)}
                className="sm:col-span-3 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                {(['health', 'finance', 'family', 'learning', 'career', 'personal', 'spiritual'] as GoalCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={goalDate}
                onChange={(e) => setGoalDate(e.target.value)}
                className="sm:col-span-3 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </div>
            <input
              type="text"
              value={goalVision}
              onChange={(e) => setGoalVision(e.target.value)}
              placeholder={t.tools.visionNote}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <button type="submit" className="min-h-[44px] px-5 rounded-xl btn-accent text-sm font-semibold inline-flex items-center gap-2">
              <Plus className="w-4 h-4" />
              <span>{t.tools.addGoal}</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {goals.map((g) => (
              <article key={g.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold">{g.title}</h3>
                    {g.visionNote && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{g.visionNote}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ type: 'goal', id: g.id })}
                    aria-label={`${t.app.delete}: ${g.title}`}
                    className="p-2 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-500 font-mono-num">
                    <span>{t.tools.progressPct}</span>
                    <span>{g.progress}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={g.progress}
                    aria-label={`${t.tools.progressPct}: ${g.title}`}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateGoal(g.id, { progress: val, status: val >= 100 ? 'achieved' : 'active' });
                    }}
                    className="w-full accent-teal-600"
                  />
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* FOCUS TIMER */}
      {activeTab === 'focus' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center max-w-md mx-auto space-y-6">
          <div className="flex justify-center gap-2">
            {[
              { label: t.tools.focusPreset15, sec: 15 * 60 },
              { label: t.tools.focusPreset25, sec: 25 * 60 },
              { label: t.tools.focusPreset45, sec: 45 * 60 },
            ].map((p) => (
              <button
                key={p.sec}
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setFocusDurationSec(p.sec);
                  setSecondsLeft(p.sec);
                }}
                className={`min-h-[40px] px-3.5 rounded-xl text-sm font-medium ${
                  focusDurationSec === p.sec
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'border border-slate-200 dark:border-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <p className="font-mono-num text-6xl font-bold tracking-tight text-slate-900 dark:text-white">
            {mins}:{secs}
          </p>

          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="min-h-[48px] px-6 rounded-xl btn-accent text-base font-semibold inline-flex items-center gap-2"
            >
              {timerRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              <span>{timerRunning ? t.tools.focusPause : t.tools.focusStart}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setSecondsLeft(focusDurationSec);
              }}
              className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t.tools.focusReset}</span>
            </button>
          </div>
        </section>
      )}

      {/* NOTE-BASED TOOLS (Shopping, Vault, Documents, Emergency, Decisions, Milestones) */}
      {currentKind && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddNote}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="font-display text-base font-bold">{t.tools.tabs[activeTab]}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder={t.tasks.taskTitle}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
              {activeTab === 'emergency' ? (
                <input
                  type="tel"
                  value={notePhone}
                  onChange={(e) => setNotePhone(e.target.value)}
                  placeholder={t.tools.phone}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
                />
              ) : (
                <input
                  type="text"
                  value={noteCategory}
                  onChange={(e) => setNoteCategory(e.target.value)}
                  placeholder={t.tasks.category}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              )}
            </div>

            {activeTab === 'emergency' && (
              <input
                type="text"
                value={noteRelation}
                onChange={(e) => setNoteRelation(e.target.value)}
                placeholder={t.tools.relation}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            )}

            {activeTab !== 'shopping' && (
              <textarea
                rows={2}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder={activeTab === 'documents' ? t.tools.docLocation : t.tasks.notes}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            )}

            {activeTab === 'decisions' && (
              <input
                type="text"
                value={noteOutcome}
                onChange={(e) => setNoteOutcome(e.target.value)}
                placeholder={t.tools.outcome}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            )}

            <button type="submit" className="min-h-[44px] px-5 rounded-xl btn-accent text-sm font-semibold inline-flex items-center gap-2">
              <Plus className="w-4 h-4" />
              <span>{t.tools.addItem}</span>
            </button>
          </form>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {filteredNotes.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">{t.app.noDataYet}</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredNotes.map((item) => (
                  <li key={item.id} className="p-4 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {activeTab === 'shopping' && (
                        <button
                          type="button"
                          onClick={() => updateNote(item.id, { checked: !item.checked })}
                          aria-label={item.title}
                          className={`mt-0.5 min-h-[34px] min-w-[34px] rounded-xl border flex items-center justify-center shrink-0 ${
                            item.checked
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 text-transparent'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      <div className="min-w-0">
                        <p className={`text-sm sm:text-base font-semibold ${item.checked ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                          {item.title}
                        </p>
                        {item.relation && <p className="text-xs text-accent mt-0.5">{item.relation}</p>}
                        {item.phone && (
                          <a
                            href={`tel:${item.phone}`}
                            className="mt-1 inline-flex items-center gap-1.5 text-sm font-mono-num text-accent hover:underline"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{item.phone}</span>
                          </a>
                        )}
                        {item.content && <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{item.content}</p>}
                        {item.outcome && <p className="text-xs text-slate-500 mt-1">{item.outcome}</p>}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: 'note', id: item.id })}
                      aria-label={`${t.app.delete}: ${item.title}`}
                      className="min-h-[38px] min-w-[38px] rounded-xl text-slate-400 hover:text-red-600 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.type === 'goal') await deleteGoal(deleteTarget.id);
          else await deleteNote(deleteTarget.id);
          setDeleteTarget(null);
          showToast(t.app.saved);
        }}
      />
    </div>
  );
};
