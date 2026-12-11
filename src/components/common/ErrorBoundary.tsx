import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected error',
    };
  }

  componentDidCatch(error: Error) {
    console.error('LIFEOS ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-canvas text-primary-natural p-6">
          <div className="w-full max-w-md rounded-2xl bg-surface border border-natural p-7 text-center shadow-natural-md">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-streak-soft text-streak flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="mt-4 font-display text-xl font-bold text-primary-natural">
              Something interrupted the page
            </h1>
            <p className="mt-2 text-sm text-secondary-natural leading-relaxed">
              Your saved records are safe. Tap below to reopen LIFEOS cleanly.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-natural bg-subtle text-sm font-semibold text-primary-natural hover:opacity-90"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl btn-accent text-sm font-semibold"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reload</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
