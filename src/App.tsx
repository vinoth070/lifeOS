import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { LifeOSProvider, useLifeOS } from './contexts/LifeOSContext';
import { LanguageProvider, useLanguage } from './i18n/language-context';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { WelcomeScreen } from './components/auth/WelcomeScreen';
import { AppShell } from './components/layout/AppShell';
import { DashboardView } from './components/dashboard/DashboardView';
import { TodayView } from './components/tasks/TodayView';
import { PlannerView } from './components/planner/PlannerView';
import { DiaryView } from './components/diary/DiaryView';
import { HabitsView } from './components/habits/HabitsView';
import { FitnessView } from './components/fitness/FitnessView';
import { NutritionView } from './components/nutrition/NutritionView';
import { ExpensesView } from './components/expenses/ExpensesView';
import { ReflectionView } from './components/reflection/ReflectionView';
import { CalendarView } from './components/calendar/CalendarView';
import { AICoachView } from './components/coach/AICoachView';
import { ReportsView } from './components/reports/ReportsView';
import { LifeToolsView } from './components/tools/LifeToolsView';
import { RemindersView } from './components/reminders/RemindersView';
import { SettingsView } from './components/settings/SettingsView';
import { MoreHubView, type MoreNavigationIntent } from './components/more/MoreHubView';
import { VoiceAssistantModal } from './components/voice/VoiceAssistantModal';
import { useReminderNotifications } from './hooks/useReminderNotifications';
import { useNavigationHistory } from './hooks/useNavigationHistory';
import type { NavSection } from './types/lifeos';

const LIFEOSRouter: React.FC = () => {
  const { authReady, isAuthenticated, profile, reminders, tasks, todayStr, showToast } = useLifeOS();
  const { language, t } = useLanguage();

  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [coachInitialMode, setCoachInitialMode] = useState<'mistakePatterns' | null>(null);
  const appliedLandingRef = useRef(false);

  const closeTopOverlay = useCallback(() => {
    if (voiceModalOpen) {
      setVoiceModalOpen(false);
      return true;
    }
    return false;
  }, [voiceModalOpen]);

  const { current, canGoBack, navigate, goBack, replaceRoot } = useNavigationHistory({
    initialSection: 'dashboard',
    onPressBackAgainToExit: () => showToast(t.app.pressBackAgainToExit),
    closeTopOverlay,
  });

  const activeSection = current.section;
  const sectionSubTab = current.subTab;

  const { dueAlert, dismissDueAlert } = useReminderNotifications(
    reminders,
    tasks,
    profile.timezone,
    isAuthenticated,
    true,
    language,
  );

  useEffect(() => {
    if (isAuthenticated && profile.defaultLandingPage && !appliedLandingRef.current) {
      appliedLandingRef.current = true;
      replaceRoot(profile.defaultLandingPage);
    }
    if (!isAuthenticated) {
      appliedLandingRef.current = false;
    }
  }, [isAuthenticated, profile.defaultLandingPage, replaceRoot]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center gap-3 p-6 text-secondary-natural">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
        <p className="text-base font-medium">{t.app.loading}</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <WelcomeScreen />;
  }

  const handleSelectSection = (section: NavSection) => {
    if (section === 'diary') {
      navigate({ section: 'diary', diaryDate: todayStr, diaryView: 'notebook' });
      return;
    }
    navigate({ section });
  };

  const handleMoreIntent = (intent: MoreNavigationIntent) => {
    if (intent.openVoice) {
      setVoiceModalOpen(true);
      return;
    }
    if (intent.section === 'diary') {
      navigate({ section: 'diary', diaryDate: todayStr, diaryView: 'notebook' });
      return;
    }
    navigate({ section: intent.section, subTab: intent.subTab });
  };

  const handleAnalyzePatterns = () => {
    setCoachInitialMode('mistakePatterns');
    navigate({ section: 'coach' });
  };

  const handleOpenDiaryCalendar = (currentDate: string) => {
    navigate({ section: 'diary', diaryDate: currentDate, diaryView: 'calendar' });
  };

  const handleSelectDiaryDate = (chosenDate: string) => {
    navigate({ section: 'diary', diaryDate: chosenDate, diaryView: 'notebook' });
  };

  const handleCloseDiaryCalendar = () => {
    if (!goBack()) {
      navigate({ section: 'diary', diaryDate: current.diaryDate || todayStr, diaryView: 'notebook' });
    }
  };

  return (
    <>
      <AppShell
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        canGoBack={canGoBack}
        onGoBack={goBack}
        onOpenVoiceModal={() => setVoiceModalOpen(true)}
        dueReminder={dueAlert}
        onDismissDueReminder={dismissDueAlert}
      >
        {activeSection === 'dashboard' && (
          <DashboardView
            onNavigate={handleSelectSection}
            onOpenVoiceModal={() => setVoiceModalOpen(true)}
          />
        )}
        {activeSection === 'today' && (
          <TodayView onOpenVoiceModal={() => setVoiceModalOpen(true)} />
        )}
        {activeSection === 'more' && (
          <MoreHubView onNavigateIntent={handleMoreIntent} />
        )}
        {activeSection === 'planner' && (
          <PlannerView onOpenVoiceModal={() => setVoiceModalOpen(true)} />
        )}
        {activeSection === 'diary' && (
          <DiaryView
            activeDate={current.diaryDate || todayStr}
            activeView={current.diaryView || 'notebook'}
            onOpenCalendar={handleOpenDiaryCalendar}
            onSelectDiaryDate={handleSelectDiaryDate}
            onCloseCalendar={handleCloseDiaryCalendar}
          />
        )}
        {activeSection === 'habits' && <HabitsView />}
        {activeSection === 'fitness' && <FitnessView initialSubTab={sectionSubTab} />}
        {activeSection === 'nutrition' && <NutritionView />}
        {activeSection === 'expenses' && <ExpensesView initialSubTab={sectionSubTab} />}
        {activeSection === 'reflection' && (
          <ReflectionView
            onAnalyzePatterns={handleAnalyzePatterns}
            onNavigate={handleSelectSection}
          />
        )}
        {activeSection === 'calendar' && <CalendarView />}
        {activeSection === 'coach' && (
          <AICoachView
            initialPromptMode={coachInitialMode}
            onConsumeInitialPrompt={() => setCoachInitialMode(null)}
          />
        )}
        {activeSection === 'reports' && <ReportsView />}
        {activeSection === 'tools' && <LifeToolsView initialTab={sectionSubTab} />}
        {activeSection === 'reminders' && <RemindersView />}
        {activeSection === 'settings' && <SettingsView />}
      </AppShell>

      <VoiceAssistantModal
        open={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
      />
    </>
  );
};

const LanguageSyncedBridge: React.FC = () => {
  const { profile, isAuthenticated } = useLifeOS();
  return (
    <LanguageProvider externalLanguage={isAuthenticated ? profile.language : undefined}>
      <LIFEOSRouter />
    </LanguageProvider>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <LifeOSProvider>
        <LanguageSyncedBridge />
      </LifeOSProvider>
    </ErrorBoundary>
  );
}
