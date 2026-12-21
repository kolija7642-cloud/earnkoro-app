import React from 'react';
import { EarnKoroLogo } from './EarnKoroLogo';

interface LegalFooterProps {
  onNavigatePath: (path: '/terms' | '/privacy' | '/') => void;
  summaryText?: string;
  compact?: boolean;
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
    <footer className={`border-t border-[#E2E8F0] bg-white ${compact ? '' : 'mt-auto'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
        <a
          href="/"
          onClick={(e) => handleLink(e, '/')}
          className="inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-lg"
        >
          <EarnKoroLogo size={24} />
        </a>

        {summaryText && (
          <p className="text-center text-[11px] sm:text-xs text-[#64748B]">
            {summaryText}
          </p>
        )}

        <nav
          aria-label="Legal"
          className="flex flex-wrap items-center justify-center gap-4 font-semibold text-[#475569]"
        >
          <a
            href="/terms"
            onClick={(e) => handleLink(e, '/terms')}
            className="hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            Terms of Service
          </a>
          <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
          <a
            href="/privacy"
            onClick={(e) => handleLink(e, '/privacy')}
            className="hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            Privacy Policy
          </a>
        </nav>
      </div>
    </footer>
  );
};
