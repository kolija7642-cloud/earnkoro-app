import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { EarnKoroLogo } from './EarnKoroLogo';

interface SplashScreenProps {
  visible: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  visible,
  error = null,
  onRetry,
}) => {
  const [rendered, setRendered] = useState(visible);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setRendered(false);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!rendered) return null;

  return (
    <div
      role={error ? 'alert' : 'status'}
      aria-live="polite"
      aria-label={error ? 'EarnKoro failed to load' : 'Loading EarnKoro'}
      className={`fixed inset-0 z-[100] bg-[#0B0B0D] flex flex-col items-center justify-center px-6 overflow-hidden transition-opacity duration-300 ease-out motion-reduce:transition-none ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Subtle Golden Ambient Glow */}
      <div
        aria-hidden="true"
        className="ek-splash-glow pointer-events-none absolute w-[300px] h-[300px] sm:w-[420px] sm:h-[420px] rounded-full blur-3xl bg-[#D4AF37]/[0.11]"
      />

      <div className="relative z-10 flex flex-col items-center text-center ek-splash-logo">
        {/* Thin Golden Ring around existing EarnKoro Logo */}
        <div className="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center">
          <svg
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className={`absolute inset-0 w-full h-full ${error ? '' : 'ek-splash-ring'}`}
          >
            <defs>
              <linearGradient id="ekSplashGold" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F3D174" stopOpacity="1" />
                <stop offset="55%" stopColor="#D4AF37" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.08" />
              </linearGradient>
            </defs>
            <circle
              cx="60"
              cy="60"
              r="56"
              stroke={error ? 'rgba(244, 63, 94, 0.28)' : 'rgba(212, 175, 55, 0.14)'}
              strokeWidth="1.5"
            />
            {!error && (
              <path
                d="M60 4 A56 56 0 0 1 116 60"
                stroke="url(#ekSplashGold)"
                strokeWidth="2"
                strokeLinecap="round"
              />
            )}
          </svg>

          <div className="relative flex items-center justify-center">
            <span className="sm:hidden flex items-center justify-center">
              <EarnKoroLogo size={56} showWordmark={false} inverted />
            </span>
            <span className="hidden sm:flex items-center justify-center">
              <EarnKoroLogo size={64} showWordmark={false} inverted />
            </span>
          </div>
        </div>

        {/* Brand Name: White "Earn" + Gold "Koro" */}
        <h1 className="mt-6 text-[28px] sm:text-[32px] font-bold tracking-tight leading-none select-none">
          <span className="text-[#F5F5F5]">Earn</span>
          <span className="text-[#D4AF37]">Koro</span>
        </h1>

        {/* Loading label or clear Retry state on failure */}
        {error ? (
          <div className="mt-5 flex flex-col items-center gap-3.5 max-w-xs">
            <p className="text-xs text-[#A1A1AA] leading-relaxed">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center justify-center gap-2 h-10 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C158] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0D]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        ) : (
          <p className="mt-3 text-xs font-medium tracking-[0.14em] text-[#A1A1AA] select-none">
            Loading…
          </p>
        )}
      </div>
    </div>
  );
};
