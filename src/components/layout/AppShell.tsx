import React, { useEffect, useRef } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Flame,
  Globe,
  Home,
  LayoutGrid,
  LogOut,
  Mic,
  Moon,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import type { NavSection } from '../../types/lifeos';

interface AppShellProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  canGoBack?: boolean;
  onGoBack?: () => void;
  onOpenVoiceModal: () => void;
  dueReminder?: { title: string; time: string } | null;
  onDismissDueReminder?: () => void;
  children: React.ReactNode;
}

const PRIMARY_TABS: { id: NavSection; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', icon: Home },
  { id: 'today', icon: CheckCircle2 },
  { id: 'reminders', icon: Bell },
  { id: 'more', icon: LayoutGrid },
];

const DESKTOP_QUICK_LINKS: { id: NavSection; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'habits', icon: Flame },
  { id: 'expenses', icon: Wallet },
  { id: 'fitness', icon: Activity },
  { id: 'settings', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onSelectSection,
  canGoBack = false,
  onGoBack,
  onOpenVoiceModal,
  dueReminder,
  onDismissDueReminder,
  children,
}) => {
  const { language, setLanguage, t } = useLanguage();
  const {
    user,
    profile,
    updateProfile,
    syncState,
    logout,
    toastMessage,
    showToast,
  } = useLifeOS();

  const prevSyncStateRef = useRef(syncState);

  // Silent background sync: only alert user briefly if a save actually fails
  useEffect(() => {
    if (syncState === 'error' && prevSyncStateRef.current !== 'error') {
      showToast(t.app.saveFailedToast);
    }
    prevSyncStateRef.current = syncState;
  }, [syncState, showToast, t.app.saveFailedToast]);

  const isDark =
    profile.theme === 'dark' ||
    (profile.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const handleLanguageToggle = () => {
    const next = language === 'en' ? 'ta' : 'en';
    setLanguage(next);
    updateProfile({ language: next }).catch(() => {});
  };

  const handleThemeToggle = () => {
    const next = isDark ? 'light' : 'dark';
    updateProfile({ theme: next }).catch(() => {});
  };

  const navigate = (sec: NavSection) => {
    onSelectSection(sec);
    window.scrollTo({ top: 0, behavior: profile.reducedMotion ? 'auto' : 'smooth' });
  };

  const isMoreSubSection =
    activeSection !== 'dashboard' &&
    activeSection !== 'today' &&
    activeSection !== 'reminders';

  return (
    <div className="min-h-screen bg-canvas text-primary-natural flex overflow-x-clip">
      {/* Desktop Left Sidebar — Clean, Simple & Calm */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-natural bg-surface z-30">
        <div className="px-5 py-5 border-b border-natural">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 rounded-lg"
          >
            <div className="font-display text-2xl font-bold tracking-tight text-primary-natural">
              {t.app.name}
            </div>
          </button>
          <p className="mt-1 text-xs text-secondary-natural truncate">
            {user?.displayName || profile.displayName || user?.email || t.app.tagline}
          </p>
        </div>

        {/* Voice Task Shortcut */}
        <div className="p-4 border-b border-natural">
          <button
            type="button"
            onClick={onOpenVoiceModal}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl btn-accent text-sm font-semibold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
          >
            <Mic className="w-4 h-4 shrink-0" />
            <span className="truncate">{t.app.voiceShortcut}</span>
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {/* 4 Main Destinations */}
          <div className="space-y-1">
            {PRIMARY_TABS.map(({ id, icon: Icon }) => {
              const active = id === 'more' ? activeSection === 'more' : activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-base font-medium transition-colors text-left ${
                    active
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-primary-natural hover:bg-subtle'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="truncate">{t.nav[id]}</span>
                </button>
              );
            })}
          </div>

          {/* Direct Everyday Shortcuts */}
          <div className="pt-4 border-t border-natural space-y-1">
            {DESKTOP_QUICK_LINKS.map(({ id, icon: Icon }) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors text-left ${
                    active
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-secondary-natural hover:text-primary-natural hover:bg-subtle'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${id === 'habits' ? 'text-streak' : ''}`} />
                  <span className="truncate">{t.nav[id]}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="p-4 border-t border-natural">
          <button
            type="button"
            onClick={() => logout()}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-natural text-sm font-medium text-primary-natural hover:bg-subtle flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{t.app.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Single-Row Top Header (no distracting online/offline/sync banner) */}
        <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-sm border-b border-natural pt-safe">
          <div className="h-14 px-3.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2 min-w-0">
              {canGoBack && onGoBack && (
                <button
                  type="button"
                  data-testid="header-back-btn"
                  onClick={onGoBack}
                  aria-label={t.app.back}
                  className="min-h-[40px] min-w-[40px] rounded-xl border border-natural bg-subtle flex items-center justify-center text-primary-natural hover:opacity-90 shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              {!canGoBack ? (
                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="lg:hidden font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 text-primary-natural"
                >
                  {t.app.name}
                </button>
              ) : (
                <span className="lg:hidden text-sm sm:text-base font-semibold text-primary-natural truncate">
                  {t.nav[activeSection]}
                </span>
              )}
              <span className="hidden lg:inline text-base font-semibold text-primary-natural truncate">
                {t.nav[activeSection]}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={handleLanguageToggle}
                aria-label={t.app.languageLabel}
                className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-natural bg-subtle text-xs sm:text-sm font-semibold text-primary-natural hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Globe className="w-4 h-4 text-accent shrink-0" />
                <span>{language === 'en' ? t.app.switchToTamil : t.app.switchToEnglish}</span>
              </button>

              <button
                type="button"
                onClick={handleThemeToggle}
                aria-label={t.settings.themeLabel}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-natural bg-subtle flex items-center justify-center text-primary-natural hover:opacity-90 shrink-0"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => navigate('settings')}
                aria-label={t.nav.settings}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-natural bg-subtle flex items-center justify-center text-primary-natural hover:opacity-90 shrink-0"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Active Due Reminder Banner (when a scheduled reminder fires while open) */}
        {dueReminder && (
          <div
            role="alert"
            className="mx-3.5 sm:mx-6 mt-4 rounded-2xl border border-amber-300 dark:border-amber-800 bg-streak-soft px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Bell className="w-5 h-5 text-streak shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-streak">
                  {t.reminders.dueNowLabel} · {dueReminder.time}
                </p>
                <p className="text-sm sm:text-base font-bold text-primary-natural truncate">
                  {dueReminder.title}
                </p>
              </div>
            </div>
            {onDismissDueReminder && (
              <button
                type="button"
                onClick={onDismissDueReminder}
                className="min-h-[40px] px-4 rounded-xl btn-accent text-xs font-semibold shrink-0"
              >
                {t.reminders.dismissBtn}
              </button>
            )}
          </div>
        )}

        {/* Active Page Viewport with Fast, Smooth CSS Transition */}
        <main
          className={`flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 pb-24 lg:pb-10 ${
            profile.density === 'compact' ? 'py-4' : 'py-5 sm:py-6'
          }`}
        >
          <div
            key={activeSection}
            className={profile.reducedMotion ? '' : 'animate-page-enter'}
          >
            {children}
          </div>
        </main>
      </div>

      {/* Simple 4-Option Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/95 backdrop-blur-md border-t border-natural pb-safe"
      >
        <div className="grid grid-cols-4 items-center h-16 px-2">
          {PRIMARY_TABS.map(({ id, icon: Icon }) => {
            const active =
              id === 'more' ? activeSection === 'more' || isMoreSubSection : activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl px-1 transition-colors active:scale-95 ${
                  active
                    ? 'text-accent font-semibold bg-accent-soft'
                    : 'text-secondary-natural'
                }`}
              >
                <Icon className={`w-5 h-5 ${id === 'reminders' && active ? 'text-streak' : ''}`} />
                <span className="text-[11px] leading-tight truncate max-w-full">
                  {t.nav[id]}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 rounded-xl bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 px-4 py-3 text-sm font-medium shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};
