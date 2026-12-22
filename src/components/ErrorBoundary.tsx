import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('EarnKoro ErrorBoundary caught:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0B0D] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#171719] rounded-2xl border border-[#D4AF37]/25 p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/12 text-rose-400 mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-[#F5F5F5]">Something went wrong</h2>
            <p className="text-sm text-[#A1A1AA] break-words">
              {this.state.message.startsWith('{')
                ? 'A database permission or connection issue occurred. Please reload and sign in again.'
                : this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0B0D] text-sm font-bold hover:bg-[#E8C158] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
