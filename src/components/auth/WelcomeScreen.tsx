import React, { useState } from 'react';
import { Globe, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';

const HERO_IMAGE = '/src/assets/images/lifeos_morning_calm_1796995184838.jpg';

export const WelcomeScreen: React.FC = () => {
  const { language, setLanguage, t } = useLanguage();
  const { loginWithGoogle, enterDemoMode, profile, updateProfile } = useLifeOS();
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [imgError, setImgError] = useState(false);

  const isDark = profile.theme === 'dark';

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-primary-natural flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <span className="font-display text-2xl font-bold tracking-tight whitespace-nowrap shrink-0">
          {t.app.name}
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
            aria-label={t.app.languageLabel}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-natural bg-surface text-sm font-semibold hover:bg-subtle inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Globe className="w-4 h-4 text-accent" />
            <span>{language === 'en' ? t.app.switchToTamil : t.app.switchToEnglish}</span>
          </button>

          <button
            type="button"
            onClick={() => updateProfile({ theme: isDark ? 'light' : 'dark' })}
            aria-label={t.settings.themeLabel}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-natural bg-surface flex items-center justify-center hover:bg-subtle shrink-0"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-sm font-semibold text-accent">{t.app.tagline}</p>

          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-tight text-primary-natural">
            {t.app.welcomeTitle}
          </h1>

          <p className="text-base sm:text-lg text-secondary-natural leading-relaxed max-w-xl">
            {t.app.welcomeSubtitle}
          </p>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              disabled={signingIn}
              onClick={handleGoogleSignIn}
              className="min-h-[52px] px-6 py-3 rounded-xl btn-accent font-semibold text-base inline-flex items-center justify-center gap-3 shadow-xs transition-colors disabled:opacity-60"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.49-1.7 4.38-5.27 4.38-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.18 14.68 3.25 12.17 3.25 7.21 3.25 3.2 7.26 3.2 12.22s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.07-1.04-.15-1.32z"
                />
              </svg>
              <span>{t.app.signInWithGoogle}</span>
            </button>

            <button
              type="button"
              onClick={enterDemoMode}
              className="min-h-[52px] px-6 py-3 rounded-xl border border-natural bg-surface hover:bg-subtle font-semibold text-base text-primary-natural transition-colors"
            >
              {t.app.tryPreview}
            </button>
          </div>

          {authError && (
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-400 font-medium">
              {authError}
            </p>
          )}

          <div className="pt-4 border-t border-natural flex items-start gap-2.5 text-sm text-secondary-natural">
            <ShieldCheck className="w-5 h-5 text-accent shrink-0 mt-0.5" />
            <span>{t.app.privacyNote}</span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-3xl overflow-hidden border border-natural bg-surface shadow-sm aspect-[4/3] lg:aspect-[4/4.2]">
            {!imgError ? (
              <img
                src={HERO_IMAGE}
                alt="Peaceful sunlit morning home workspace with notebook and tea"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-subtle flex items-center justify-center p-8 text-center">
                <p className="font-display text-2xl font-bold text-primary-natural">
                  {t.app.name}
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
