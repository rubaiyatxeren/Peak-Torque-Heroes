import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected error occurred.' };
  }

  public componentDidCatch(error: Error): void {
    console.error('PeakTorque ErrorBoundary caught error:', error);
  }

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#0a0f18] p-6 text-center text-white">
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-wider text-amber-400">
            Something Went Wrong
          </h1>
          <p className="mt-2 max-w-md text-sm text-slate-300">
            We hit an unexpected issue. Reload to continue your race with your saved progress intact.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-xl bg-amber-400 px-6 py-2.5 font-display text-lg font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 transition"
          >
            Reload Game
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
