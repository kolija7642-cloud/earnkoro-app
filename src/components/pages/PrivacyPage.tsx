import React from 'react';
import { ArrowLeft, Mail, ShieldCheck } from 'lucide-react';

interface PrivacyPageProps {
  onBack: () => void;
  onNavigatePath: (path: '/terms' | '/privacy' | '/') => void;
}

const SECTIONS: { number: string; title: string; body: string[]; bullets?: string[] }[] = [
  {
    number: '1.',
    title: 'What Data We Collect',
    body: [
      'When you register for and use EarnKoro, we collect only the information needed to operate our rewards platform reliably:',
    ],
    bullets: [
      'Name and account profile details.',
      'Email address (and mobile number used for account access or withdrawals).',
      'Device information (such as browser type, operating system, and device identifier).',
      'IP address for security, regional survey matching, and fraud prevention.',
      'Survey answers and completion status provided while participating in partner surveys.',
    ],
  },
  {
    number: '2.',
    title: 'How We Use Your Data',
    body: ['We use collected information strictly for legitimate platform operations:'],
    bullets: [
      'To create, verify, and manage your EarnKoro account.',
      'To track earned Coins, survey completions, and transaction history.',
      'To detect and prevent fraud, VPN use, duplicate accounts, and automated bots.',
      'To process and confirm withdrawals via bKash, Nagad, or Rocket.',
    ],
  },
  {
    number: '3.',
    title: 'Cookies',
    body: [
      'EarnKoro uses essential cookies to keep users securely logged in, maintain session security, and remember basic preferences such as language selection. Disabling cookies in your browser may prevent you from staying signed in or completing certain tasks.',
    ],
  },
  {
    number: '4.',
    title: 'Third-Party Sharing (TheoremReach)',
    body: [
      'We share necessary data (such as a user identifier, device/IP signals, and eligibility info) with our survey partner, TheoremReach, so they can display relevant surveys and credit Coins accurately upon verified completion.',
      'We do not sell your personal user data to third parties or data brokers.',
    ],
  },
  {
    number: '5.',
    title: 'Data Security',
    body: [
      'We implement technical and organizational safeguards—including encrypted password hashing, secure session cookies, and access controls—to protect your data. However, no method of online transmission or electronic storage is 100% secure, and we cannot guarantee absolute security.',
    ],
  },
  {
    number: '6.',
    title: 'Your Rights & Account Deletion',
    body: [
      'You have the right to access, update, or request deletion of your EarnKoro account and associated personal data. To request account deletion, please email us at kolija7642@gmail.com from your registered email or include your account details so we can verify ownership.',
    ],
  },
  {
    number: '7.',
    title: "Children's Privacy",
    body: [
      'EarnKoro is not directed at children under 13 years of age. We do not knowingly collect personal information from anyone under 13. If you believe a child under 13 has provided personal data to EarnKoro, please email us immediately so we can delete the information.',
    ],
  },
  {
    number: '8.',
    title: 'Changes to This Policy',
    body: [
      'We may revise this Privacy Policy occasionally to reflect changes in our features, survey partner requirements, or applicable regulations. Any updates will be published on this page with an updated effective date.',
    ],
  },
  {
    number: '9.',
    title: 'Contact Us',
    body: [
      'If you have questions about this Privacy Policy, how your data is handled, or would like to request account deletion, please contact us at kolija7642@gmail.com.',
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
              Privacy Policy
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              EarnKoro · Last updated December 2026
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
            We collect only the data needed to run your EarnKoro account, prevent fraud, show surveys from TheoremReach, and process bKash / Nagad / Rocket withdrawals. We never sell your personal data.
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
          </section>
        ))}

        <section className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#111114] rounded-b-2xl">
          <div>
            <p className="text-sm font-bold text-[#F5F5F5]">Account deletion or privacy question?</p>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Email us anytime to access or delete your personal data.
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
