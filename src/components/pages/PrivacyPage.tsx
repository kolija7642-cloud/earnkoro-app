import React from 'react';
import { ArrowLeft, ExternalLink, Mail, ShieldCheck } from 'lucide-react';

interface PrivacyPageProps {
  onBack: () => void;
  onNavigatePath: (path: '/terms' | '/privacy' | '/') => void;
}

const CONTACT_EMAIL = 'support@earnkoro-app.vercel.app';
const WEBSITE_URL = 'https://earnkoro-app.vercel.app';

interface PrivacySection {
  number: string;
  title: string;
  body: React.ReactNode[];
  bullets?: string[];
  afterBullets?: React.ReactNode[];
}

const EmailLink: React.FC = () => (
  <a
    href={`mailto:${CONTACT_EMAIL}`}
    className="text-[#D4AF37] font-medium hover:underline break-all"
  >
    {CONTACT_EMAIL}
  </a>
);

const WebsiteLink: React.FC = () => (
  <a
    href={WEBSITE_URL}
    target="_blank"
    rel="noopener noreferrer"
    className="inline-flex items-center gap-1 text-[#D4AF37] font-medium hover:underline break-all"
  >
    {WEBSITE_URL}
    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
  </a>
);

const SECTIONS: PrivacySection[] = [
  {
    number: '1.',
    title: 'Information We Collect',
    body: [
      'We collect: name, email address, IP address, device ID, device information, and usage data when you use EarnKoro and complete offers or surveys.',
    ],
  },
  {
    number: '2.',
    title: 'How We Use Your Information',
    body: ['To provide rewards, prevent fraud, improve our service, and comply with legal obligations.'],
  },
  {
    number: '3.',
    title: 'Third-Party Partners',
    body: [
      'We work with third-party survey and offerwall partners including TheoremReach, BitLabs, and others. These partners may collect your IP address, device ID, and survey responses to provide surveys and prevent fraud. Please review their privacy policies as well.',
    ],
  },
  {
    number: '4.',
    title: 'Cookies',
    body: ['We use cookies and similar technologies to keep you logged in and to analyze usage.'],
  },
  {
    number: '5.',
    title: 'GDPR - Your Rights (EU/EEA/UK Users)',
    body: ['If you are in the EU/EEA/UK, you have the right to:'],
    bullets: [
      'Access your personal data',
      'Correct your personal data',
      'Delete your personal data',
      'Restrict or object to processing',
      'Data portability',
      'Withdraw consent at any time',
    ],
    afterBullets: [
      <>
        To exercise these rights, contact us at: <EmailLink />
      </>,
    ],
  },
  {
    number: '6.',
    title: 'CCPA / CPRA - Your Rights (California Users)',
    body: ['If you are a California resident, you have the right to:'],
    bullets: [
      'Know what personal information we collect and share',
      'Delete your personal information',
      'Opt-out of the sale or sharing of your personal information',
      'Non-discrimination for exercising your rights',
    ],
    afterBullets: [
      <>
        To submit a request, contact us at: <EmailLink />
      </>,
      'We do not sell your personal information for money. We may share data with survey partners to provide services.',
    ],
  },
  {
    number: '7.',
    title: 'Data Retention',
    body: ['We keep your data only as long as needed to provide the service or as required by law.'],
  },
  {
    number: '8.',
    title: 'Data Security',
    body: ['We use reasonable security measures to protect your information.'],
  },
  {
    number: '9.',
    title: "Children's Privacy",
    body: ['EarnKoro is not intended for users under 18 years old.'],
  },
  {
    number: '10.',
    title: 'Changes to This Policy',
    body: ['We may update this policy. Changes will be posted on this page.'],
  },
  {
    number: '11.',
    title: 'Contact Us',
    body: [
      <>
        If you have any questions, contact us at: <EmailLink />
      </>,
      <>
        Website: <WebsiteLink />
      </>,
    ],
  },
];

export const PrivacyPage: React.FC<PrivacyPageProps> = ({ onBack, onNavigatePath }) => {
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
              Privacy Policy for EarnKoro
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Last Updated: December 23, 2026
            </p>
          </div>
        </div>

        <a
          href="/terms"
          onClick={(e) => {
            e.preventDefault();
            onNavigatePath('/terms');
          }}
          className="text-xs font-semibold text-[#D4AF37] hover:underline whitespace-nowrap"
        >
          Read Terms of Service →
        </a>
      </div>

      {/* Summary highlight card */}
      <section className="rounded-2xl bg-[#171719] border border-[#D4AF37]/30 text-[#F5F5F5] p-6 sm:p-8 flex items-start gap-4">
        <div className="w-11 h-11 rounded-2xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-[#F5F5F5]">Your Privacy Matters</h2>
          <p className="text-sm text-[#D4D4D8] leading-relaxed max-w-2xl">
            We collect information to provide rewards, prevent fraud, and work with survey and offerwall partners including TheoremReach, BitLabs, and others. We do not sell your personal information for money, and we honor GDPR and CCPA / CPRA privacy rights.
          </p>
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
            {sec.afterBullets && (
              <div className="space-y-2 pt-1">
                {sec.afterBullets.map((paragraph, i) => (
                  <p key={i} className="text-sm text-[#D4D4D8] leading-relaxed">
                    {paragraph}
                  </p>
                ))}
              </div>
            )}
          </section>
        ))}

        <section className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#111114] rounded-b-2xl">
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-bold text-[#F5F5F5]">Privacy questions or data requests?</p>
            <p className="text-xs text-[#A1A1AA]">
              Contact us anytime to exercise your GDPR or CCPA / CPRA rights.
            </p>
            <p className="text-xs text-[#A1A1AA] pt-0.5">
              Website: <WebsiteLink />
            </p>
          </div>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
          >
            <Mail className="w-4 h-4 shrink-0" />
            {CONTACT_EMAIL}
          </a>
        </section>
      </article>
    </div>
  );
};
