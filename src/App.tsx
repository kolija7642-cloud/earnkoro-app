import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ClipboardList,
  Download,
  Home,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { EarnKoroLogo } from './components/EarnKoroLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { AdminLoginScreen } from './components/AdminLoginScreen';
import { AdminPanel } from './components/AdminPanel';
import { HomePage, type AppPage } from './components/pages/HomePage';
import { TasksPage } from './components/pages/TasksPage';
import { WalletPage } from './components/pages/WalletPage';
import { ConvertPointsPage } from './components/pages/ConvertPointsPage';
import { WithdrawPage } from './components/pages/WithdrawPage';
import { ProfilePage } from './components/pages/ProfilePage';
import { LegalPage } from './components/pages/LegalPage';
import { AddaRoomPage } from './components/pages/AddaRoomPage';
import {
  api,
  setUserToken,
  type NotificationItem,
  type PublicSettings,
  type ServerUser,
  type TaskItem,
  type TransactionItem,
  type WithdrawalWindowInfo,
} from './lib/api';
import { formatBdt, loadSavedLang, saveLang, type Lang } from './lib/i18n';
import type {
  AddaGiftRecord,
  AddaMessageRecord,
  AddaRoomRecord,
  UserProfile,
} from './lib/dataService';
import { ADDA_GIFTS } from './lib/catalog';

const NAV_ITEMS: { id: AppPage; en: string; bn: string; icon: React.ElementType }[] = [
  { id: 'home', en: 'Home', bn: 'হোম', icon: Home },
  { id: 'tasks', en: 'Tasks', bn: 'কাজ', icon: ClipboardList },
  { id: 'wallet', en: 'Wallet', bn: 'ওয়ালেট', icon: Wallet },
  { id: 'withdraw', en: 'Withdraw', bn: 'উত্তোলন', icon: ArrowDownToLine },
  { id: 'profile', en: 'Profile', bn: 'প্রোফাইল', icon: UserIcon },
];

const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  conversionPointsPer10Bdt: 100,
  minWithdrawBdt: 100,
  withdrawFeeBdt: 0,
  withdrawFeePct: 0,
  withdrawWindowStartDay: 10,
  withdrawWindowEndDay: 15,
  withdrawEnabled: true,
  userSharePct: 40,
  agentSharePct: 5,
  platformSharePct: 55,
  appNotice: '',
  appNoticeBn: '',
  bkashMerchantNumber: '',
  nagadMerchantNumber: '',
};

const DEFAULT_WINDOW: WithdrawalWindowInfo = {
  isOpen: false,
  monthKey: '',
  startDay: 10,
  endDay: 15,
  dhakaNowIso: '',
  nextOpenIso: '',
  currentCloseIso: null,
  nextOpenLabelEn: '10th of next month, 12:00 AM BST',
  nextOpenLabelBn: 'পরের মাসের ১০ তারিখ, রাত ১২:০০ টা (BST)',
};

const LOCAL_ADDA_KEY = 'earnkoro_local_adda_rooms';

function loadLocalRooms(): AddaRoomRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ADDA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AddaRoomRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalRooms(rooms: AddaRoomRecord[]): void {
  localStorage.setItem(LOCAL_ADDA_KEY, JSON.stringify(rooms));
}

function toLegacyAddaProfile(user: ServerUser): UserProfile {
  return {
    uid: user.uid,
    displayName: user.name,
    email: '',
    phone: user.mobileLocal,
    city: user.city,
    referralCode: user.referralCode,
    referredBy: user.referredByUid || '',
    pointsBalance: user.availablePoints,
    pendingTaka: 0,
    availableTaka: user.availableBdt,
    totalWithdrawnTaka: user.totalWithdrawnBdt,
    withdrawCount: 0,
    coinsBalance: user.coinsBalance,
    hostEarningsCoins: 0,
    singerEarningsCoins: 0,
    referralCount: 0,
    referralEarningsTaka: 0,
    streakDays: 0,
    lastCheckInDate: '',
    dailyDate: '',
    boroSurveyCount: 0,
    chotoSurveyCount: 0,
    quizSpinCount: 0,
    gamePlayCount: 0,
    videoWatchCount: 0,
    deviceBound: true,
    deviceId: user.deviceId,
  };
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => loadSavedLang());
  const [page, setPage] = useState<AppPage>('home');
  const [taskRouteOpts, setTaskRouteOpts] = useState<{
    taskTab: 'micro' | 'partners' | 'videos';
    category: string;
  }>({ taskTab: 'micro', category: 'all' });

  const [sessionReady, setSessionReady] = useState(false);
  const [user, setUser] = useState<ServerUser | null>(null);
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);
  const [withdrawalWindow, setWithdrawalWindow] = useState<WithdrawalWindowInfo>(DEFAULT_WINDOW);
  const [availableCategories, setAvailableCategories] = useState<{ category: string; count: number }[]>([]);
  const [featuredTasks, setFeaturedTasks] = useState<TaskItem[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<TransactionItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [dashLoading, setDashLoading] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);

  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminLoggedIn, setAdminLoggedIn] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);

  // Preserved Adda Room state
  const [addaRooms, setAddaRooms] = useState<AddaRoomRecord[]>([]);
  const [roomMessagesMap, setRoomMessagesMap] = useState<Record<string, AddaMessageRecord[]>>({});
  const [roomGiftsMap, setRoomGiftsMap] = useState<Record<string, AddaGiftRecord[]>>({});

  const headerTapCountRef = useRef(0);
  const headerTapTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  const toggleLang = useCallback(() => {
    setLang((prev) => {
      const next: Lang = prev === 'bn' ? 'en' : 'bn';
      saveLang(next);
      return next;
    });
  }, []);

  const handleNavigate = useCallback(
    (nextPage: AppPage, opts?: { taskTab?: 'micro' | 'partners' | 'videos'; category?: string }) => {
      if (opts) {
        setTaskRouteOpts({
          taskTab: opts.taskTab ?? 'micro',
          category: opts.category ?? 'all',
        });
      }
      setPage(nextPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const loadDashboard = useCallback(async () => {
    setDashLoading(true);
    setDashError(null);
    try {
      const data = await api.dashboard();
      setUser(data.user);
      setSettings(data.settings);
      setWithdrawalWindow(data.withdrawalWindow);
      setAvailableCategories(data.availableCategories);
      setFeaturedTasks(data.featuredTasks);
      setRecentTransactions(data.recentTransactions);
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setDashLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    setAddaRooms(loadLocalRooms());

    const init = async () => {
      try {
        const boot = await api.bootstrap();
        if (!mounted) return;
        setSettings(boot.settings);
        setWithdrawalWindow(boot.withdrawalWindow);
        setAvailableCategories(boot.availableCategories);
      } catch {
        // non-fatal
      }

      try {
        const me = await api.me();
        if (!mounted) return;
        setUser(me.user);
        setSettings(me.settings);
        setWithdrawalWindow(me.withdrawalWindow);
        setUnreadCount(me.unreadNotifications);
        await loadDashboard();
      } catch {
        if (mounted) setUser(null);
      } finally {
        if (mounted) setSessionReady(true);
      }
    };

    void init();
    return () => {
      mounted = false;
    };
  }, [loadDashboard]);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleDownloadApp = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      setShowDownloadModal(false);
      if (choice.outcome === 'accepted') {
        showToast(lang === 'bn' ? 'অ্যাপ ইনস্টল শুরু হয়েছে' : 'App install started');
      }
      return;
    }
    setShowDownloadModal(false);
    showToast(lang === 'bn' ? 'ব্রাউজার মেনু থেকে Install/Add to Home নির্বাচন করুন' : 'Use your browser menu to install EarnKoro');
  };

  const handleHeaderLogoClick = () => {
    handleNavigate('home');
    headerTapCountRef.current += 1;
    if (headerTapTimerRef.current) window.clearTimeout(headerTapTimerRef.current);
    if (headerTapCountRef.current >= 5) {
      headerTapCountRef.current = 0;
      setShowAdminLogin(true);
      return;
    }
    headerTapTimerRef.current = window.setTimeout(() => {
      headerTapCountRef.current = 0;
    }, 2200);
  };

  const handleSignOut = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setUserToken(null);
    setUser(null);
    setPage('home');
    showToast(lang === 'bn' ? 'লগআউট সম্পন্ন' : 'Signed out');
  };

  if (!sessionReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <EarnKoroLogo size={40} />
      </div>
    );
  }

  if (adminLoggedIn) {
    return (
      <ErrorBoundary>
        <AdminPanel
          onLogout={() => {
            setAdminLoggedIn(false);
            setShowAdminLogin(false);
            if (user) void loadDashboard();
          }}
          onDataChanged={() => {
            if (user) void loadDashboard();
          }}
        />
      </ErrorBoundary>
    );
  }

  if (showAdminLogin) {
    return (
      <ErrorBoundary>
        <AdminLoginScreen
          onSuccess={() => {
            setAdminLoggedIn(true);
            setShowAdminLogin(false);
          }}
          onCancel={() => setShowAdminLogin(false)}
        />
      </ErrorBoundary>
    );
  }

  if (!user) {
    return (
      <ErrorBoundary>
        <LoginScreen
          onSuccess={(authedUser) => {
            setUser(authedUser);
            setPage('home');
            void loadDashboard();
          }}
          onSecretAdminTrigger={() => setShowAdminLogin(true)}
        />
      </ErrorBoundary>
    );
  }

  const bn = lang === 'bn';

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
        {/* Clean 3-Zone Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
          <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={handleHeaderLogoClick}
              className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-lg select-none"
            >
              <EarnKoroLogo size={32} />
            </button>

            <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-[#475569]">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    page === item.id || (item.id === 'wallet' && page === 'convert')
                      ? 'text-[#1D4ED8]'
                      : 'hover:text-[#0F172A]'
                  }`}
                >
                  {bn ? item.bn : item.en}
                  {(page === item.id || (item.id === 'wallet' && page === 'convert')) && (
                    <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-[#1D4ED8]" />
                  )}
                </button>
              ))}
            </nav>

            <button
              type="button"
              onClick={() => handleNavigate('wallet')}
              className="px-4 h-10 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold font-mono tabular-nums whitespace-nowrap shrink-0 transition-colors"
            >
              {formatBdt(user.availableBdt)}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-24 lg:pb-12">
          {page === 'home' && (
            <HomePage
              user={user}
              lang={lang}
              onToggleLang={toggleLang}
              settings={settings}
              withdrawalWindow={withdrawalWindow}
              availableCategories={availableCategories}
              featuredTasks={featuredTasks}
              recentTransactions={recentTransactions}
              notifications={notifications}
              unreadCount={unreadCount}
              loading={dashLoading}
              error={dashError}
              onRetry={loadDashboard}
              onNavigate={handleNavigate}
              onMarkNotificationsRead={async () => {
                await api.markNotificationsRead();
                setUnreadCount(0);
              }}
              onOpenDownload={() => setShowDownloadModal(true)}
            />
          )}

          {page === 'tasks' && (
            <TasksPage
              lang={lang}
              initialTab={taskRouteOpts.taskTab}
              initialCategory={taskRouteOpts.category}
              onUserUpdated={setUser}
              onToast={showToast}
            />
          )}

          {page === 'wallet' && (
            <WalletPage
              user={user}
              lang={lang}
              onUserUpdated={setUser}
              onNavigate={handleNavigate}
            />
          )}

          {page === 'convert' && (
            <ConvertPointsPage
              user={user}
              lang={lang}
              onUserUpdated={setUser}
              onNavigate={handleNavigate}
              onToast={showToast}
            />
          )}

          {page === 'withdraw' && (
            <WithdrawPage
              user={user}
              lang={lang}
              onUserUpdated={setUser}
              onToast={showToast}
            />
          )}

          {page === 'profile' && (
            <ProfilePage
              user={user}
              lang={lang}
              onToggleLang={toggleLang}
              onUserUpdated={setUser}
              onNavigate={handleNavigate}
              onSignOut={handleSignOut}
              onOpenDownload={() => setShowDownloadModal(true)}
              onToast={showToast}
            />
          )}

          {page === 'legal' && <LegalPage lang={lang} onNavigate={handleNavigate} />}

          {page === 'adda' && (
            <AddaRoomPage
              profile={toLegacyAddaProfile(user)}
              rooms={addaRooms}
              busy={false}
              onCreateRoom={async (input) => {
                const created: AddaRoomRecord = {
                  id: `room_${Date.now()}`,
                  hostId: user.uid,
                  hostName: user.name,
                  title: input.title.trim(),
                  topic: input.topic.trim(),
                  singerName: input.singerName.trim(),
                  mode: input.mode,
                  maxParticipants: Math.max(10, Math.min(20, input.maxParticipants)),
                  publicHostConsent: true,
                  noPrivatePaidCall: true,
                  participantNames: [user.name],
                  kickedNames: [],
                  totalGiftCoins: 0,
                  hostCoins: 0,
                  singerCoins: 0,
                  ownerCoins: 0,
                };
                setAddaRooms((prev) => {
                  const next = [created, ...prev];
                  saveLocalRooms(next);
                  return next;
                });
                showToast(bn ? 'আড্ডা রুম চালু হয়েছে' : 'Adda room created');
              }}
              onJoinRoom={async (room) => {
                setAddaRooms((prev) => {
                  const next = prev.map((r) =>
                    r.id === room.id
                      ? { ...r, participantNames: Array.from(new Set([...r.participantNames, user.name])) }
                      : r
                  );
                  saveLocalRooms(next);
                  return next;
                });
              }}
              onKickUser={async (roomId, targetName) => {
                setAddaRooms((prev) => {
                  const next = prev.map((r) =>
                    r.id === roomId
                      ? {
                          ...r,
                          participantNames: r.participantNames.filter((n) => n !== targetName),
                          kickedNames: Array.from(new Set([...r.kickedNames, targetName])),
                        }
                      : r
                  );
                  saveLocalRooms(next);
                  return next;
                });
              }}
              onLoadRoomFeed={async (roomId) => ({
                messages: roomMessagesMap[roomId] || [],
                gifts: roomGiftsMap[roomId] || [],
              })}
              onSendRoomMessage={async (roomId, text) => {
                const msg: AddaMessageRecord = {
                  id: `m_${Date.now()}`,
                  senderId: user.uid,
                  senderName: user.name,
                  kind: 'message',
                  text,
                };
                setRoomMessagesMap((prev) => ({
                  ...prev,
                  [roomId]: [...(prev[roomId] || []), msg],
                }));
                return msg;
              }}
              onSendGift={async (room, giftType) => {
                const def = ADDA_GIFTS.find((g) => g.id === giftType)!;
                if (user.coinsBalance < def.coins) {
                  showToast(bn ? 'পর্যাপ্ত গিফট কয়েন নেই' : 'Insufficient gift coins');
                  return;
                }
                setAddaRooms((prev) => {
                  const next = prev.map((r) =>
                    r.id === room.id
                      ? {
                          ...r,
                          totalGiftCoins: r.totalGiftCoins + def.coins,
                          hostCoins: r.hostCoins + def.hostShare,
                          singerCoins: r.singerCoins + def.singerShare,
                          ownerCoins: r.ownerCoins + def.ownerShare,
                        }
                      : r
                  );
                  saveLocalRooms(next);
                  return next;
                });
                setRoomGiftsMap((prev) => ({
                  ...prev,
                  [room.id]: [
                    {
                      id: `g_${Date.now()}`,
                      senderId: user.uid,
                      senderName: user.name,
                      giftType,
                      coins: def.coins,
                      hostShare: def.hostShare,
                      singerShare: def.singerShare,
                      ownerShare: def.ownerShare,
                    },
                    ...(prev[room.id] || []),
                  ],
                }));
                showToast(bn ? 'গিফট পাঠানো হয়েছে' : 'Gift sent');
              }}
              onBuyCoinsBkash={async () => {
                showToast(
                  bn
                    ? 'ভেরিফায়েড পেমেন্ট গেটওয়ে সেটআপের পর কয়েন কেনা চালু হবে।'
                    : 'Coin purchases require verified payment confirmation.'
                );
              }}
              onRequireAuth={() => handleNavigate('profile')}
            />
          )}
        </main>

        <footer className="hidden lg:block border-t border-[#E2E8F0] bg-white">
          <div className="max-w-7xl mx-auto px-6 py-5 flex items-center justify-between gap-4 text-xs text-[#64748B]">
            <EarnKoroLogo size={24} />
            <p>
              {settings.conversionPointsPer10Bdt} pts = ৳10 · Withdrawal window: {withdrawalWindow.startDay}th–{withdrawalWindow.endDay}th (Asia/Dhaka)
            </p>
            <button
              type="button"
              onClick={() => handleNavigate('legal')}
              className="hover:text-[#1D4ED8] font-medium"
            >
              {bn ? 'প্রাইভেসি ও শর্তাবলি' : 'Privacy & Terms'}
            </button>
          </div>
        </footer>

        {/* Mobile Bottom Navigation (5 Tabs: Home, Tasks, Wallet, Withdraw, Profile) */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] pb-safe">
          <div className="grid grid-cols-5 h-full items-center">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = page === item.id || (item.id === 'wallet' && page === 'convert');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`flex flex-col items-center justify-center h-full gap-0.5 min-w-[44px] transition-colors ${
                    active ? 'text-[#1D4ED8]' : 'text-[#64748B]'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                  <span className="text-[11px] font-semibold tracking-tight truncate max-w-full px-1">
                    {bn ? item.bn : item.en}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* App Download Popup */}
        {showDownloadModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 backdrop-blur-xs p-4"
            onClick={() => setShowDownloadModal(false)}
          >
            <div
              className="relative w-full max-w-xs rounded-3xl bg-white p-6 shadow-2xl border border-[#E2E8F0] text-center space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowDownloadModal(false)}
                aria-label="Close"
                className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex flex-col items-center gap-3 pt-1">
                <EarnKoroLogo size={44} showWordmark={false} />
                <div>
                  <h2 className="text-lg font-bold text-[#0F172A]">App Download</h2>
                  <p className="text-xs text-[#64748B] mt-1">
                    {bn ? 'EarnKoro মোবাইল ওয়েব অ্যাপ' : 'EarnKoro Mobile Web App'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadApp}
                className="w-full h-11 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </button>
            </div>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold shadow-xl whitespace-nowrap max-w-[92vw] truncate">
            {toast}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
