import React from 'react';
import { ArrowLeft, Mail } from 'lucide-react';

interface TermsPageProps {
  onBack: () => void;
  onNavigatePath: (path: '/terms' | '/privacy' | '/') => void;
}

const SECTIONS: { number: string; title: string; body: string[]; bullets?: string[] }[] = [
  {
    number: '1.',
    title: 'Acceptance of Terms',
    body: [
      'By creating an account, accessing, or using EarnKoro, you agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree with any part of these terms, please do not use the website.',
    ],
  },
  {
    number: '2.',
    title: 'Who Can Use EarnKoro',
    body: [
      'EarnKoro is a rewards website for users in Bangladesh. To register and use the platform, you must be at least 18 years old, or have verifiable permission from a parent or legal guardian to use EarnKoro on your behalf.',
    ],
  },
  {
    number: '3.',
    title: 'How Coins Work',
    body: [
      'Users earn Coins by completing eligible surveys and reward activities on EarnKoro. The standard conversion rate is 100 Coins = 1 Taka (BDT).',
    ],
    bullets: [
      'Coins have no cash value and are not legal tender until they are redeemed and approved for withdrawal.',
      'Coins are non-transferable between accounts and cannot be sold or exchanged outside EarnKoro.',
      'EarnKoro reserves the right to review, hold, adjust, or reverse Coins if a transaction is flagged for fraud, chargeback, error, or rule violation.',
    ],
  },
  {
    number: '4.',
    title: 'No Cheating & Fair Use',
    body: [
      'To keep EarnKoro fair and trusted for all users and partners, strictly prohibited behavior includes:',
    ],
    bullets: [
      'Using any VPN, proxy, emulator, or location-spoofing tool.',
      'Creating multiple, fake, or shared accounts (one account per person and device).',
      'Using bots, scripts, auto-clickers, or submitting dishonest survey answers.',
      'Consequence: Any cheating or abuse will result in an immediate account ban and forfeiture of all earned Coins.',
    ],
  },
  {
    number: '5.',
    title: 'Third-Party Surveys (TheoremReach)',
    body: [
      'Surveys offered on EarnKoro are provided by our third-party survey partner, TheoremReach. Survey inventory, screening criteria, qualification decisions, and reward reversals are controlled by TheoremReach and its research clients.',
      'EarnKoro is not responsible for survey availability, screen-outs, disqualifications, or technical interruptions on third-party survey pages. Coins are credited only after verified completion is confirmed by TheoremReach.',
    ],
  },
  {
    number: '6.',
    title: 'Withdrawals',
    body: [
      'Eligible users may request withdrawals via bKash, Nagad, or Rocket subject to the platform withdrawal rules shown on the Withdraw page.',
    ],
    bullets: [
      'Minimum withdrawal requirements apply and are displayed before you submit a request.',
      'Standard withdrawal processing time is 24–72 hours after verification and approval.',
      'Entering the correct bKash, Nagad, or Rocket account number is strictly your responsibility. Payments sent to a wrong number provided by the user cannot be reversed or refunded by EarnKoro.',
    ],
  },
  {
    number: '7.',
    title: 'Account Termination',
    body: [
      'We may suspend or permanently terminate your account, with or without prior notice, if we reasonably determine that you have violated these Terms, engaged in fraudulent activity, or posed a security risk to EarnKoro or our partners. You may also request account deletion at any time by contacting us.',
    ],
  },
  {
    number: '8.',
    title: 'Changes to Terms',
    body: [
      'We may update these Terms of Service from time to time to reflect service improvements, partner policies, or legal requirements. Updated terms take effect when posted on this page. Continuing to use EarnKoro after an update means you accept the revised Terms.',
    ],
  },
  {
    number: '9.',
    title: 'Contact Us',
    body: [
      'If you have any questions about these Terms of Service, Coin balances, or withdrawals, please contact our support team at kolija7642@gmail.com.',
    ],
  },
];

export const TermsPage: React.FC<TermsPageProps> = ({ onBack, onNavigatePath }) => {
  return (
    <div className="space-y-6 ek-page-enter max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-xl border border-[#26262B] bg-[#171719] flex items-center justify-center text-[#F5F5F5] hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors shrink-0"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F5F5F5] tracking-tight">
              Terms of Service
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              EarnKoro · Last updated December 2026
            </p>
          </div>
        </div>

        <a
          href="/privacy"
          onClick={(e) => {
            e.preventDefault();
            onNavigatePath('/privacy');
          }}
          className="text-xs font-semibold text-[#D4AF37] hover:underline whitespace-nowrap"
        >
          Read Privacy Policy →
        </a>
      </div>

      {/* Summary highlight card */}
      <section className="rounded-2xl bg-[#171719] border border-[#D4AF37]/30 text-[#F5F5F5] p-6 sm:p-8 space-y-3">
        <h2 className="text-lg font-bold text-[#F5F5F5]">EarnKoro Rewards Overview</h2>
        <p className="text-sm text-[#D4D4D8] leading-relaxed max-w-2xl">
          EarnKoro is a rewards website where users in Bangladesh earn Coins by completing surveys from our partner TheoremReach.
        </p>
        <div className="pt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs font-mono tabular-nums text-[#D4AF37]">
          <span>100 Coins = 1 Taka</span>
          <span>·</span>
          <span>bKash / Nagad / Rocket</span>
          <span>·</span>
          <span>Processing: 24–72 hours</span>
        </div>
      </section>

      {/* Main content card */}
      <article className="bg-[#171719] rounded-2xl border border-[#26262B] divide-y divide-[#26262B]">
        {SECTIONS.map((sec) => (
          <section key={sec.number} className="p-6 sm:p-7 space-y-2.5">
            <h2 className="text-base font-bold text-[#F5F5F5]">
              {sec.number} {sec.title}
            </h2>
            {sec.body.map((paragraph, i) => (
              <p key={i} className="text-sm text-[#D4D4D8] leading-relaxed">
                {paragraph}
              </p>
            ))}
            {sec.bullets && (
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#D4D4D8] leading-relaxed pt-1">
                {sec.bullets.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <section className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#111114] rounded-b-2xl">
          <div>
            <p className="text-sm font-bold text-[#F5F5F5]">Need help with these Terms?</p>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Reach out anytime and our team will respond promptly.
            </p>
          </div>
          <a
            href="mailto:kolija7642@gmail.com"
            className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
          >
            <Mail className="w-4 h-4" />
            kolija7642@gmail.com
          </a>
        </section>
      </article>
    </div>
  );
};
