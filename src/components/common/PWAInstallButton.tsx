import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { useLanguage } from '../../i18n/language-context';

export const PWAInstallButton: React.FC<{ compact?: boolean; alwaysShowGuide?: boolean }> = ({
  compact = false,
  alwaysShowGuide = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const { t } = useLanguage();

  if (isInstalled) return null;

  const isAndroid =
    typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl btn-accent font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
          compact ? 'px-3.5 py-2 text-xs' : 'px-5 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{t.app.installApp}</span>
      </button>
    );
  }

  if (!isIOS && !alwaysShowGuide) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-natural bg-surface hover:bg-subtle font-semibold text-primary-natural transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
          compact ? 'px-3.5 py-2 text-xs' : 'px-5 py-2.5 text-sm'
        }`}
      >
        <Smartphone className="w-4 h-4 text-accent shrink-0" />
        <span>{isIOS ? t.app.installIOS : t.app.installApp}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={t.app.installGuideTitle}
        >
          <div className="w-full max-w-md rounded-2xl bg-surface border border-natural p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-bold text-primary-natural">
                {t.app.installGuideTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t.app.close}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-secondary-natural hover:bg-subtle"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-secondary-natural list-decimal pl-5">
                <li>{t.app.iosStep1}</li>
                <li>{t.app.iosStep2}</li>
              </ol>
            ) : isAndroid ? (
              <ol className="space-y-3 text-sm text-secondary-natural list-decimal pl-5">
                <li>{t.app.androidStep1}</li>
                <li>{t.app.androidStep2}</li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm text-secondary-natural">
                <p>{t.app.desktopStep1}</p>
                <div className="pt-2 border-t border-natural space-y-1.5 text-xs">
                  <p className="font-semibold text-primary-natural">Android:</p>
                  <p>1. {t.app.androidStep1}</p>
                  <p>2. {t.app.androidStep2}</p>
                  <p className="font-semibold text-primary-natural pt-1.5">iPhone / iPad:</p>
                  <p>1. {t.app.iosStep1}</p>
                  <p>2. {t.app.iosStep2}</p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[46px] rounded-xl btn-accent text-sm font-semibold"
            >
              {t.app.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { t } = useLanguage();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 text-white px-4 py-2.5 text-sm font-medium shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>{t.app.syncOffline}</span>
    </div>
  );
};
