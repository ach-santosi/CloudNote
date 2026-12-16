import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Uncaught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-[100dvh] p-6 text-center bg-white dark:bg-[#0D1117] text-slate-900 dark:text-slate-100">
          <h1 className="text-lg font-semibold mb-2">Terjadi kesalahan tak terduga</h1>
          <p className="text-sm opacity-75 mb-4 break-all">
            {this.state.error?.message}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded bg-blue-600 text-white text-sm"
          >
            Muat ulang
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
