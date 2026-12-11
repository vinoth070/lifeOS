import { useCallback, useEffect, useRef, useState } from 'react';
import type { NavSection } from '../types/lifeos';

export interface NavHistoryEntry {
  section: NavSection;
  subTab?: string;
  diaryDate?: string;
  diaryView?: 'notebook' | 'calendar';
}

export function isSameNavEntry(a: NavHistoryEntry, b: NavHistoryEntry): boolean {
  return (
    a.section === b.section &&
    (a.subTab ?? '') === (b.subTab ?? '') &&
    (a.diaryDate ?? '') === (b.diaryDate ?? '') &&
    (a.diaryView ?? 'notebook') === (b.diaryView ?? 'notebook')
  );
}

/**
 * Pure stack push avoiding consecutive duplicates and capping depth safely.
 */
export function pushNavStack(stack: NavHistoryEntry[], next: NavHistoryEntry): NavHistoryEntry[] {
  const current = stack[stack.length - 1];
  if (current && isSameNavEntry(current, next)) {
    return stack;
  }
  // Navigating explicitly to Home resets stack cleanly so Back from Home behaves predictably
  if (next.section === 'dashboard' && !next.subTab) {
    return [{ section: 'dashboard' }];
  }
  const trimmed = stack.length >= 40 ? stack.slice(stack.length - 39) : stack;
  return [...trimmed, next];
}

/**
 * Pure stack pop returning the previous entry or null if already at root.
 */
export function popNavStack(stack: NavHistoryEntry[]): {
  nextStack: NavHistoryEntry[];
  popped: boolean;
} {
  if (stack.length <= 1) {
    return { nextStack: stack, popped: false };
  }
  return { nextStack: stack.slice(0, -1), popped: true };
}

/**
 * Pure double-press exit evaluator (2000ms window).
 */
export function evaluateRootBackExit(
  lastPressMs: number | null,
  nowMs: number,
  windowMs = 2000,
): { shouldExit: boolean; nextLastPressMs: number | null } {
  if (lastPressMs !== null && nowMs - lastPressMs <= windowMs) {
    return { shouldExit: true, nextLastPressMs: null };
  }
  return { shouldExit: false, nextLastPressMs: nowMs };
}

interface UseNavigationHistoryOptions {
  initialSection?: NavSection;
  onPressBackAgainToExit: () => void;
  closeTopOverlay?: () => boolean;
}

/**
 * Centralized Android Back Button & Browser History Manager.
 *
 * Behavior:
 * 1. Closes topmost open dialog/overlay first if present.
 * 2. Steps back through real internal history (e.g., Diary Entry -> Calendar -> Diary -> More -> Home).
 * 3. Only at the root Home screen with empty internal history:
 *    - 1st Back press shows "Press back again to exit LIFEOS." and waits 2 seconds.
 *    - 2nd Back press within 2 seconds permits platform exit without hijacking history.
 */
export function useNavigationHistory({
  initialSection = 'dashboard',
  onPressBackAgainToExit,
  closeTopOverlay,
}: UseNavigationHistoryOptions) {
  const [stack, setStack] = useState<NavHistoryEntry[]>([{ section: initialSection }]);
  const stackRef = useRef(stack);
  stackRef.current = stack;

  const lastRootBackRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const onExitToastRef = useRef(onPressBackAgainToExit);
  onExitToastRef.current = onPressBackAgainToExit;
  const closeTopOverlayRef = useRef(closeTopOverlay);
  closeTopOverlayRef.current = closeTopOverlay;

  const current = stack[stack.length - 1] ?? { section: 'dashboard' as NavSection };
  const canGoBack = stack.length > 1;

  // Seed one root sentinel history state on mount so Android Back fires popstate instead of instant exit
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.history.replaceState({ lifeosRoot: true, depth: 0 }, '');
      window.history.pushState({ lifeosGuard: true, depth: 1 }, '');
    } catch {
      // Ignore in restricted iframe origins
    }
  }, []);

  const navigate = useCallback((next: NavHistoryEntry) => {
    setStack((prev) => {
      const updated = pushNavStack(prev, next);
      if (updated !== prev && typeof window !== 'undefined') {
        try {
          window.history.pushState(
            { lifeosNav: true, depth: updated.length, section: next.section },
            '',
          );
        } catch {
          // ignore
        }
      }
      return updated;
    });
  }, []);

  const replaceRoot = useCallback((section: NavSection) => {
    setStack([{ section }]);
  }, []);

  const goBack = useCallback(() => {
    // 1. Close topmost overlay/modal first
    if (closeTopOverlayRef.current?.()) {
      return true;
    }

    // 2. Pop internal navigation stack
    const { nextStack, popped } = popNavStack(stackRef.current);
    if (popped) {
      stackRef.current = nextStack;
      setStack(nextStack);
      return true;
    }

    // 3. If on a non-Home root (e.g. defaultLandingPage was Today), step back to Home first
    const cur = stackRef.current[0];
    if (cur && cur.section !== 'dashboard') {
      const homeStack: NavHistoryEntry[] = [{ section: 'dashboard' }];
      stackRef.current = homeStack;
      setStack(homeStack);
      return true;
    }

    return false;
  }, []);

  // Single centralized popstate listener for Android hardware/gesture Back & browser Back
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      // 1. Close topmost open overlay/modal if any
      if (closeTopOverlayRef.current?.()) {
        try {
          window.history.pushState({ lifeosGuard: true, depth: stackRef.current.length }, '');
        } catch {
          // ignore
        }
        return;
      }

      // 2. Step back through internal navigation history
      const { nextStack, popped } = popNavStack(stackRef.current);
      if (popped) {
        lastRootBackRef.current = null;
        stackRef.current = nextStack;
        setStack(nextStack);
        // Ensure a guard state remains so the next Back press is also intercepted cleanly
        if (nextStack.length === 1) {
          try {
            window.history.pushState({ lifeosGuard: true, depth: 1 }, '');
          } catch {
            // ignore
          }
        }
        return;
      }

      // 3. If not on Home, return to Home before considering exit
      const cur = stackRef.current[0];
      if (cur && cur.section !== 'dashboard') {
        const homeStack: NavHistoryEntry[] = [{ section: 'dashboard' }];
        stackRef.current = homeStack;
        setStack(homeStack);
        try {
          window.history.pushState({ lifeosGuard: true, depth: 1 }, '');
        } catch {
          // ignore
        }
        return;
      }

      // 4. Root Home screen: double-press within 2 seconds to exit
      const now = Date.now();
      const { shouldExit, nextLastPressMs } = evaluateRootBackExit(lastRootBackRef.current, now, 2000);
      lastRootBackRef.current = nextLastPressMs;

      if (resetTimerRef.current) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }

      if (!shouldExit) {
        onExitToastRef.current();
        try {
          window.history.pushState({ lifeosGuard: true, depth: 1 }, '');
        } catch {
          // ignore
        }
        resetTimerRef.current = window.setTimeout(() => {
          lastRootBackRef.current = null;
        }, 2000);
      }
      // If shouldExit === true, do NOT pushState again — allow browser/PWA platform to exit naturally
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  return {
    current,
    stack,
    canGoBack,
    navigate,
    goBack,
    replaceRoot,
  };
}
