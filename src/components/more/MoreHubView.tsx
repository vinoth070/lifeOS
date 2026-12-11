import React from 'react';
import {
  Activity,
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Droplets,
  FileText,
  Flame,
  FolderKanban,
  Mic,
  Moon,
  PiggyBank,
  Settings,
  ShoppingCart,
  Sparkles,
  StickyNote,
  Target,
  TrendingUp,
  Utensils,
  Wallet,
  Scale,
  AlertCircle,
} from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import type { NavSection } from '../../types/lifeos';

export interface MoreNavigationIntent {
  section: NavSection;
  subTab?: string;
  openVoice?: boolean;
}

interface MoreHubViewProps {
  onNavigateIntent: (intent: MoreNavigationIntent) => void;
}

interface HubItem {
  key: keyof ReturnType<typeof useLanguage>['t']['moreHub']['items'];
  icon: React.ComponentType<{ className?: string }>;
  iconColor?: string;
  intent: MoreNavigationIntent;
}

export const MoreHubView: React.FC<MoreHubViewProps> = ({ onNavigateIntent }) => {
  const { t } = useLanguage();

  const sections: { id: string; title: string; items: HubItem[] }[] = [
    {
      id: 'daily',
      title: t.moreHub.dailyLife,
      items: [
        { key: 'planner', icon: ClipboardList, intent: { section: 'planner' } },
        { key: 'diary', icon: BookMarked, intent: { section: 'diary' } },
        { key: 'habits', icon: Flame, iconColor: 'text-streak', intent: { section: 'habits' } },
        { key: 'reflection', icon: BookOpen, intent: { section: 'reflection' } },
        { key: 'mistakes', icon: AlertCircle, iconColor: 'text-streak', intent: { section: 'reflection', subTab: 'mistakes' } },
        { key: 'goals', icon: Target, intent: { section: 'tools', subTab: 'goals' } },
        { key: 'calendar', icon: CalendarDays, intent: { section: 'calendar' } },
      ],
    },
    {
      id: 'money',
      title: t.moreHub.myMoney,
      items: [
        { key: 'income', icon: TrendingUp, intent: { section: 'expenses', subTab: 'income' } },
        { key: 'expenses', icon: Wallet, intent: { section: 'expenses', subTab: 'expense' } },
        { key: 'savings', icon: PiggyBank, intent: { section: 'expenses', subTab: 'savings' } },
        { key: 'budget', icon: Scale, intent: { section: 'expenses', subTab: 'budget' } },
        { key: 'financialReports', icon: BarChart3, intent: { section: 'expenses', subTab: 'reports' } },
      ],
    },
    {
      id: 'health',
      title: t.moreHub.myHealth,
      items: [
        { key: 'nutrition', icon: Utensils, intent: { section: 'nutrition' } },
        { key: 'fitness', icon: Activity, intent: { section: 'fitness', subTab: 'walking' } },
        { key: 'water', icon: Droplets, intent: { section: 'fitness', subTab: 'water' } },
        { key: 'sleep', icon: Moon, intent: { section: 'fitness', subTab: 'sleep' } },
      ],
    },
    {
      id: 'tools',
      title: t.moreHub.personalTools,
      items: [
        { key: 'aiAssistant', icon: Sparkles, intent: { section: 'coach' } },
        { key: 'voiceAssistant', icon: Mic, intent: { section: 'dashboard', openVoice: true } },
        { key: 'notes', icon: StickyNote, intent: { section: 'tools', subTab: 'vault' } },
        { key: 'documents', icon: FileText, intent: { section: 'tools', subTab: 'documents' } },
        { key: 'shopping', icon: ShoppingCart, intent: { section: 'tools', subTab: 'shopping' } },
        { key: 'reports', icon: FolderKanban, intent: { section: 'reports' } },
        { key: 'settings', icon: Settings, intent: { section: 'settings' } },
      ],
    },
  ];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-primary-natural">
          {t.moreHub.title}
        </h1>
        <p className="mt-1 text-sm sm:text-base text-secondary-natural">
          {t.moreHub.subtitle}
        </p>
      </header>

      <div className="space-y-7">
        {sections.map((group) => (
          <section key={group.id} aria-labelledby={`more-group-${group.id}`} className="space-y-3">
            <h2
              id={`more-group-${group.id}`}
              className="font-display text-sm font-bold tracking-wide text-secondary-natural"
            >
              {group.title}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {group.items.map(({ key, icon: Icon, iconColor, intent }) => {
                const copy = t.moreHub.items[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onNavigateIntent(intent)}
                    className="w-full min-h-[68px] p-4 rounded-2xl border border-natural bg-surface hover:bg-subtle transition-colors flex items-center justify-between gap-3.5 text-left active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-11 h-11 rounded-xl bg-accent-soft flex items-center justify-center shrink-0">
                        <Icon className={`w-5 h-5 ${iconColor || 'text-accent'}`} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-primary-natural truncate">
                          {copy.label}
                        </p>
                        <p className="text-xs sm:text-sm text-secondary-natural line-clamp-1 mt-0.5">
                          {copy.desc}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-secondary-natural shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
