import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import type { ParsedVoiceTask, TaskCategory, TaskPriority } from '../../types/lifeos';

interface VoiceAssistantModalProps {
  open: boolean;
  onClose: () => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<{ isFinal?: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface EditableParsedTask extends ParsedVoiceTask {
  selected: boolean;
}

const TAMIL_SAMPLE_TRANSCRIPT =
  'நாளைக்கு காலை ஆறு மணிக்கு நடைப்பயிற்சி போகணும். ஏழு முப்பதுக்கு காலை உணவு சாப்பிடணும். மதியம் இரண்டு மணிக்கு மின்சார கட்டணம் கட்டணும்.';

const CATEGORIES: TaskCategory[] = [
  'personal',
  'work',
  'family',
  'health',
  'fitness',
  'learning',
  'finance',
  'household',
  'other',
];

const PRIORITIES: TaskPriority[] = ['low', 'medium', 'high'];

export const VoiceAssistantModal: React.FC<VoiceAssistantModalProps> = ({ open, onClose }) => {
  const { language, t } = useLanguage();
  const { todayStr, profile, saveTask, showToast } = useLifeOS();

  const [speechLang, setSpeechLang] = useState<'ta-IN' | 'en-IN'>(language === 'ta' ? 'ta-IN' : 'en-IN');
  const [listening, setListening] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewTasks, setPreviewTasks] = useState<EditableParsedTask[] | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const speechSupported = Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    setSpeechLang(language === 'ta' ? 'ta-IN' : 'en-IN');
  }, [language]);

  useEffect(() => {
    if (!open && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      setListening(false);
    }
  }, [open]);

  if (!open) return null;

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListening(false);
  };

  const startListening = () => {
    setErrorMsg(null);
    setPermissionDenied(false);
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    try {
      const rec = new Ctor();
      rec.lang = speechLang;
      rec.interimResults = true;
      rec.continuous = true;

      const baseText = transcript.trim();
      rec.onresult = (ev) => {
        let combined = '';
        for (let i = 0; i < ev.results.length; i += 1) {
          combined += ev.results[i][0]?.transcript || '';
        }
        const cleaned = combined.trim();
        setTranscript(baseText ? `${baseText} ${cleaned}` : cleaned);
      };

      rec.onerror = (ev) => {
        if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
          setPermissionDenied(true);
        } else if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setErrorMsg(ev.error);
        }
        setListening(false);
        recognitionRef.current = null;
      };

      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setPermissionDenied(true);
      setListening(false);
    }
  };

  const handleExtractTasks = async () => {
    stopListening();
    const cleaned = transcript.trim();
    if (!cleaned) {
      setErrorMsg(t.voice.noTasksFound);
      return;
    }

    setExtracting(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/ai/parse-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: cleaned,
          language: speechLang === 'ta-IN' ? 'ta' : 'en',
          referenceDate: todayStr,
          timezone: profile.timezone || 'Asia/Kolkata',
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Unable to parse voice input right now.');
      }

      const items: ParsedVoiceTask[] = Array.isArray(data.tasks) ? data.tasks : [];
      if (items.length === 0) {
        setPreviewTasks([]);
        setErrorMsg(t.voice.noTasksFound);
      } else {
        setPreviewTasks(items.map((item) => ({ ...item, selected: true })));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to parse voice input right now.');
    } finally {
      setExtracting(false);
    }
  };

  const updatePreviewRow = (index: number, patch: Partial<EditableParsedTask>) => {
    setPreviewTasks((prev) =>
      prev ? prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)) : prev,
    );
  };

  const removePreviewRow = (index: number) => {
    setPreviewTasks((prev) => (prev ? prev.filter((_, idx) => idx !== index) : prev));
  };

  const handleConfirmSave = async () => {
    if (!previewTasks) return;
    const chosen = previewTasks.filter((item) => item.selected && item.title.trim().length > 0);
    if (chosen.length === 0) return;

    setSaving(true);
    setErrorMsg(null);
    try {
      for (const item of chosen) {
        await saveTask({
          title: item.title.trim(),
          category: item.category,
          priority: item.priority,
          plannedDate: item.plannedDate || todayStr,
          startTime: item.startTime || undefined,
          status: 'pending',
          isExtra: false,
          recurrence: 'none',
        });
      }
      showToast(t.voice.savedSuccess);
      setTranscript('');
      setPreviewTasks(null);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save tasks.');
    } finally {
      setSaving(false);
    }
  };

  const selectedCount = previewTasks ? previewTasks.filter((row) => row.selected && row.title.trim()).length : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="voice-modal-title" className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              {t.voice.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t.voice.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopListening();
              onClose();
            }}
            aria-label={t.app.close}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Speech Language Selector + Speak Trigger */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {t.voice.listenLang}:
              </span>
              <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setSpeechLang('ta-IN')}
                  className={`min-h-[38px] px-3 rounded-lg text-sm font-semibold transition-colors ${
                    speechLang === 'ta-IN'
                      ? 'btn-accent'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.voice.tamilOption}
                </button>
                <button
                  type="button"
                  onClick={() => setSpeechLang('en-IN')}
                  className={`min-h-[38px] px-3 rounded-lg text-sm font-semibold transition-colors ${
                    speechLang === 'en-IN'
                      ? 'btn-accent'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.voice.englishOption}
                </button>
              </div>
            </div>

            {speechSupported && (
              <button
                type="button"
                onClick={listening ? stopListening : startListening}
                className={`min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                  listening
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'btn-accent'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{listening ? t.voice.stopListening : t.voice.startListening}</span>
              </button>
            )}
          </div>

          {listening && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-4 py-3 text-sm font-medium text-rose-800 dark:text-rose-200 flex items-center gap-2.5">
              <Mic className="w-4 h-4 shrink-0" />
              <span>{t.voice.listeningNow}</span>
            </div>
          )}

          {!speechSupported && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
              {t.voice.unsupportedNotice}
            </div>
          )}

          {permissionDenied && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
              {t.voice.permissionDenied}
            </div>
          )}

          {/* Transcript Input */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="voice-transcript-input" className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {t.voice.transcriptLabel}
              </label>
              <button
                type="button"
                onClick={() => {
                  setSpeechLang('ta-IN');
                  setTranscript(TAMIL_SAMPLE_TRANSCRIPT);
                  setErrorMsg(null);
                }}
                className="text-xs font-semibold text-accent hover:underline min-h-[32px] px-1"
              >
                {t.voice.tryExampleTamil}
              </button>
            </div>
            <textarea
              id="voice-transcript-input"
              rows={4}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={t.voice.transcriptPlaceholder}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.voice.privacyNote}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleExtractTasks}
              disabled={extracting || transcript.trim().length === 0}
              className="min-h-[48px] px-5 py-2.5 rounded-xl btn-accent font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-50"
            >
              {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{extracting ? t.voice.extracting : t.voice.extractTasks}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Editable Preview Table / Cards before confirmation */}
          {previewTasks && previewTasks.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {t.voice.previewTitle}
              </h3>

              <div className="space-y-3">
                {previewTasks.map((task, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={task.selected}
                        onChange={(e) => updatePreviewRow(idx, { selected: e.target.checked })}
                        aria-label={task.title}
                        className="mt-2 w-5 h-5 rounded accent-teal-600 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-2.5">
                        <input
                          type="text"
                          value={task.title}
                          onChange={(e) => updatePreviewRow(idx, { title: e.target.value })}
                          className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-medium"
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <input
                            type="date"
                            value={task.plannedDate}
                            onChange={(e) => updatePreviewRow(idx, { plannedDate: e.target.value })}
                            aria-label={t.tasks.plannedDate}
                            className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono-num"
                          />
                          <input
                            type="time"
                            value={task.startTime}
                            onChange={(e) => updatePreviewRow(idx, { startTime: e.target.value })}
                            aria-label={t.tasks.startTime}
                            className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono-num"
                          />
                          <select
                            value={task.category}
                            onChange={(e) => updatePreviewRow(idx, { category: e.target.value as TaskCategory })}
                            aria-label={t.tasks.category}
                            className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {t.tasks.categories[c]}
                              </option>
                            ))}
                          </select>
                          <select
                            value={task.priority}
                            onChange={(e) => updatePreviewRow(idx, { priority: e.target.value as TaskPriority })}
                            aria-label={t.tasks.priority}
                            className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                          >
                            {PRIORITIES.map((p) => (
                              <option key={p} value={p}>
                                {t.tasks.priorities[p]}
                              </option>
                            ))}
                          </select>
                        </div>

                        {(task.needsConfirmation || task.ambiguityNote) && (
                          <p className="text-xs text-amber-700 dark:text-amber-300">
                            {t.voice.needsConfirmTag}
                            {task.ambiguityNote ? ` · ${task.ambiguityNote}` : ''}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removePreviewRow(idx)}
                        aria-label={t.app.delete}
                        className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPreviewTasks(null)}
                  className="min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium"
                >
                  {t.app.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSave}
                  disabled={saving || selectedCount === 0}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl btn-accent font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>
                    {t.voice.confirmAndSave} ({selectedCount})
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
