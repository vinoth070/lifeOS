import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudOff,
  Download,
  Globe,
  Info,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallButton } from '../common/PWAInstallButton';
import type {
  AccentColor,
  DensityMode,
  FontSizeScale,
  Language,
  NavSection,
  ThemeMode,
} from '../../types/lifeos';

const LANDING_OPTIONS: NavSection[] = [
  'dashboard',
  'today',
  'planner',
  'habits',
  'fitness',
  'nutrition',
  'expenses',
];

const TIMEZONE_OPTIONS = [
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Dubai',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
];

export const SettingsView: React.FC = () => {
  const { language, setLanguage, t } = useLanguage();
  const isOnline = useOnlineStatus();
  const {
    user,
    demoMode,
    profile,
    syncState,
    lastSyncedAt,
    updateProfile,
    exportAllJson,
    deleteAllUserData,
    loginWithGoogle,
    logout,
    showToast,
  } = useLifeOS();
  const { isInstalled } = usePWAInstall();

  const [stepGoal, setStepGoal] = useState(String(profile.dailyStepGoal || 6000));
  const [waterGoal, setWaterGoal] = useState(String(profile.dailyWaterGoalMl || 2000));
  const [sleepGoal, setSleepGoal] = useState(String(profile.dailySleepGoalHours || 7.5));
  const [timezone, setTimezone] = useState(profile.timezone || 'Asia/Kolkata');
  const [displayName, setDisplayName] = useState(profile.displayName || user?.displayName || '');

  const [showDeletePanel, setShowDeletePanel] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleLanguageChange = (next: Language) => {
    setLanguage(next);
    updateProfile({ language: next })
      .then(() => showToast(t.app.saved))
      .catch(() => {});
  };

  const handlePrefChange = (patch: Parameters<typeof updateProfile>[0]) => {
    updateProfile(patch)
      .then(() => showToast(t.app.saved))
      .catch(() => {});
  };

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    const steps = Math.max(500, Math.min(50000, Number(stepGoal) || 6000));
    const water = Math.max(500, Math.min(8000, Number(waterGoal) || 2000));
    const sleep = Math.max(3, Math.min(14, Number(sleepGoal) || 7.5));
    await updateProfile({
      displayName: displayName.trim().slice(0, 120),
      dailyStepGoal: steps,
      dailyWaterGoalMl: water,
      dailySleepGoalHours: sleep,
      timezone,
    });
    showToast(t.app.saved);
  };

  const handleDownloadJson = () => {
    const content = exportAllJson();
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifeos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t.app.saved);
  };

  const handleDeleteAll = async () => {
    if (deleteConfirmText.trim() !== 'DELETE') return;
    setDeleting(true);
    try {
      await deleteAllUserData();
      setDeleteConfirmText('');
      setShowDeletePanel(false);
      showToast(t.app.saved);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <header>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-primary-natural">
          {t.settings.title}
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-secondary-natural">
          {t.settings.subtitle}
        </p>
      </header>

      {/* 1. Language */}
      <section className="rounded-2xl border border-natural bg-surface p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Globe className="w-5 h-5 text-accent" />
          <h2 className="font-display text-lg font-bold">{t.settings.languageSection}</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              { code: 'en' as Language, label: 'English' },
              { code: 'ta' as Language, label: 'தமிழ் (Tamil)' },
            ]
          ).map((item) => {
            const active = language === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => handleLanguageChange(item.code)}
                className={`min-h-[52px] px-4 py-3 rounded-xl border text-left font-semibold text-base flex items-center justify-between transition-colors ${
                  active
                    ? 'bg-accent-soft border-transparent text-accent'
                    : 'border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span>{item.label}</span>
                {active && <Check className="w-5 h-5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Appearance & Readability */}
      <section className="rounded-2xl border border-natural bg-surface p-5 sm:p-6 space-y-5">
        <h2 className="font-display text-lg font-bold">{t.settings.appearanceSection}</h2>

        {/* Theme */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
            {t.settings.themeLabel}
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { id: 'light' as ThemeMode, label: t.settings.themeLight },
                { id: 'dark' as ThemeMode, label: t.settings.themeDark },
                { id: 'system' as ThemeMode, label: t.settings.themeSystem },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handlePrefChange({ theme: opt.id })}
                className={`min-h-[46px] px-3 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                  profile.theme === opt.id
                    ? 'bg-accent-soft border-transparent text-accent'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Accent Color */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
            {t.settings.accentLabel}
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { id: 'teal' as AccentColor, label: t.settings.accentTeal, swatch: 'bg-[#1f4e3d]' },
                { id: 'blue' as AccentColor, label: t.settings.accentBlue, swatch: 'bg-[#28506e]' },
                { id: 'violet' as AccentColor, label: t.settings.accentViolet, swatch: 'bg-[#5c4b73]' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handlePrefChange({ accentColor: opt.id })}
                className={`min-h-[46px] px-3 py-2 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                  profile.accentColor === opt.id
                    ? 'bg-accent-soft border-transparent text-accent'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className={`w-3.5 h-3.5 rounded-full ${opt.swatch} shrink-0`} />
                <span className="truncate">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Font Size (Accessibility) */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
            {t.settings.fontSizeLabel}
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { id: 'normal' as FontSizeScale, label: t.settings.fontNormal },
                { id: 'large' as FontSizeScale, label: t.settings.fontLarge },
                { id: 'xlarge' as FontSizeScale, label: t.settings.fontXLarge },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handlePrefChange({ fontSize: opt.id })}
                className={`min-h-[46px] px-3 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                  profile.fontSize === opt.id
                    ? 'bg-accent-soft border-transparent text-accent'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Layout Density + Default Landing + Reduced Motion */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
              {t.settings.densityLabel}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'comfortable' as DensityMode, label: t.settings.densityComfortable },
                  { id: 'compact' as DensityMode, label: t.settings.densityCompact },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePrefChange({ density: opt.id })}
                  className={`min-h-[46px] px-3 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                    profile.density === opt.id
                      ? 'bg-accent-soft border-transparent text-accent'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="default-landing-select" className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
              {t.settings.defaultLandingLabel}
            </label>
            <select
              id="default-landing-select"
              value={profile.defaultLandingPage}
              onChange={(e) => handlePrefChange({ defaultLandingPage: e.target.value as NavSection })}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm font-medium"
            >
              {LANDING_OPTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  {t.nav[sec]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(profile.reducedMotion)}
            onChange={(e) => handlePrefChange({ reducedMotion: e.target.checked })}
            className="w-5 h-5 rounded accent-teal-600"
          />
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {t.settings.reducedMotionLabel}
          </span>
        </label>
      </section>

      {/* 3. Daily Wellness Goals & Timezone */}
      <section className="rounded-2xl border border-natural bg-surface p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold mb-4">{t.settings.goalsSection}</h2>
        <form onSubmit={handleSaveGoals} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="settings-step-goal" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                {t.settings.stepGoalLabel}
              </label>
              <input
                id="settings-step-goal"
                type="number"
                min={500}
                max={50000}
                step={500}
                value={stepGoal}
                onChange={(e) => setStepGoal(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base font-mono-num"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="settings-water-goal" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                {t.settings.waterGoalLabel}
              </label>
              <input
                id="settings-water-goal"
                type="number"
                min={500}
                max={8000}
                step={250}
                value={waterGoal}
                onChange={(e) => setWaterGoal(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base font-mono-num"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="settings-sleep-goal" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                {t.settings.sleepGoalLabel}
              </label>
              <input
                id="settings-sleep-goal"
                type="number"
                min={3}
                max={14}
                step={0.5}
                value={sleepGoal}
                onChange={(e) => setSleepGoal(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base font-mono-num"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="settings-timezone" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                {t.settings.timezoneLabel}
              </label>
              <select
                id="settings-timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm font-medium"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[48px] px-5 py-2.5 rounded-xl btn-accent font-semibold text-sm inline-flex items-center gap-2"
          >
            <Check className="w-4 h-4" />
            <span>{t.settings.savePreferences}</span>
          </button>
        </form>
      </section>

      {/* 4. Install as App (PWA) */}
      <section className="rounded-2xl border border-natural bg-surface p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <Smartphone className="w-5 h-5 text-accent" />
          <h2 className="font-display text-lg font-bold text-primary-natural">{t.settings.pwaSection}</h2>
        </div>
        {isInstalled ? (
          <p className="text-sm text-accent font-medium">
            {t.settings.pwaInstalled}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton alwaysShowGuide />
          </div>
        )}
      </section>

      {/* 5. Data & Sync Status (moved cleanly out of top header) */}
      <section
        data-testid="settings-data-sync"
        className="rounded-2xl border border-natural bg-surface p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          {!isOnline || syncState === 'offline' ? (
            <CloudOff className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          ) : (
            <Cloud className="w-5 h-5 text-accent" />
          )}
          <h2 className="font-display text-lg font-bold text-primary-natural">
            {t.settings.dataSyncSection}
          </h2>
        </div>

        <p className="text-sm text-secondary-natural">{t.settings.dataSyncDesc}</p>

        <div className="rounded-xl border border-natural bg-subtle/60 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {!isOnline || syncState === 'offline' ? (
              <WifiOff className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
            ) : syncState === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            ) : syncState === 'syncing' ? (
              <RefreshCw className="w-4 h-4 text-accent animate-spin shrink-0" />
            ) : (
              <Wifi className="w-4 h-4 text-accent shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-primary-natural">
                {!isOnline || syncState === 'offline'
                  ? t.app.offlineLabel
                  : t.app.onlineLabel}{' '}
                ·{' '}
                {!isOnline || syncState === 'offline'
                  ? t.app.syncBannerOffline
                  : syncState === 'error'
                    ? t.app.syncBannerError
                    : syncState === 'syncing'
                      ? t.app.syncBannerSyncing
                      : demoMode && !user
                        ? t.app.syncBannerLocal
                        : t.app.syncBannerOnline}
              </p>
              {lastSyncedAt && (
                <p className="text-xs text-secondary-natural font-mono-num mt-0.5">
                  {t.app.lastSynced}: {lastSyncedAt}
                </p>
              )}
            </div>
          </div>

          {demoMode && !user && (
            <button
              type="button"
              onClick={() => loginWithGoogle().catch(() => {})}
              className="min-h-[42px] px-4 py-2 rounded-xl btn-accent text-xs sm:text-sm font-semibold shrink-0"
            >
              {t.app.signInWithGoogle}
            </button>
          )}
        </div>
      </section>

      {/* 6. Account, Sync & Data Export / Delete */}
      <section className="rounded-2xl border border-natural bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-lg font-bold">{t.settings.accountSection}</h2>

        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-0.5">
            <p className="text-base font-semibold text-slate-900 dark:text-white">
              {user?.displayName || displayName || t.app.name}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {user?.email || (demoMode ? t.app.demoBanner : '')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!user && (
              <button
                type="button"
                onClick={() => loginWithGoogle().catch(() => {})}
                className="min-h-[46px] px-4 py-2 rounded-xl btn-accent text-sm font-semibold"
              >
                {t.app.signInWithGoogle}
              </button>
            )}
            <button
              type="button"
              onClick={() => logout()}
              className="min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold inline-flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>{t.app.signOut}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-4 h-4 text-accent" />
            <span>{t.settings.exportAllData}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDeletePanel((v) => !v)}
            className="min-h-[46px] px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-sm font-semibold inline-flex items-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/30"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t.settings.deleteAllData}</span>
          </button>
        </div>

        {showDeletePanel && (
          <div className="rounded-xl border border-rose-300 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 p-4 space-y-3">
            <div className="flex items-start gap-2.5 text-sm text-rose-900 dark:text-rose-200">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{t.settings.deleteAllWarning}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="min-h-[44px] w-44 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-950 px-3 text-sm font-mono-num"
              />
              <button
                type="button"
                disabled={deleting || deleteConfirmText.trim() !== 'DELETE'}
                onClick={handleDeleteAll}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                {t.app.confirm}
              </button>
            </div>
          </div>
        )}

        {/* Transparent Runtime Architecture Note */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t.settings.architectureNote}</span>
        </div>
      </section>
    </div>
  );
};
