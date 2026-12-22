import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  ClipboardCheck,
  Gift,
  PlayCircle,
  Wallet,
  X,
} from 'lucide-react';
import heroWalletImg from '../../assets/images/earnkoro_gold_wallet_hero_1797953837741.jpg';
import type {
  LiveStreamItem,
  NotificationItem,
  PublicSettings,
  ServerUser,
  TaskItem,
  TransactionItem,
  WithdrawalWindowInfo,
} from '../../lib/api';
import { categoryLabel, formatBdt, formatDateTime, formatPts, type Lang } from '../../lib/i18n';

export type AppPage =
  | 'home'
  | 'tasks'
  | 'wallet'
  | 'convert'
  | 'withdraw'
  | 'notices'
  | 'messages'
  | 'profile'
  | 'adda'
  | 'legal'
  | 'terms'
  | 'privacy';

interface HomePageProps {
  user: ServerUser;
  lang: Lang;
  onToggleLang: () => void;
  settings: PublicSettings;
  withdrawalWindow: WithdrawalWindowInfo;
  availableCategories: { category: string; count: number }[];
  featuredTasks: TaskItem[];
  recentTransactions: TransactionItem[];
  notifications: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (page: AppPage, opts?: { taskTab?: 'micro' | 'partners' | 'videos'; category?: string }) => void;
  onMarkNotificationsRead: () => Promise<void>;
  onOpenDownload: () => void;
  unreadMessagesCount: number;
  liveStreams: LiveStreamItem[];
  liveConfigured: boolean;
  canGoLive: boolean;
  feedRefreshTick: number;
  onOpenLive: (stream: LiveStreamItem) => void;
  onOpenStartLive: () => void;
  onOpenProfile: (uid: string) => void;
  onToast: (msg: string) => void;
  notifOpen?: boolean;
  onCloseNotif?: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  user,
  lang,
  settings,
  featuredTasks,
  notifications,
  loading,
  error,
  onRetry,
  onNavigate,
  notifOpen = false,
  onCloseNotif,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const bn = lang === 'bn';
  const rate = Math.max(1, settings.conversionPointsPer10Bdt || 100);
  const pointsValueBdt = (user.availablePoints / rate) * 10;

  const quickCategories: {
    id: string;
    label: string;
    icon: React.ElementType;
    iconWrap: string;
    iconColor: string;
    onClick: () => void;
  }[] = [
    {
      id: 'surveys',
      label: bn ? 'সার্ভে' : 'Surveys',
      icon: ClipboardCheck,
      iconWrap: 'bg-sky-500/15',
      iconColor: 'text-sky-400',
      onClick: () => onNavigate('tasks', { taskTab: 'partners' }),
    },
    {
      id: 'micro',
      label: bn ? 'মাইক্রো জব' : 'Micro Jobs',
      icon: Briefcase,
      iconWrap: 'bg-emerald-500/15',
      iconColor: 'text-emerald-400',
      onClick: () => onNavigate('tasks', { taskTab: 'micro' }),
    },
    {
      id: 'videos',
      label: bn ? 'ভিডিও দেখুন' : 'Watch Videos',
      icon: PlayCircle,
      iconWrap: 'bg-rose-500/15',
      iconColor: 'text-rose-400',
      onClick: () => onNavigate('tasks', { taskTab: 'videos' }),
    },
    {
      id: 'offers',
      label: bn ? 'অফার' : 'Offers',
      icon: Gift,
      iconWrap: 'bg-amber-500/15',
      iconColor: 'text-amber-400',
      onClick: () => onNavigate('tasks', { taskTab: 'partners' }),
    },
  ];

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-52 sm:h-64 bg-[#171719] rounded-3xl border border-[#26262B]" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="h-20 bg-[#171719] rounded-2xl border border-[#26262B]" />
          <div className="h-20 bg-[#171719] rounded-2xl border border-[#26262B]" />
          <div className="h-20 bg-[#171719] rounded-2xl border border-[#26262B]" />
          <div className="h-20 bg-[#171719] rounded-2xl border border-[#26262B]" />
        </div>
        <div className="h-36 bg-[#171719] rounded-3xl border border-[#26262B]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-[#171719] rounded-3xl border border-[#26262B] p-8 text-center space-y-4">
        <p className="text-sm font-semibold text-rose-400">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="px-6 h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-sm font-bold transition-colors"
        >
          {bn ? 'আবার চেষ্টা করুন' : 'Retry'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-7 ek-page-enter">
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

        <div className="relative z-10 px-6 py-8 sm:px-10 sm:py-12 lg:py-14 max-w-xl space-y-4">
          <p className="text-xs font-semibold tracking-wide text-[#E8C158]">
            {bn ? `স্বাগতম, ${user.name}` : `Welcome back, ${user.name}`}
          </p>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-[#F5F5F5] tracking-tight leading-[1.15] [text-wrap:balance]">
            {bn ? 'সম্পন্ন কাজ থেকে সরাসরি আয় করুন' : 'Turn Completed Tasks Into Real Rewards'}
          </h1>
          <p className="text-sm text-[#D4D4D8] leading-relaxed max-w-md">
            {bn
              ? 'সার্ভে, মাইক্রো জব ও ভিডিও সম্পন্ন করে ব্যালেন্স বাড়ান এবং সহজে উত্তোলন করুন।'
              : 'Complete verified surveys, micro jobs, and videos, then withdraw directly to your wallet.'}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => onNavigate('tasks', { taskTab: 'micro' })}
              className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-sm font-bold whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C158] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0D]"
            >
              <span>{bn ? 'কাজ দেখুন' : 'Explore Tasks'}</span>
              <ArrowRight className="w-4 h-4" />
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
              onClick={cat.onClick}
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

      {/* Real Wallet Balance Card */}
      <section className="rounded-3xl bg-[#171719] border border-[#26262B] p-6 sm:p-7 shadow-[0_12px_36px_-20px_rgba(0,0,0,0.8)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs font-medium text-[#A1A1AA]">
              {bn ? 'উপলব্ধ ওয়ালেট ব্যালেন্স' : 'Available Wallet Balance'}
            </p>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums text-[#F5F5F5] tracking-tight">
                {formatBdt(user.availableBdt)}
              </span>
              <span className="text-xs sm:text-sm font-semibold font-mono tabular-nums text-[#E8C158]">
                {user.availablePoints.toLocaleString('en-US')} {bn ? 'পয়েন্ট' : 'pts'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#A1A1AA] pt-0.5 tabular-nums">
              <span>
                {bn ? 'আজকের আয়' : 'Today'}: {formatBdt(user.todayEarningsBdt)}
              </span>
              <span aria-hidden="true" className="text-[#3F3F46]">·</span>
              <span>
                {bn ? 'পেন্ডিং' : 'Pending'}: {formatPts(user.pendingPoints)}
              </span>
              {user.availablePoints > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#3F3F46]">·</span>
                  <span>
                    ≈ {formatBdt(pointsValueBdt)}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('withdraw')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-sm font-bold whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C158]"
            >
              <span>{bn ? 'উত্তোলন' : 'Withdraw'}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Available Tasks */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3 px-0.5">
          <h2 className="text-lg font-bold text-[#F5F5F5] tracking-tight">
            {bn ? 'উপলব্ধ কাজ' : 'Available Tasks'}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('tasks', { taskTab: 'micro' })}
            className="text-xs font-semibold text-[#E8C158] hover:text-[#F3D174] inline-flex items-center gap-1 whitespace-nowrap transition-colors min-h-[36px]"
          >
            <span>{bn ? 'সব কাজ দেখুন' : 'View All'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {featuredTasks.length === 0 ? (
          <div className="rounded-3xl bg-[#171719] border border-[#26262B] p-7 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#F5F5F5]">
                {bn ? 'এই মুহূর্তে কোনো নতুন কাজ নেই' : 'No published tasks right now'}
              </h3>
              <p className="text-xs text-[#A1A1AA]">
                {bn
                  ? 'লাইভ সার্ভে ও অফার দেখতে Tasks পেজে যান।'
                  : 'Open Tasks to check live partner surveys and offers.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks', { taskTab: 'partners' })}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#1E1E22] hover:bg-[#27272F] border border-[#32323A] text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{bn ? 'সার্ভে দেখুন' : 'Browse Surveys'}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#E8C158]" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() =>
                  onNavigate('tasks', {
                    taskTab: task.category === 'watch_videos' ? 'videos' : 'micro',
                    category: task.category === 'watch_videos' ? undefined : task.category,
                  })
                }
                className="group rounded-2xl bg-[#171719] hover:bg-[#1E1E22] border border-[#26262B] hover:border-[#D4AF37]/45 p-5 flex flex-col justify-between gap-4 text-left transition-all duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
              >
                <div className="space-y-1.5">
                  <p className="text-xs text-[#A1A1AA]">
                    {categoryLabel(task.category, lang)} · {task.estimatedMinutes} min
                  </p>
                  <h3 className="text-sm font-bold text-[#F5F5F5] leading-snug line-clamp-2 group-hover:text-[#F3D174] transition-colors">
                    {bn ? task.titleBn || task.title : task.title}
                  </h3>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#26262B]">
                  <span className="font-mono font-bold text-sm text-[#E8C158] tabular-nums">
                    +{formatPts(task.rewardPoints)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D4D4D8] group-hover:text-[#F5F5F5] transition-colors">
                    {bn ? 'শুরু করুন' : 'Start'}
                    <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37] transition-transform duration-150 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Notifications Drawer */}
      {notifOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => onCloseNotif?.()}
        >
          <div
            className="w-full sm:max-w-md bg-[#171719] rounded-t-3xl sm:rounded-3xl border border-[#26262B] max-h-[75vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#26262B]">
              <h3 className="text-base font-bold text-[#F5F5F5]">
                {bn ? 'নোটিফিকেশন' : 'Notifications'}
              </h3>
              <button
                type="button"
                onClick={() => onCloseNotif?.()}
                aria-label="Close"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22] transition-colors"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 divide-y divide-[#26262B]">
              {notifications.length === 0 ? (
                <p className="text-xs text-[#A1A1AA] text-center py-8">
                  {bn ? 'কোনো নোটিফিকেশন নেই।' : 'No notifications yet.'}
                </p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <p className="text-sm font-semibold text-[#F5F5F5]">{n.title}</p>
                    <p className="text-xs text-[#D4D4D8] leading-relaxed">{n.body}</p>
                    <p className="text-[11px] text-[#71717A]">{formatDateTime(n.createdAt, lang)}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
