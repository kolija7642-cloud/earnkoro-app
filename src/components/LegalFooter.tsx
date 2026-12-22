import React from 'react';
import { EarnKoroLogo } from './EarnKoroLogo';

interface LegalFooterProps {
  onNavigatePath: (path: '/terms' | '/privacy' | '/') => void;
  summaryText?: string;
  compact?: boolean;
  dark?: boolean;
}

export const LegalFooter: React.FC<LegalFooterProps> = ({
  onNavigatePath,
  summaryText,
  compact = false,
}) => {
  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: '/terms' | '/privacy' | '/') => {
    e.preventDefault();
    onNavigatePath(path);
  };

  return (
    <footer className={`border-t border-[#26262B] bg-[#0B0B0D] ${compact ? '' : 'mt-auto'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#A1A1AA]">
        <a
          href="/"
          onClick={(e) => handleLink(e, '/')}
          className="inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-lg"
        >
          <EarnKoroLogo size={24} inverted />
        </a>

        {summaryText && (
          <p className="text-center text-[11px] sm:text-xs text-[#A1A1AA]">{summaryText}</p>
        )}

        <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-4 font-semibold text-[#D4D4D8]">
          <a
            href="/terms"
            onClick={(e) => handleLink(e, '/terms')}
            className="hover:text-[#D4AF37] transition-colors whitespace-nowrap"
          >
            Terms of Service
          </a>
          <span aria-hidden="true" className="text-[#3F3F46]">·</span>
          <a
            href="/privacy"
            onClick={(e) => handleLink(e, '/privacy')}
            className="hover:text-[#D4AF37] transition-colors whitespace-nowrap"
          >
            Privacy Policy
          </a>
        </nav>
      </div>
    </footer>
  );
};
