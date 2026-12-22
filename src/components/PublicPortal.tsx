import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Coins,
  Eye,
  FileCheck2,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { EarnKoroLogo } from './EarnKoroLogo';
import { LegalFooter } from './LegalFooter';
import { TermsPage } from './pages/TermsPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { loadSavedLang, saveLang, type Lang } from '../lib/i18n';

export type PublicRoute = '/' | '/how-it-works' | '/surveys' | '/terms' | '/privacy';

interface PublicPortalProps {
  route: PublicRoute;
  onNavigate: (path: PublicRoute | '/login') => void;
  onLogoTap: () => void;
  activeTaskCount?: number;
}

export const PublicPortal: React.FC<PublicPortalProps> = ({
  route,
  onNavigate,
  onLogoTap,
  activeTaskCount = 0,
}) => {
  const [lang, setLang] = useState<Lang>(() => loadSavedLang());
  const [showDemo, setShowDemo] = useState(false);
  const [demoTab, setDemoTab] = useState<'home' | 'surveys' | 'wallet' | 'withdraw'>('home');
  const bn = lang === 'bn';

  const toggleLang = () => {
    setLang((prev) => {
      const next: Lang = prev === 'bn' ? 'en' : 'bn';
      saveLang(next);
      return next;
    });
  };

  const navLinks: { path: PublicRoute; en: string; bnLabel: string }[] = [
    { path: '/', en: 'Home', bnLabel: 'হোম' },
    { path: '/how-it-works', en: 'How it Works', bnLabel: 'কীভাবে কাজ করে' },
    { path: '/surveys', en: 'Surveys', bnLabel: 'সার্ভে' },
    { path: '/terms', en: 'Terms', bnLabel: 'শর্তাবলী' },
    { path: '/privacy', en: 'Privacy', bnLabel: 'প্রাইভেসি' },
  ];

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: PublicRoute) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Public Header */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onLogoTap}
            className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-lg select-none"
          >
            <EarnKoroLogo size={30} />
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#475569]">
            {navLinks.map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleLink(e, item.path)}
                className={`relative py-1 whitespace-nowrap transition-colors ${
                  route === item.path ? 'text-[#1D4ED8]' : 'hover:text-[#0F172A]'
                }`}
              >
                {bn ? item.bnLabel : item.en}
                {route === item.path && (
                  <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-[#1D4ED8]" />
                )}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="px-2.5 h-9 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#334155] hover:border-[#1D4ED8]"
            >
              {bn ? 'EN' : 'বাংলা'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="px-4 h-9 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              {bn ? 'লগইন / সাইনআপ' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Secondary Navigation Strip */}
      <nav className="md:hidden bg-white border-b border-[#E2E8F0] px-3 py-2 flex items-center gap-2 overflow-x-auto">
        {navLinks.slice(0, 3).map((item) => (
          <a
            key={item.path}
            href={item.path}
            onClick={(e) => handleLink(e, item.path)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              route === item.path
                ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                : 'text-[#475569] hover:bg-[#F1F5F9]'
            }`}
          >
            {bn ? item.bnLabel : item.en}
          </a>
        ))}
      </nav>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-14">
        {route === '/' && (
          <div className="space-y-10">
            {/* Hero Section */}
            <section className="rounded-3xl bg-gradient-to-br from-[#1D4ED8] via-[#1E40AF] to-[#059669] text-white p-7 sm:p-12 shadow-xl shadow-blue-900/15">
              <div className="max-w-2xl space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {bn
                      ? 'বাংলাদেশের জন্য বিশ্বস্ত রিওয়ার্ড প্ল্যাটফর্ম'
                      : 'Rewards Platform for Bangladesh'}
                  </span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
                  {bn
                    ? 'সার্ভে সম্পন্ন করুন, কয়েন আয় করুন ও সহজে টাকা তুলুন'
                    : 'Complete Surveys, Earn Coins & Withdraw Locally'}
                </h1>

                <p className="text-sm sm:text-base text-blue-50 leading-relaxed max-w-xl">
                  {bn
                    ? 'EarnKoro-তে আমাদের পার্টনার TheoremReach-এর সার্ভে ও ভেরিফায়েড টাস্ক করে কয়েন আয় করুন। ১০০ কয়েন = ১ টাকা। সরাসরি bKash, Nagad অথবা Rocket-এ উত্তোলন করুন।'
                    : 'Earn Coins on EarnKoro by completing surveys from our partner TheoremReach and verified tasks. 100 Coins = 1 Taka. Withdraw via bKash, Nagad, or Rocket.'}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('/login')}
                    className="h-12 px-6 rounded-xl bg-white text-[#1D4ED8] hover:bg-blue-50 text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors"
                  >
                    <span>{bn ? 'শুরু করুন' : 'Get Started'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDemoTab('home');
                      setShowDemo(true);
                    }}
                    className="h-12 px-6 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <Eye className="w-4 h-4" />
                    <span>View Demo</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Key Info Cards */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-2.5 shadow-xs">
                <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {bn ? 'থার্ড-পার্টি সার্ভে' : 'Partner Surveys'}
                </h2>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  {bn
                    ? 'TheoremReach-সহ অনুমোদিত সার্ভে পার্টনারদের সার্ভে সম্পন্ন করে কয়েন অর্জন করুন।'
                    : 'Surveys are powered by approved third-party partner TheoremReach with server-verified credit.'}
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-2.5 shadow-xs">
                <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
                  <Coins className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {bn ? 'স্বচ্ছ কয়েন রেট' : 'Simple Coin Rate'}
                </h2>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  {bn
                    ? '১০০ কয়েন = ১ টাকা। ওয়ালেটে আপনার পেন্ডিং ও অ্যাভেইলেবল কয়েন সবসময় স্পষ্টভাবে দেখতে পাবেন।'
                    : '100 Coins = 1 Taka. Track available and pending Coins transparently in your wallet.'}
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-2.5 shadow-xs">
                <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {bn ? 'স্থানীয় পেমেন্ট' : 'Local Withdrawals'}
                </h2>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  {bn
                    ? 'ন্যূনতম ব্যালেন্স হলে bKash, Nagad বা Rocket-এ উত্তোলন করুন। ২৪–৭২ ঘণ্টার মধ্যে যাচাই সম্পন্ন হয়।'
                    : 'Cash out via bKash, Nagad, or Rocket. Verified requests are processed within 24–72 hours.'}
                </p>
              </div>
            </section>

            {/* Quick Navigation Row */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <a
                href="/how-it-works"
                onClick={(e) => handleLink(e, '/how-it-works')}
                className="rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#1D4ED8] p-5 flex items-center justify-between gap-4 transition-colors shadow-xs"
              >
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    {bn ? 'কীভাবে কাজ করে' : 'How it Works'}
                  </h3>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {bn ? '৪টি সহজ ধাপে আয় ও উত্তোলনের নিয়ম দেখুন' : 'Learn the 4 steps from signup to payout'}
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-[#1D4ED8] shrink-0" />
              </a>

              <a
                href="/surveys"
                onClick={(e) => handleLink(e, '/surveys')}
                className="rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#059669] p-5 flex items-center justify-between gap-4 transition-colors shadow-xs"
              >
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    {bn ? 'সার্ভে পেজ' : 'Surveys'}
                  </h3>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {bn
                      ? 'TheoremReach সার্ভে পার্টনার ও নিয়মাবলী'
                      : `TheoremReach partner details${activeTaskCount > 0 ? ` · ${activeTaskCount} active tasks` : ''}`}
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-[#059669] shrink-0" />
              </a>
            </section>
          </div>
        )}

        {route === '/how-it-works' && (
          <div className="max-w-4xl mx-auto space-y-7">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                {bn ? 'EarnKoro কীভাবে কাজ করে' : 'How EarnKoro Works'}
              </h1>
              <p className="text-sm text-[#64748B]">
                {bn
                  ? 'স্বচ্ছ ও নিরাপদ উপায়ে সার্ভে ও টাস্ক করে কয়েন আয় করার ৪টি সহজ ধাপ।'
                  : 'Four straightforward steps to earn Coins and withdraw in Bangladesh.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  step: '01',
                  icon: Smartphone,
                  title: bn ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create Your Account',
                  desc: bn
                    ? 'আপনার বাংলাদেশি মোবাইল নম্বর দিয়ে অ্যাকাউন্ট খুলুন। এক ডিভাইসে একটিই অ্যাকাউন্ট অনুমোদিত।'
                    : 'Sign up with your Bangladesh mobile number. One account per device is permitted.',
                },
                {
                  step: '02',
                  icon: ClipboardList,
                  title: bn ? 'সার্ভে ও কাজ সম্পন্ন করুন' : 'Complete Surveys & Tasks',
                  desc: bn
                    ? 'TheoremReach-এর মতো পার্টনারদের সার্ভে বা অনুমোদিত টাস্ক সততার সাথে সম্পন্ন করুন।'
                    : 'Complete available third-party surveys (TheoremReach) or funded tasks honestly.',
                },
                {
                  step: '03',
                  icon: Coins,
                  title: bn ? 'কয়েন সংগ্রহ করুন' : 'Collect & Convert Coins',
                  desc: bn
                    ? 'যাচাই শেষে কয়েন আপনার ব্যালেন্সে যোগ হয়। ১০০ কয়েন = ১ টাকা হিসেবে হিসাব হয়।'
                    : 'Verified Coins are credited to your wallet at 100 Coins = 1 Taka.',
                },
                {
                  step: '04',
                  icon: Wallet,
                  title: bn ? 'উত্তোলন করুন' : 'Withdraw via Local Methods',
                  desc: bn
                    ? 'bKash, Nagad অথবা Rocket নম্বরে উত্তোলনের রিকোয়েস্ট পাঠান। ২৪–৭২ ঘণ্টায় পেমেন্ট যাচাই হয়।'
                    : 'Request payout to your bKash, Nagad, or Rocket number. Review takes 24–72 hours.',
                },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.step}
                    className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-3 shadow-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-mono text-sm font-extrabold text-[#CBD5E1]">{s.step}</span>
                    </div>
                    <h2 className="text-base font-bold text-[#0F172A]">{s.title}</h2>
                    <p className="text-xs text-[#64748B] leading-relaxed">{s.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-3">
              <h2 className="text-base font-bold text-[#0F172A]">
                {bn ? 'ন্যায্য ব্যবহার ও নিরাপত্তা নীতি' : 'Fair Use & Quality Rules'}
              </h2>
              <ul className="space-y-2 text-xs text-[#475569]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  <span>
                    {bn
                      ? 'VPN, প্রক্সি, বট বা ভুয়া অ্যাকাউন্ট সম্পূর্ণ নিষিদ্ধ।'
                      : 'No VPN, proxy, bots, or duplicate/fake accounts.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  <span>
                    {bn
                      ? 'বয়স ১৮+ হতে হবে অথবা অভিভাবকের অনুমতি থাকতে হবে।'
                      : 'Users must be 18+ or have parent/guardian permission.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  <span>
                    {bn
                      ? 'সার্ভে যাচাইয়ের মাধ্যমেই কেবল কয়েন অ্যাপ্রুভ করা হয়।'
                      : 'All Coin credits are server-verified after partner confirmation.'}
                  </span>
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="h-11 px-6 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold"
              >
                {bn ? 'লগইন / সাইনআপ' : 'Sign In to Start'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDemoTab('home');
                  setShowDemo(true);
                }}
                className="h-11 px-6 rounded-xl border border-[#CBD5E1] bg-white hover:border-[#1D4ED8] text-[#0F172A] text-sm font-bold inline-flex items-center gap-2"
              >
                <Eye className="w-4 h-4" />
                <span>View Demo</span>
              </button>
            </div>
          </div>
        )}

        {route === '/surveys' && (
          <div className="max-w-4xl mx-auto space-y-7">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                {bn ? 'সার্ভে পার্টনার ও সুযোগ' : 'Surveys'}
              </h1>
              <p className="text-sm text-[#64748B]">
                {bn
                  ? 'EarnKoro-তে সার্ভে প্রদান করে আমাদের অনুমোদিত থার্ড-পার্টি পার্টনার TheoremReach।'
                  : 'Surveys on EarnKoro are supplied by our third-party partner TheoremReach.'}
              </p>
            </div>

            <div className="rounded-3xl bg-white border border-[#E2E8F0] p-6 sm:p-8 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                    <FileCheck2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#0F172A]">TheoremReach</h2>
                    <p className="text-xs text-[#64748B]">
                      {bn ? 'থার্ড-পার্টি সার্ভে পার্টনার' : 'Third-Party Survey Provider'}
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#ECFDF5] text-[#059669] text-xs font-bold">
                  100 Coins = ৳1
                </span>
              </div>

              <p className="text-sm text-[#475569] leading-relaxed">
                {bn
                  ? 'আপনার বয়স, এলাকা ও প্রোফাইলের সাথে মিলে গেলে TheoremReach সার্ভে দেখায়। সফলভাবে শেষ করলে এবং পার্টনারের ভেরিফিকেশন পেলে কয়েন স্বয়ংক্রিয়ভাবে আপনার EarnKoro ব্যালেন্সে যোগ হয়।'
                  : 'TheoremReach matches available surveys to your profile and location. Upon verified completion, Coins are credited to your EarnKoro balance via server-to-server callback. Survey availability and disqualifications are controlled solely by TheoremReach.'}
              </p>

              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-xs text-[#475569] space-y-1.5">
                <p className="font-bold text-[#0F172A]">
                  {bn ? 'গুরুত্বপূর্ণ তথ্য:' : 'Important Notes:'}
                </p>
                <p>
                  {bn
                    ? '• লগইন করার পর Tasks → Surveys & Offers ট্যাব থেকে TheoremReach সার্ভে চালু করতে পারবেন।'
                    : '• After signing in, open Tasks → Surveys & Offers to launch TheoremReach surveys.'}
                </p>
                <p>
                  {bn
                    ? '• উত্তর অবশ্যই সৎ ও সঠিক হতে হবে। VPN ব্যবহার করলে অ্যাকাউন্ট বন্ধ হতে পারে।'
                    : '• Provide honest answers. VPN or fraudulent responses result in account suspension.'}
                </p>
                <p>
                  {bn
                    ? '• কোনো সার্ভেতে ডিসকোয়ালিফাই হলে সেটি পার্টনারের নীতিমালা অনুযায়ী হয়।'
                    : '• Survey availability and disqualifications are determined by the partner.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('/login')}
                  className="h-11 px-6 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold inline-flex items-center gap-2"
                >
                  <span>{bn ? 'সার্ভে করতে লগইন করুন' : 'Sign In for Surveys'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDemoTab('surveys');
                    setShowDemo(true);
                  }}
                  className="h-11 px-6 rounded-xl border border-[#CBD5E1] bg-white hover:border-[#1D4ED8] text-[#0F172A] text-sm font-bold inline-flex items-center gap-2"
                >
                  <Eye className="w-4 h-4" />
                  <span>View Demo</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {route === '/terms' && (
          <TermsPage
            onBack={() => onNavigate('/')}
            onNavigatePath={(path) => onNavigate(path)}
          />
        )}

        {route === '/privacy' && (
          <PrivacyPage
            onBack={() => onNavigate('/')}
            onNavigatePath={(path) => onNavigate(path)}
          />
        )}
      </main>

      <LegalFooter
        onNavigatePath={(path) => onNavigate(path)}
        summaryText="100 Coins = 1 Taka · bKash / Nagad / Rocket"
      />

      {/* Read-Only Reviewer Demo Preview Modal */}
      {showDemo && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowDemo(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl bg-[#F8FAFC] border border-[#E2E8F0] shadow-2xl overflow-hidden"
          >
            {/* Demo Banner */}
            <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 text-[#10B981] shrink-0" />
                <span className="text-xs font-bold truncate">
                  Reviewer Demo Preview (Read-Only Sample UI)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowDemo(false)}
                aria-label="Close Demo"
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Demo Tabs */}
            <div className="bg-white border-b border-[#E2E8F0] px-4 py-2 flex items-center gap-2 overflow-x-auto">
              {([
                { id: 'home', label: 'Home Balance' },
                { id: 'surveys', label: 'Surveys' },
                { id: 'wallet', label: 'Wallet' },
                { id: 'withdraw', label: 'Withdraw' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDemoTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    demoTab === t.id
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#475569] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Demo Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {demoTab === 'home' && (
                <>
                  <div className="rounded-3xl bg-gradient-to-br from-[#1D4ED8] to-[#059669] text-white p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-blue-100">Welcome back</p>
                        <h3 className="text-xl font-bold">Demo Reviewer</h3>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider">
                        Sample Only
                      </span>
                    </div>
                    <div>
                      <p className="text-xs text-blue-100">Available Balance</p>
                      <p className="text-3xl font-extrabold font-mono">12,500 Coins</p>
                      <p className="text-xs text-emerald-100 mt-0.5">Estimated value: ৳125.00 (100 Coins = ৳1)</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-white/15 p-3">
                        <p className="text-blue-100">Pending Coins</p>
                        <p className="font-mono font-bold text-base mt-0.5">500</p>
                      </div>
                      <div className="rounded-xl bg-white/15 p-3">
                        <p className="text-blue-100">Wallet BDT</p>
                        <p className="font-mono font-bold text-base mt-0.5">৳125.00</p>
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#64748B] text-center">
                    Illustrative preview data only. No real account or database record is used.
                  </p>
                </>
              )}

              {demoTab === 'surveys' && (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#0F172A]">TheoremReach Survey Wall</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[10px] font-bold">
                        Partner Integration
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      After sign-in, eligible users access TheoremReach surveys through server-verified callbacks. Credits are issued strictly on confirmed completions.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-[#0F172A]">Sample Consumer Feedback Survey</p>
                      <p className="text-[#64748B]">~8 min · Demo preview item</p>
                    </div>
                    <span className="font-mono font-bold text-[#059669]">+2,500 Coins</span>
                  </div>
                  <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-[#0F172A]">Sample Mobile Usage Study</p>
                      <p className="text-[#64748B]">~5 min · Demo preview item</p>
                    </div>
                    <span className="font-mono font-bold text-[#059669]">+1,200 Coins</span>
                  </div>
                </div>
              )}

              {demoTab === 'wallet' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 grid grid-cols-3 gap-3 text-center">
                    <div>
                      <p className="text-[#64748B]">Available</p>
                      <p className="font-mono font-bold text-sm text-[#0F172A] mt-0.5">12,500</p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Pending</p>
                      <p className="font-mono font-bold text-sm text-amber-600 mt-0.5">500</p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">BDT Value</p>
                      <p className="font-mono font-bold text-sm text-[#059669] mt-0.5">৳125.00</p>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
                    <div className="p-3.5 flex items-center justify-between">
                      <span className="font-semibold text-[#0F172A]">TheoremReach Survey Credit (Sample)</span>
                      <span className="font-mono font-bold text-[#059669]">+2,500 Coins</span>
                    </div>
                    <div className="p-3.5 flex items-center justify-between">
                      <span className="font-semibold text-[#0F172A]">Coin Conversion to BDT (Sample)</span>
                      <span className="font-mono font-bold text-[#1D4ED8]">৳100.00</span>
                    </div>
                  </div>
                </div>
              )}

              {demoTab === 'withdraw' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
                    <h4 className="font-bold text-sm text-[#0F172A]">Supported Payout Methods</h4>
                    <div className="grid grid-cols-3 gap-2 font-bold text-center">
                      <div className="rounded-xl bg-[#FDF2F8] text-pink-700 py-2.5 border border-pink-200">bKash</div>
                      <div className="rounded-xl bg-[#FFF7ED] text-orange-700 py-2.5 border border-orange-200">Nagad</div>
                      <div className="rounded-xl bg-[#F5F3FF] text-purple-700 py-2.5 border border-purple-200">Rocket</div>
                    </div>
                    <p className="text-[#64748B] leading-relaxed">
                      Conversion rate: 100 Coins = 1 Taka. Withdrawals are verified manually within 24–72 hours to prevent fraud.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Demo Footer */}
            <div className="bg-white border-t border-[#E2E8F0] px-5 py-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowDemo(false)}
                className="px-4 h-9 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#334155]"
              >
                Close Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDemo(false);
                  onNavigate('/login');
                }}
                className="px-4 h-9 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF]"
              >
                Sign In / Create Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
