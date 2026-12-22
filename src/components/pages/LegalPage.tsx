import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Lang } from '../../lib/i18n';
import type { AppPage } from './HomePage';

interface LegalPageProps {
  lang: Lang;
  onNavigate: (page: AppPage) => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({ lang, onNavigate }) => {
  const bn = lang === 'bn';
  return (
    <div className="space-y-6 ek-page-enter max-w-4xl">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          aria-label="Back"
          className="w-10 h-10 rounded-xl border border-[#26262B] bg-[#171719] flex items-center justify-center text-[#F5F5F5] hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors shrink-0"
        >
          <ArrowLeft className="w-4.5 h-4.5" />
        </button>
        <h1 className="text-2xl font-bold text-[#F5F5F5]">
          {bn ? 'প্রাইভেসি পলিসি ও শর্তাবলি' : 'Privacy Policy & Terms of Service'}
        </h1>
      </div>

      <section className="bg-[#171719] rounded-2xl border border-[#26262B] p-6 sm:p-8 space-y-4 text-sm text-[#D4D4D8] leading-relaxed">
        <h2 className="text-base font-bold text-[#F5F5F5]">
          {bn ? '১. শর্তাবলি ও ন্যায্য ব্যবহার' : '1. Terms of Use & Fair Play'}
        </h2>
        <ul className="space-y-2 list-disc pl-5 text-xs sm:text-sm">
          <li>
            {bn
              ? 'প্রতিটি ডিভাইস ও মোবাইল নম্বরের জন্য একটি মাত্র অ্যাকাউন্ট অনুমোদিত।'
              : 'One account per device and mobile number. Duplicate or automated accounts are suspended.'}
          </li>
          <li>
            {bn
              ? 'VPN, প্রক্সি, অটো-ক্লিকার, বট বা ভুয়া সাবমিশন সম্পূর্ণ নিষিদ্ধ।'
              : 'VPNs, proxies, auto-clickers, bots, and fraudulent task submissions are strictly prohibited.'}
          </li>
          <li>
            {bn
              ? 'রিওয়ার্ড শুধুমাত্র যাচাইকৃত ও ফান্ডেড কাজ বা অনুমোদিত পার্টনার পোস্টব্যাকের পর প্রদান করা হয়।'
              : 'Rewards are issued strictly after verified task approval, funded campaign checks, or signed partner postbacks.'}
          </li>
          <li>
            {bn
              ? 'পয়েন্ট কনভার্সন হার: ১০০ পয়েন্ট = ১০ টাকা (১ পয়েন্ট = ০.১০ টাকা)। পেন্ডিং পয়েন্ট কনভার্ট করা যাবে না।'
              : 'Default conversion rate: 100 points = 10 BDT (1 point = 0.10 BDT). Pending points are not convertible until approved.'}
          </li>
          <li>
            {bn
              ? 'মাসিক উত্তোলন উইন্ডো: প্রতি মাসের ১০ তারিখ রাত ১২:০০ থেকে ১৫ তারিখ রাত ১১:৫৯ (Asia/Dhaka)। মাসে একবার উত্তোলন আবেদন করা যাবে।'
              : 'Monthly withdrawal window: 10th 12:00 AM to 15th 11:59 PM (Asia/Dhaka). One withdrawal request per user per calendar month.'}
          </li>
          <li>
            {bn
              ? 'কোনো বাধ্যতামূলক ডিপোজিট বা পেইড মেম্বারশিপ নেই। শুধু রেজিস্ট্রেশনের জন্য কোনো রেফারেল কমিশন দেওয়া হয় না।'
              : 'No compulsory deposits or paid memberships. Referral commissions apply exclusively to eligible verified revenue.'}
          </li>
        </ul>
      </section>

      <section className="bg-[#171719] rounded-2xl border border-[#26262B] p-6 sm:p-8 space-y-4 text-sm text-[#D4D4D8] leading-relaxed">
        <h2 className="text-base font-bold text-[#F5F5F5]">
          {bn ? '২. প্রাইভেসি পলিসি' : '2. Privacy Policy'}
        </h2>
        <ul className="space-y-2 list-disc pl-5 text-xs sm:text-sm">
          <li>
            {bn
              ? 'আপনার পাসওয়ার্ড সার্ভারে এনক্রিপ্টেড হ্যাশ (scrypt) হিসেবে সংরক্ষিত থাকে এবং কখনো প্লেইন টেক্সটে রাখা হয় না।'
              : 'Passwords are stored exclusively as salted scrypt hashes on the server.'}
          </li>
          <li>
            {bn
              ? 'মোবাইল নম্বর শুধুমাত্র অ্যাকাউন্ট যাচাই ও আপনার নিজের bKash/Nagad উত্তোলন প্রক্রিয়াকরণের জন্য ব্যবহৃত হয়।'
              : 'Mobile numbers are used solely for authentication and processing your own bKash/Nagad withdrawals.'}
          </li>
          <li>
            {bn
              ? 'অ্যাডমিন ও সিস্টেম লগ শুধুমাত্র নিরাপত্তা, প্রতারণা প্রতিরোধ এবং পেমেন্ট নিরীক্ষার জন্য সংরক্ষিত থাকে।'
              : 'Audit logs and transaction records are maintained strictly for security, fraud prevention, and payout reconciliation.'}
          </li>
        </ul>
      </section>
    </div>
  );
};
