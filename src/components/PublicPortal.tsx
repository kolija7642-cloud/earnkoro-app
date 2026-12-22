import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Coins,
  Eye,
  FileCheck2,
  Gift,
  Home,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import heroWalletImg from '../assets/images/earnkoro_gold_wallet_hero_1797953837741.jpg';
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
  const [heroImgFailed, setHeroImgFailed] = useState(false);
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

  const quickCategories: {
    id: string;
    label: string;
    icon: React.ElementType;
    iconWrap: string;
    iconColor: string;
    target: PublicRoute | '/login';
  }[] = [
    {
      id: 'surveys',
      label: bn ? 'সার্ভে' : 'Surveys',
      icon: ClipboardCheck,
      iconWrap: 'bg-sky-500/15',
      iconColor: 'text-sky-400',
      target: '/surveys',
    },
    {
      id: 'micro',
      label: bn ? 'মাইক্রো জব' : 'Micro Jobs',
      icon: Briefcase,
      iconWrap: 'bg-emerald-500/15',
      iconColor: 'text-emerald-400',
      target: '/login',
    },
    {
      id: 'videos',
      label: bn ? 'ভিডিও দেখুন' : 'Watch Videos',
      icon: PlayCircle,
      iconWrap: 'bg-rose-500/15',
      iconColor: 'text-rose-400',
      target: '/login',
    },
    {
      id: 'offers',
      label: bn ? 'অফার' : 'Offers',
      icon: Gift,
      iconWrap: 'bg-amber-500/15',
      iconColor: 'text-amber-400',
      target: '/surveys',
    },
  ];

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: PublicRoute) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0B0D] text-[#F5F5F5] transition-colors duration-200">
      {/* Polished 3-Zone Header */}
      <header className="sticky top-0 z-30 h-14 md:h-16 backdrop-blur-md border-b bg-[#0B0B0D]/95 border-[#26262B] transition-colors duration-200">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 lg:gap-8">
          <button
            type="button"
            onClick={onLogoTap}
            className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-lg select-none"
          >
            <EarnKoroLogo size={32} inverted />
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#A1A1AA]">
            {navLinks.map((item) => {
              const active = route === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLink(e, item.path)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-[#D4AF37]' : 'hover:text-[#F5F5F5]'
                  }`}
                >
                  {bn ? item.bnLabel : item.en}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-[#D4AF37]" />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="px-3 h-9 rounded-xl border border-[#26262B] bg-[#171719] text-[#F5F5F5] hover:border-[#D4AF37]/60 hover:text-[#D4AF37] text-xs font-semibold whitespace-nowrap transition-colors"
            >
              {bn ? 'EN' : 'বাংলা'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="px-4 h-9 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs font-bold whitespace-nowrap transition-colors"
            >
              {bn ? 'লগইন' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-28 md:pb-14">
        {route === '/' && (
          <div className="space-y-6 sm:space-y-8 ek-page-enter">
            {/* Hero Banner with 3D Wallet & Gold Coins */}
            <section className="relative overflow-hidden rounded-3xl bg-[#0B0B0D] border border-[#26262B] shadow-[0_20px_50px_-24px_rgba(212,175,55,0.22)]">
              <div className="absolute inset-0">
                {!heroImgFailed ? (
                  <img
                    src={heroWalletImg}
                    alt="Black leather wallet with gold coins"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover object-right sm:object-[78%_50%]"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#171719] via-[#0B0B0D] to-[#231B08] flex items-center justify-end pr-8 sm:pr-14">
                    <Wallet className="w-24 h-24 text-[#D4AF37]/30" strokeWidth={1.3} />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0D] via-[#0B0B0D]/92 to-[#0B0B0D]/25 sm:via-[#0B0B0D]/80 sm:to-transparent" />
              </div>

              <div className="relative z-10 px-6 py-9 sm:px-10 sm:py-12 lg:py-16 max-w-xl space-y-4">
                <p className="text-xs font-semibold tracking-wide text-[#E8C158]">
                  {bn ? 'বাংলাদেশের রিওয়ার্ড প্ল্যাটফর্ম' : 'Rewards Platform for Bangladesh'}
                </p>
                <h1 className="text-3xl sm:text-5xl font-extrabold text-[#F5F5F5] tracking-tight leading-[1.12] [text-wrap:balance]">
                  {bn
                    ? 'সম্পন্ন কাজ থেকে সরাসরি আয় করুন'
                    : 'Turn Completed Tasks Into Real Rewards'}
                </h1>
                <p className="text-sm sm:text-base text-[#D4D4D8] leading-relaxed max-w-md">
                  {bn
                    ? 'সার্ভে, মাইক্রো জব ও ভিডিও সম্পন্ন করে কয়েন অর্জন করুন এবং bKash, Nagad বা Rocket-এ উত্তোলন করুন।'
                    : 'Complete verified surveys, micro jobs, and videos, then withdraw directly to bKash, Nagad, or Rocket.'}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('/login')}
                    className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-sm font-bold whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C158] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0D]"
                  >
                    <span>{bn ? 'কাজ দেখুন' : 'Explore Tasks'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDemoTab('home');
                      setShowDemo(true);
                    }}
                    className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#171719]/90 hover:bg-[#1E1E22] border border-[#32323A] hover:border-[#D4AF37]/50 text-[#F5F5F5] text-sm font-semibold whitespace-nowrap transition-colors"
                  >
                    <Eye className="w-4 h-4 text-[#E8C158]" />
                    <span>View Demo</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Compact Colorful Category Icons */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              {quickCategories.map((cat) => {
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onNavigate(cat.target)}
                    className="group min-h-[76px] rounded-2xl bg-[#171719] hover:bg-[#1E1E22] border border-[#26262B] hover:border-[#D4AF37]/45 px-4 py-3.5 flex items-center gap-3 text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                  >
                    <span
                      className={`w-10 h-10 rounded-xl ${cat.iconWrap} ${cat.iconColor} flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105`}
                    >
                      <Icon className="w-5 h-5" strokeWidth={2} />
                    </span>
                    <span className="text-sm font-semibold text-[#F5F5F5] truncate">
                      {cat.label}
                    </span>
                  </button>
                );
              })}
            </section>

            {/* Wallet & Payout Section (No Fake Balances) */}
            <section className="rounded-3xl bg-[#171719] border border-[#26262B] p-6 sm:p-7 shadow-[0_12px_36px_-20px_rgba(0,0,0,0.8)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="space-y-1.5 min-w-0">
                  <p className="text-xs font-medium text-[#A1A1AA]">
                    {bn ? 'আপনার ওয়ালেট ব্যালেন্স' : 'Your Wallet Balance'}
                  </p>
                  <p className="text-xl sm:text-2xl font-bold text-[#F5F5F5] tracking-tight">
                    {bn ? 'আসল ব্যালেন্স দেখতে লগইন করুন' : 'Sign in to view your live balance'}
                  </p>
                  <p className="text-xs text-[#A1A1AA] tabular-nums">
                    100 Coins = ৳1 · bKash / Nagad / Rocket
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('/login')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-sm font-bold whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C158]"
                >
                  <span>{bn ? 'উত্তোলন' : 'Withdraw'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </section>

            {/* Clean Overview Cards */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <a
                href="/how-it-works"
                onClick={(e) => handleLink(e, '/how-it-works')}
                className="group rounded-2xl bg-[#171719] hover:bg-[#1E1E22] border border-[#26262B] hover:border-[#D4AF37]/45 p-6 flex items-center justify-between gap-4 transition-all duration-150"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-[#D4AF37]/12 text-[#E8C158] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </span>
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-[#F5F5F5] group-hover:text-[#F3D174] transition-colors">
                      {bn ? 'কীভাবে কাজ করে' : 'How it Works'}
                    </h2>
                    <p className="text-xs text-[#A1A1AA]">
                      {bn
                        ? '৪টি সহজ ধাপে আয় ও উত্তোলনের নিয়ম দেখুন'
                        : 'Four simple steps from signup to local payout.'}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-[#D4AF37] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
              </a>

              <a
                href="/surveys"
                onClick={(e) => handleLink(e, '/surveys')}
                className="group rounded-2xl bg-[#171719] hover:bg-[#1E1E22] border border-[#26262B] hover:border-[#D4AF37]/45 p-6 flex items-center justify-between gap-4 transition-all duration-150"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                    <ClipboardList className="w-5 h-5" />
                  </span>
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-[#F5F5F5] group-hover:text-[#F3D174] transition-colors">
                      {bn ? 'সার্ভে পার্টনার' : 'Partner Surveys'}
                    </h2>
                    <p className="text-xs text-[#A1A1AA] tabular-nums">
                      {bn
                        ? 'অনুমোদিত সার্ভে ও অফারের বিস্তারিত দেখুন'
                        : activeTaskCount > 0
                          ? `Approved partners · ${activeTaskCount} active tasks`
                          : 'View approved survey partners and guidelines.'}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-[#D4AF37] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
              </a>
            </section>
          </div>
        )}

        {route === '/how-it-works' && (
          <div className="max-w-4xl mx-auto space-y-7 ek-page-enter">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F5F5F5] tracking-tight">
                {bn ? 'EarnKoro কীভাবে কাজ করে' : 'How EarnKoro Works'}
              </h1>
              <p className="text-sm text-[#A1A1AA]">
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
                    ? 'TheoremReach-সহ অনুমোদিত পার্টনারদের সার্ভে বা ভেরিফায়েড কাজ সততার সাথে সম্পন্ন করুন।'
                    : 'Complete available third-party surveys or funded micro tasks honestly.',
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
                    className="rounded-2xl bg-[#171719] border border-[#D4AF37]/20 p-6 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/12 text-[#E8C158] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-mono text-sm font-extrabold text-[#3F3F46]">{s.step}</span>
                    </div>
                    <h2 className="text-base font-bold text-[#F5F5F5]">{s.title}</h2>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">{s.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl bg-[#171719] border border-[#26262B] p-6 space-y-3">
              <h2 className="text-base font-bold text-[#F5F5F5]">
                {bn ? 'ন্যায্য ব্যবহার ও নিরাপত্তা নীতি' : 'Fair Use & Quality Rules'}
              </h2>
              <ul className="space-y-2 text-xs text-[#D4D4D8]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#E8C158] shrink-0 mt-0.5" />
                  <span>
                    {bn
                      ? 'VPN, প্রক্সি, বট বা ভুয়া অ্যাকাউন্ট সম্পূর্ণ নিষিদ্ধ।'
                      : 'No VPN, proxy, bots, or duplicate/fake accounts.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#E8C158] shrink-0 mt-0.5" />
                  <span>
                    {bn
                      ? 'বয়স ১৮+ হতে হবে অথবা অভিভাবকের অনুমতি থাকতে হবে।'
                      : 'Users must be 18+ or have parent/guardian permission.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#E8C158] shrink-0 mt-0.5" />
                  <span>
                    {bn
                      ? 'সার্ভে যাচাইয়ের মাধ্যমেই কেবল কয়েন অ্যাপ্রুভ করা হয়।'
                      : 'All Coin credits are verified after partner confirmation.'}
                  </span>
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="h-11 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-sm font-bold transition-colors"
              >
                {bn ? 'লগইন / সাইনআপ' : 'Sign In to Start'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDemoTab('home');
                  setShowDemo(true);
                }}
                className="h-11 px-6 rounded-xl border border-[#26262B] bg-[#171719] hover:border-[#D4AF37]/50 text-[#F5F5F5] text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <Eye className="w-4 h-4 text-[#E8C158]" />
                <span>View Demo</span>
              </button>
            </div>
          </div>
        )}

        {route === '/surveys' && (
          <div className="max-w-4xl mx-auto space-y-7 ek-page-enter">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F5F5F5] tracking-tight">
                {bn ? 'সার্ভে পার্টনার ও সুযোগ' : 'Surveys'}
              </h1>
              <p className="text-sm text-[#A1A1AA]">
                {bn
                  ? 'EarnKoro-তে সার্ভে প্রদান করে আমাদের অনুমোদিত থার্ড-পার্টি পার্টনাররা।'
                  : 'Surveys on EarnKoro are supplied by approved third-party survey partners.'}
              </p>
            </div>

            <div className="rounded-3xl bg-[#171719] border border-[#D4AF37]/20 p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/12 text-[#E8C158] flex items-center justify-center">
                    <FileCheck2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#F5F5F5]">TheoremReach</h2>
                    <p className="text-xs text-[#A1A1AA]">
                      {bn ? 'থার্ড-পার্টি সার্ভে পার্টনার' : 'Third-Party Survey Provider'}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold font-mono text-[#E8C158]">
                  100 Coins = ৳1
                </span>
              </div>

              <p className="text-sm text-[#D4D4D8] leading-relaxed">
                {bn
                  ? 'আপনার বয়স, এলাকা ও প্রোফাইলের সাথে মিলে গেলে অনুমোদিত পার্টনাররা সার্ভে দেখায়। সফলভাবে শেষ করলে যাচাই শেষে কয়েন স্বয়ংক্রিয়ভাবে আপনার EarnKoro ব্যালেন্সে যোগ হয়।'
                  : 'Approved partners match available surveys to your profile and location. Upon verified completion, Coins are credited directly to your EarnKoro balance.'}
              </p>

              <div className="rounded-2xl bg-[#0B0B0D] border border-[#26262B] p-4 text-xs text-[#A1A1AA] space-y-1.5">
                <p className="font-bold text-[#F5F5F5]">
                  {bn ? 'গুরুত্বপূর্ণ তথ্য:' : 'Important Notes:'}
                </p>
                <p>
                  {bn
                    ? '• লগইন করার পর Tasks → Surveys & Offers ট্যাব থেকে সার্ভে চালু করতে পারবেন।'
                    : '• After signing in, open Tasks → Surveys & Offers to launch available surveys.'}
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
                  className="h-11 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-sm font-bold inline-flex items-center gap-2 transition-colors"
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
                  className="h-11 px-6 rounded-xl border border-[#26262B] bg-[#171719] hover:border-[#D4AF37]/50 text-[#F5F5F5] text-sm font-bold inline-flex items-center gap-2 transition-colors"
                >
                  <Eye className="w-4 h-4 text-[#E8C158]" />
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

      <div className="pb-16 md:pb-0">
        <LegalFooter
          onNavigatePath={(path) => onNavigate(path)}
          summaryText="100 Coins = 1 Taka · bKash / Nagad / Rocket"
          dark
        />
      </div>

      {/* Clean Mobile Bottom Navigation with active item highlighted in gold */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#0B0B0D]/95 backdrop-blur-md border-t border-[#26262B] pb-safe">
        <div className="grid grid-cols-4 h-full items-center">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className={`flex flex-col items-center justify-center h-full gap-0.5 min-w-[44px] transition-colors ${
              route === '/' ? 'text-[#D4AF37]' : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
            }`}
          >
            <Home className="w-5 h-5" strokeWidth={route === '/' ? 2.4 : 1.9} />
            <span className="text-[10px] font-semibold">{bn ? 'হোম' : 'Home'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/surveys')}
            className={`flex flex-col items-center justify-center h-full gap-0.5 min-w-[44px] transition-colors ${
              route === '/surveys' ? 'text-[#D4AF37]' : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
            }`}
          >
            <ClipboardList className="w-5 h-5" strokeWidth={route === '/surveys' ? 2.4 : 1.9} />
            <span className="text-[10px] font-semibold">{bn ? 'সার্ভে' : 'Surveys'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/how-it-works')}
            className={`flex flex-col items-center justify-center h-full gap-0.5 min-w-[44px] transition-colors ${
              route === '/how-it-works' ? 'text-[#D4AF37]' : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
            }`}
          >
            <ShieldCheck className="w-5 h-5" strokeWidth={route === '/how-it-works' ? 2.4 : 1.9} />
            <span className="text-[10px] font-semibold">{bn ? 'নিয়ম' : 'Guide'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="flex flex-col items-center justify-center h-full gap-0.5 min-w-[44px] text-[#A1A1AA] hover:text-[#F5F5F5] transition-colors"
          >
            <Wallet className="w-5 h-5" strokeWidth={1.9} />
            <span className="text-[10px] font-semibold">{bn ? 'লগইন' : 'Sign In'}</span>
          </button>
        </div>
      </nav>

      {/* Read-Only Reviewer Demo Preview Modal */}
      {showDemo && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowDemo(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl bg-[#171719] border border-[#D4AF37]/25 shadow-2xl overflow-hidden"
          >
            {/* Demo Banner */}
            <div className="bg-[#0B0B0D] text-[#F5F5F5] px-5 py-3.5 border-b border-[#26262B] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 text-[#E8C158] shrink-0" />
                <span className="text-xs font-bold truncate">
                  Reviewer Demo Preview (Read-Only Sample UI)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowDemo(false)}
                aria-label="Close Demo"
                className="w-9 h-9 rounded-xl hover:bg-[#1E1E22] flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F5] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Demo Tabs */}
            <div className="bg-[#0B0B0D] border-b border-[#26262B] px-4 py-2.5 flex items-center gap-1.5 overflow-x-auto">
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
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                    demoTab === t.id
                      ? 'bg-[#D4AF37] text-[#0B0B0D]'
                      : 'text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22]'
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
                  <div className="rounded-3xl bg-gradient-to-br from-[#1E1E22] via-[#171719] to-[#241C09] border border-[#D4AF37]/30 text-[#F5F5F5] p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#E8C158]">Welcome back</p>
                        <h3 className="text-xl font-bold">Demo Reviewer</h3>
                      </div>
                      <span className="text-[11px] font-semibold text-[#A1A1AA]">
                        Sample Only
                      </span>
                    </div>
                    <div>
                      <p className="text-xs text-[#A1A1AA]">Available Balance</p>
                      <p className="text-3xl font-extrabold font-mono text-[#F5F5F5] tabular-nums">12,500 Coins</p>
                      <p className="text-xs text-[#E8C158] mt-0.5 tabular-nums">Estimated value: ৳125.00 (100 Coins = ৳1)</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-[#0B0B0D]/70 border border-[#26262B] p-3">
                        <p className="text-[#A1A1AA]">Pending Coins</p>
                        <p className="font-mono font-bold text-base text-[#F5F5F5] mt-0.5 tabular-nums">500</p>
                      </div>
                      <div className="rounded-xl bg-[#0B0B0D]/70 border border-[#26262B] p-3">
                        <p className="text-[#A1A1AA]">Wallet BDT</p>
                        <p className="font-mono font-bold text-base text-[#E8C158] mt-0.5 tabular-nums">৳125.00</p>
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#71717A] text-center">
                    Illustrative preview data only. No real account or database record is used.
                  </p>
                </>
              )}

              {demoTab === 'surveys' && (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-[#0B0B0D] border border-[#26262B] p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#F5F5F5]">Partner Survey Wall</span>
                      <span className="text-[11px] font-semibold text-[#E8C158]">
                        Sample Preview
                      </span>
                    </div>
                    <p className="text-xs text-[#A1A1AA]">
                      After sign-in, eligible users access approved partner surveys. Credits are issued strictly on confirmed completions.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#0B0B0D] border border-[#D4AF37]/20 p-4 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-[#F5F5F5]">Sample Consumer Feedback Survey</p>
                      <p className="text-[#A1A1AA]">~8 min · Demo preview item</p>
                    </div>
                    <span className="font-mono font-bold text-[#E8C158] tabular-nums">+2,500 Coins</span>
                  </div>
                  <div className="rounded-2xl bg-[#0B0B0D] border border-[#D4AF37]/20 p-4 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-[#F5F5F5]">Sample Mobile Usage Study</p>
                      <p className="text-[#A1A1AA]">~5 min · Demo preview item</p>
                    </div>
                    <span className="font-mono font-bold text-[#E8C158] tabular-nums">+1,200 Coins</span>
                  </div>
                </div>
              )}

              {demoTab === 'wallet' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-2xl bg-[#0B0B0D] border border-[#26262B] p-4 grid grid-cols-3 gap-3 text-center">
                    <div>
                      <p className="text-[#A1A1AA]">Available</p>
                      <p className="font-mono font-bold text-sm text-[#F5F5F5] mt-0.5 tabular-nums">12,500</p>
                    </div>
                    <div>
                      <p className="text-[#A1A1AA]">Pending</p>
                      <p className="font-mono font-bold text-sm text-amber-400 mt-0.5 tabular-nums">500</p>
                    </div>
                    <div>
                      <p className="text-[#A1A1AA]">BDT Value</p>
                      <p className="font-mono font-bold text-sm text-[#E8C158] mt-0.5 tabular-nums">৳125.00</p>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#0B0B0D] border border-[#26262B] divide-y divide-[#26262B]">
                    <div className="p-3.5 flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F5F5F5]">Survey Credit (Sample)</span>
                      <span className="font-mono font-bold text-[#E8C158] tabular-nums">+2,500 Coins</span>
                    </div>
                    <div className="p-3.5 flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F5F5F5]">Coin Conversion to BDT (Sample)</span>
                      <span className="font-mono font-bold text-emerald-400 tabular-nums">৳100.00</span>
                    </div>
                  </div>
                </div>
              )}

              {demoTab === 'withdraw' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-2xl bg-[#0B0B0D] border border-[#26262B] p-4 space-y-3">
                    <h4 className="font-bold text-sm text-[#F5F5F5]">Supported Payout Methods</h4>
                    <div className="grid grid-cols-3 gap-2 font-bold text-center">
                      <div className="rounded-xl bg-pink-500/12 text-pink-300 py-2.5 border border-pink-500/25">bKash</div>
                      <div className="rounded-xl bg-orange-500/12 text-orange-300 py-2.5 border border-orange-500/25">Nagad</div>
                      <div className="rounded-xl bg-purple-500/12 text-purple-300 py-2.5 border border-purple-500/25">Rocket</div>
                    </div>
                    <p className="text-[#A1A1AA] leading-relaxed">
                      Conversion rate: 100 Coins = 1 Taka. Withdrawals are verified manually within 24–72 hours to prevent fraud.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Demo Footer */}
            <div className="bg-[#0B0B0D] border-t border-[#26262B] px-5 py-3.5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowDemo(false)}
                className="px-4 h-9 rounded-xl border border-[#26262B] text-xs font-semibold text-[#D4D4D8] hover:text-[#F5F5F5] hover:bg-[#1E1E22] transition-colors"
              >
                Close Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDemo(false);
                  onNavigate('/login');
                }}
                className="px-4 h-9 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs font-bold transition-colors"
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
