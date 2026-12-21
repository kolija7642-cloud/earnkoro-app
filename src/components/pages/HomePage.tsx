import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  ClipboardList,
  Download,
  MessageCircle,
  X,
} from 'lucide-react';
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
}

export const HomePage: React.FC<HomePageProps> = ({
  user,
  lang,
  onToggleLang,
  settings,
  withdrawalWindow,
  featuredTasks,
  notifications,
  unreadCount,
  loading,
  error,
  onRetry,
  onNavigate,
  onMarkNotificationsRead,
  onOpenDownload,
  unreadMessagesCount,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);

  const bn = lang === 'bn';
  const rate = Math.max(1, settings.conversionPointsPer10Bdt || 100);
  const estimatedBdt = (user.availablePoints / rate) * 10;
  const pendingBdtEst = (user.pendingPoints / rate) * 10;
  const initials = (user.name || 'EK')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const openNotifications = async () => {
    setNotifOpen(true);
    if (unreadCount > 0) {
      await onMarkNotificationsRead();
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-16 bg-white rounded-2xl border border-[#E2E8F0]" />
        <div className="h-44 bg-white rounded-3xl border border-[#E2E8F0]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-24 bg-white rounded-2xl border border-[#E2E8F0]" />
          <div className="h-24 bg-white rounded-2xl border border-[#E2E8F0]" />
          <div className="h-24 bg-white rounded-2xl border border-[#E2E8F0]" />
          <div className="h-24 bg-white rounded-2xl border border-[#E2E8F0]" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-3xl border border-[#E2E8F0] p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-700">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF]"
        >
          {bn ? 'আবার চেষ্টা করুন' : 'Retry'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-7 ek-page-enter">
      {/* Welcome Header */}
      <section className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="w-11 h-11 rounded-2xl bg-[#1D4ED8] text-white font-bold text-sm flex items-center justify-center shrink-0 hover:bg-[#1E40AF] transition-colors overflow-hidden"
            aria-label={bn ? 'প্রোফাইল' : 'Profile'}
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              initials
            )}
          </button>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B]">
              {bn ? 'স্বাগতম' : 'Welcome back'}
            </p>
            <h1 className="text-lg sm:text-xl font-bold text-[#0F172A] truncate">
              {user.name}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#334155] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            {bn ? 'EN' : 'বাংলা'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('messages')}
            aria-label={bn ? 'মেসেজ' : 'Messages'}
            title={bn ? 'মেসেজ' : 'Messages'}
            className="relative w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-center text-[#334155] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
          >
            <MessageCircle className="w-4.5 h-4.5" />
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1D4ED8] text-white text-[10px] font-bold flex items-center justify-center font-mono">
                {unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={openNotifications}
            aria-label={bn ? 'নোটিফিকেশন' : 'Notifications'}
            className="relative w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-center text-[#334155] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
          >
            <Bell className="w-4.5 h-4.5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#059669] text-white text-[10px] font-bold flex items-center justify-center font-mono">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenDownload}
            aria-label="App Download"
            title="App Download"
            className="w-8 h-8 rounded-full bg-[#059669] hover:bg-[#047857] active:scale-95 text-white flex items-center justify-center shrink-0 transition-all shadow-sm"
          >
            <Download className="w-4 h-4 text-white" strokeWidth={2.25} />
          </button>
        </div>
      </section>

      {/* Primary Balance Card */}
      <section className="rounded-3xl bg-gradient-to-br from-[#0F2C59] via-[#1D4ED8] to-[#065F46] text-white p-6 sm:p-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2">
            <p className="text-xs font-medium text-blue-100">
              {bn ? 'উপলব্ধ পয়েন্ট ব্যালেন্স' : 'Available Points Balance'}
            </p>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-4xl sm:text-5xl font-extrabold font-mono tabular-nums tracking-tight">
                {user.availablePoints.toLocaleString('en-US')}
              </span>
              <span className="text-sm font-medium text-emerald-200">
                {bn ? 'পয়েন্ট' : 'pts'}
              </span>
              <span className="text-sm text-white/75">·</span>
              <span className="text-lg font-bold font-mono tabular-nums text-emerald-200">
                ≈ {formatBdt(estimatedBdt)}
              </span>
            </div>
            <p className="text-xs text-blue-100/90">
              {settings.conversionPointsPer10Bdt} {bn ? 'পয়েন্ট = ১০ টাকা' : 'points = 10 BDT'}
              {' · '}
              {bn
                ? `পেন্ডিং: ${user.pendingPoints.toLocaleString('en-US')} পয়েন্ট (≈ ${formatBdt(pendingBdtEst)})`
                : `Pending: ${user.pendingPoints.toLocaleString('en-US')} pts (≈ ${formatBdt(pendingBdtEst)})`}
            </p>
          </div>

          <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('withdraw')}
              className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-[#059669] text-white text-sm font-semibold hover:bg-[#047857] transition-colors"
            >
              {bn ? 'উত্তোলন' : 'Withdraw'}
            </button>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-[11px] text-blue-100/80">{bn ? 'আজকের আয়' : "Today's Earnings"}</p>
            <p className="font-mono font-bold tabular-nums mt-0.5">{formatBdt(user.todayEarningsBdt)}</p>
          </div>
          <div>
            <p className="text-[11px] text-blue-100/80">{bn ? 'পেন্ডিং পয়েন্ট' : 'Pending Points'}</p>
            <p className="font-mono font-bold tabular-nums mt-0.5">{formatPts(user.pendingPoints)}</p>
          </div>
          <div>
            <p className="text-[11px] text-blue-100/80">{bn ? 'উপলব্ধ টাকা' : 'Available BDT'}</p>
            <p className="font-mono font-bold tabular-nums mt-0.5">{formatBdt(user.availableBdt)}</p>
          </div>
          <div>
            <p className="text-[11px] text-blue-100/80">{bn ? 'উত্তোলন উইন্ডো' : 'Withdrawal Window'}</p>
            <p className="font-semibold text-xs mt-1 text-emerald-200">
              {withdrawalWindow.isOpen
                ? bn
                  ? 'এখন খোলা আছে'
                  : 'Open now'
                : bn
                  ? `${withdrawalWindow.startDay}–${withdrawalWindow.endDay} তারিখ`
                  : `${withdrawalWindow.startDay}th–${withdrawalWindow.endDay}th BST`}
            </p>
          </div>
        </div>
      </section>

      {/* My Tasks */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] p-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#0F172A]">
              {bn ? 'আমার কাজ' : 'My Tasks'}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 truncate">
              {bn ? 'মাইক্রো জব, সার্ভে ও ভিডিও টাস্ক দেখুন' : 'View micro jobs, surveys, and video tasks'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('tasks', { taskTab: 'micro' })}
          className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          {bn ? 'কাজ দেখুন' : 'Open Tasks'}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* Featured Tasks */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0F172A]">
            {bn ? 'নির্বাচিত কাজ' : 'Featured Tasks'}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('tasks', { taskTab: 'micro' })}
            className="text-xs font-semibold text-[#1D4ED8] inline-flex items-center gap-1 hover:underline"
          >
            {bn ? 'টাস্ক পেজ' : 'Tasks'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {featuredTasks.length === 0 ? (
          <div className="py-6" />
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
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
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC] -mx-2 px-2 rounded-xl transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A] truncate">
                    {bn ? task.titleBn || task.title : task.title}
                  </p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {categoryLabel(task.category, lang)} · {task.estimatedMinutes} min
                  </p>
                </div>
                <span className="font-mono font-bold text-sm text-[#059669] tabular-nums whitespace-nowrap shrink-0">
                  +{formatPts(task.rewardPoints)}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Notifications Drawer */}
      {notifOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setNotifOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#E2E8F0] max-h-[75vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#F1F5F9]">
              <h3 className="text-base font-bold text-[#0F172A]">
                {bn ? 'নোটিফিকেশন' : 'Notifications'}
              </h3>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                aria-label="Close"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 divide-y divide-[#F1F5F9]">
              {notifications.length === 0 ? (
                <p className="text-xs text-[#64748B] text-center py-8">
                  {bn ? 'কোনো নোটিফিকেশন নেই।' : 'No notifications yet.'}
                </p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <p className="text-sm font-semibold text-[#0F172A]">{n.title}</p>
                    <p className="text-xs text-[#475569] leading-relaxed">{n.body}</p>
                    <p className="text-[11px] text-[#94A3B8]">{formatDateTime(n.createdAt, lang)}</p>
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
