import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
  isPermissionError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
      isPermissionError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'An unexpected error occurred.';
    let isQuotaError = false;
    let isPermissionError = false;
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        message = parsed.error;
        isPermissionError = message.toLowerCase().includes('permission');
        isQuotaError = message.toLowerCase().includes('quota');
      }
    } catch {
      isPermissionError = message.toLowerCase().includes('permission');
      isQuotaError = message.toLowerCase().includes('quota');
    }
    return { hasError: true, message, isQuotaError, isPermissionError };
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#f8f9fa] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
          <div className="w-10 h-10 rounded-lg bg-red-50 text-red-700 flex items-center justify-center mb-5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1
            className="text-xl font-semibold text-slate-900 mb-2"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {this.state.isQuotaError
              ? 'Daily database quota reached'
              : this.state.isPermissionError
                ? 'Unable to access bakery records'
                : 'Something went wrong'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            {this.state.isQuotaError
              ? 'Your free-tier Firestore daily quota has been reached. It resets automatically at midnight Pacific time.'
              : this.state.isPermissionError
                ? 'Please confirm you are signed in with a verified Google account that owns this bakery ledger.'
                : this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Reload application
          </button>
        </div>
      </div>
    );
  }
}
