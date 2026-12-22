import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Bell,
  ClipboardList,
  Download,
  Home,
  Megaphone,
  MessageCircle,
  Radio,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { EarnKoroLogo } from './components/EarnKoroLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { AdminLoginScreen } from './components/AdminLoginScreen';
import { AdminPanel } from './components/AdminPanel';
import { NoticeBoard } from './components/NoticeBoard';
import { HomePage, type AppPage } from './components/pages/HomePage';
import { TasksPage } from './components/pages/TasksPage';
import { WalletPage } from './components/pages/WalletPage';
import { ConvertPointsPage } from './components/pages/ConvertPointsPage';
import { WithdrawPage } from './components/pages/WithdrawPage';
import { ProfilePage } from './components/pages/ProfilePage';
import { MessagesPage } from './components/pages/MessagesPage';
import { LegalPage } from './components/pages/LegalPage';
import { TermsPage } from './components/pages/TermsPage';
import { PrivacyPage } from './components/pages/PrivacyPage';
import { LegalFooter } from './components/LegalFooter';
import { AddaRoomPage } from './components/pages/AddaRoomPage';
import { CallModal } from './components/CallModal';
import { LiveStreamModal } from './components/LiveStreamModal';
import { UserProfileModal } from './components/UserProfileModal';
import { AffiliateApp } from './components/affiliate/AffiliateApp';
import { PublicPortal, type PublicRoute } from './components/PublicPortal';
import { SplashScreen } from './components/SplashScreen';
import {
  ApiError,
  api,
  getUserToken,
  setUserToken,
  type CallItem,
  type LiveStreamItem,
  type NoticeItem,
  type NotificationItem,
  type PublicProfileSummary,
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
  { id: 'notices', en: 'Notices', bn: 'নোটিশ', icon: Megaphone },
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

function getInitialPageFromPath(): AppPage {
  if (typeof window === 'undefined') return 'home';
  const p = window.location.pathname.replace(/\/+$/, '');
  if (p === '/terms') return 'terms';
  if (p === '/privacy') return 'privacy';
  return 'home';
}

function getInitialPublicRouteFromPath(): PublicRoute | '/login' {
  if (typeof window === 'undefined') return '/';
  const p = window.location.pathname.replace(/\/+$/, '');
  if (p === '/how-it-works') return '/how-it-works';
  if (p === '/surveys') return '/surveys';
  if (p === '/terms') return '/terms';
  if (p === '/privacy') return '/privacy';
  if (p === '/login') return '/login';
  return '/';
}

export default function App() {
  const [isAffiliateRoute, setIsAffiliateRoute] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '').startsWith('/affiliate')
  );
  const [publicRoute, setPublicRoute] = useState<PublicRoute | '/login'>(() =>
    getInitialPublicRouteFromPath()
  );
  const [activeTaskCount, setActiveTaskCount] = useState<number>(0);
  const [lang, setLang] = useState<Lang>(() => loadSavedLang());
  const [page, setPage] = useState<AppPage>(() => getInitialPageFromPath());
  const [taskRouteOpts, setTaskRouteOpts] = useState<{
    taskTab: 'micro' | 'partners' | 'videos';
    category: string;
  }>({ taskTab: 'micro', category: 'all' });

  const [sessionReady, setSessionReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [initAttempt, setInitAttempt] = useState(0);
  const [user, setUser] = useState<ServerUser | null>(null);
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);
  const [withdrawalWindow, setWithdrawalWindow] = useState<WithdrawalWindowInfo>(DEFAULT_WINDOW);
  const [availableCategories, setAvailableCategories] = useState<{ category: string; count: number }[]>([]);
  const [featuredTasks, setFeaturedTasks] = useState<TaskItem[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<TransactionItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [dashLoading, setDashLoading] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);

  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminLoggedIn, setAdminLoggedIn] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [homeNotifOpen, setHomeNotifOpen] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);

  // Preserved Adda Room state
  const [addaRooms, setAddaRooms] = useState<AddaRoomRecord[]>([]);
  const [roomMessagesMap, setRoomMessagesMap] = useState<Record<string, AddaMessageRecord[]>>({});
  const [roomGiftsMap, setRoomGiftsMap] = useState<Record<string, AddaGiftRecord[]>>({});

  // Social, Messaging, Calls & Live Streaming state
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [incomingMessageTick, setIncomingMessageTick] = useState(0);
  const [feedRefreshTick, setFeedRefreshTick] = useState(0);
  const [chatTargetUser, setChatTargetUser] = useState<PublicProfileSummary | null>(null);
  const [profileModalUid, setProfileModalUid] = useState<string | null>(null);

  const [liveStreams, setLiveStreams] = useState<LiveStreamItem[]>([]);
  const [liveConfigured, setLiveConfigured] = useState(false);
  const [canGoLive, setCanGoLive] = useState(false);
  const [activeLiveStream, setActiveLiveStream] = useState<LiveStreamItem | null>(null);
  const [showStartLiveModal, setShowStartLiveModal] = useState(false);
  const [liveTitle, setLiveTitle] = useState('');
  const [liveDesc, setLiveDesc] = useState('');
  const [startingLive, setStartingLive] = useState(false);

  const [callState, setCallState] = useState<{
    mode: 'confirm' | 'active' | 'incoming' | 'summary';
    callType: 'audio' | 'video';
    targetUser?: PublicProfileSummary;
    call?: CallItem | null;
    summary?: { durationSeconds: number; pointsCharged: number; reason?: string } | null;
  } | null>(null);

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

  const navigatePath = useCallback((path: '/terms' | '/privacy' | '/') => {
    const nextPage: AppPage = path === '/terms' ? 'terms' : path === '/privacy' ? 'privacy' : 'home';
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigatePublic = useCallback((path: PublicRoute | '/login') => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setPublicRoute(path);
    if (path === '/terms') setPage('terms');
    else if (path === '/privacy') setPage('privacy');
    else setPage('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setIsAffiliateRoute(window.location.pathname.replace(/\/+$/, '').startsWith('/affiliate'));
      setPublicRoute(getInitialPublicRouteFromPath());
      setPage(getInitialPageFromPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleNavigate = useCallback(
    (nextPage: AppPage, opts?: { taskTab?: 'micro' | 'partners' | 'videos'; category?: string }) => {
      if (opts) {
        setTaskRouteOpts({
          taskTab: opts.taskTab ?? 'micro',
          category: opts.category ?? 'all',
        });
      }
      const targetPath =
        nextPage === 'terms' ? '/terms' : nextPage === 'privacy' ? '/privacy' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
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
      setNotices(Array.isArray(data.notices) ? data.notices : []);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setDashLoading(false);
    }
  }, []);

  const loadSocialMeta = useCallback(async () => {
    try {
      const [unreadRes, liveRes] = await Promise.all([
        api.unreadMessagesCount(),
        api.liveStreams(),
      ]);
      setUnreadMessagesCount(unreadRes.count);
      setLiveStreams(liveRes.streams);
      setLiveConfigured(liveRes.liveConfigured);
      setCanGoLive(liveRes.canGoLive);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadSocialMeta();
    }
  }, [user, loadSocialMeta]);

  // Authenticated WebSocket listener for real-time messages, notifications, calls, live & feed updates
  useEffect(() => {
    if (!user) return;
    let closed = false;
    let ws: WebSocket | null = null;
    let retryTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const token = getUserToken();
      const qs = token ? `?token=${encodeURIComponent(token)}` : '';
      ws = new WebSocket(`${protocol}//${window.location.host}/ws${qs}`);

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as { type: string; payload?: Record<string, unknown> };
          if (msg.type === 'message:new') {
            setIncomingMessageTick((n) => n + 1);
            void api.unreadMessagesCount().then((r) => setUnreadMessagesCount(r.count)).catch(() => {});
          } else if (msg.type === 'notification:new') {
            void loadDashboard();
          } else if (msg.type === 'post:created') {
            setFeedRefreshTick((n) => n + 1);
          } else if (msg.type === 'live:updated') {
            void loadSocialMeta();
          } else if (msg.type === 'call:incoming' && msg.payload) {
            const incoming = msg.payload as unknown as CallItem;
            setCallState({
              mode: 'incoming',
              callType: incoming.callType === 'video' ? 'video' : 'audio',
              call: incoming,
            });
          } else if (msg.type === 'call:answered' && msg.payload) {
            const answered = msg.payload as unknown as CallItem;
            setCallState((prev) =>
              prev && prev.call?.id === answered.id
                ? { ...prev, mode: 'active', call: { ...prev.call, ...answered, status: 'answered' } }
                : prev
            );
          } else if (msg.type === 'call:ended' && msg.payload) {
            const payload = msg.payload as {
              callId?: string;
              durationSeconds?: number;
              pointsCharged?: number;
              reason?: string;
            };
            setCallState((prev) => {
              if (!prev) return null;
              if (payload.callId && prev.call && prev.call.id !== payload.callId) return prev;
              return {
                ...prev,
                mode: 'summary',
                summary: {
                  durationSeconds: Number(payload.durationSeconds ?? 0),
                  pointsCharged: Number(payload.pointsCharged ?? 0),
                  reason: payload.reason,
                },
              };
            });
            void loadDashboard();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (!closed) {
          retryTimer = window.setTimeout(connect, 4000);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      if (ws && ws.readyState < 2) ws.close();
    };
  }, [user, loadDashboard, loadSocialMeta]);

  useEffect(() => {
    let mounted = true;
    setAddaRooms(loadLocalRooms());

    const init = async () => {
      setInitError(null);
      let fatalError: string | null = null;

      try {
        const boot = await api.bootstrap();
        if (!mounted) return;
        setSettings(boot.settings);
        setWithdrawalWindow(boot.withdrawalWindow);
        setAvailableCategories(boot.availableCategories);
        setActiveTaskCount(boot.activeTaskCount || 0);
      } catch (err) {
        if (!mounted) return;
        if (err instanceof ApiError && err.status >= 500) {
          fatalError = 'Unable to connect right now. Please try again.';
        }
      }

      if (fatalError) {
        setInitError(fatalError);
        return;
      }

      try {
        const me = await api.me();
        if (!mounted) return;
        setUser(me.user);
        setSettings(me.settings);
        setWithdrawalWindow(me.withdrawalWindow);
        setUnreadCount(me.unreadNotifications);
        await loadDashboard();
        if (mounted) setSessionReady(true);
      } catch (err) {
        if (!mounted) return;
        if (err instanceof ApiError && err.status === 401) {
          setUser(null);
          setSessionReady(true);
        } else if (err instanceof ApiError && err.status >= 500) {
          setInitError('Unable to load your session. Please try again.');
        } else {
          setUser(null);
          setSessionReady(true);
        }
      }
    };

    void init();
    return () => {
      mounted = false;
    };
  }, [loadDashboard, initAttempt]);

  const handleRetryInit = useCallback(() => {
    setInitError(null);
    setSessionReady(false);
    setInitAttempt((n) => n + 1);
  }, []);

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
    setPublicRoute('/');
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
    setPublicRoute('/');
    setPage('home');
    showToast(lang === 'bn' ? 'লগআউট সম্পন্ন' : 'Signed out');
  };

  if (isAffiliateRoute) {
    return (
      <ErrorBoundary>
        <AffiliateApp
          onBackToMainApp={() => {
            window.history.pushState({}, '', '/');
            setIsAffiliateRoute(false);
            setPage('home');
          }}
        />
      </ErrorBoundary>
    );
  }

  const splashOverlay = (
    <SplashScreen
      key="ek-splash"
      visible={!sessionReady || Boolean(initError)}
      error={initError}
      onRetry={handleRetryInit}
    />
  );

  if (!sessionReady || initError) {
    return (
      <ErrorBoundary>
        {null}
        {splashOverlay}
      </ErrorBoundary>
    );
  }

  let activeContent: React.ReactNode = null;

  if (adminLoggedIn) {
    activeContent = (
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
    );
  } else if (showAdminLogin) {
    activeContent = (
      <AdminLoginScreen
        onSuccess={() => {
          setAdminLoggedIn(true);
          setShowAdminLogin(false);
        }}
        onCancel={() => setShowAdminLogin(false)}
      />
    );
  } else if (!user && publicRoute !== '/login') {
    activeContent = (
      <PublicPortal
        route={publicRoute}
        onNavigate={navigatePublic}
        onLogoTap={handleHeaderLogoClick}
        activeTaskCount={activeTaskCount}
      />
    );
  } else if (!user) {
    activeContent = (
      <LoginScreen
        onSuccess={(authedUser) => {
          setUser(authedUser);
          navigatePath('/');
          void loadDashboard();
        }}
        onSecretAdminTrigger={() => setShowAdminLogin(true)}
        onNavigatePath={(path) => navigatePublic(path)}
      />
    );
  }

  if (activeContent || !user) {
    return (
      <ErrorBoundary>
        {activeContent}
        {splashOverlay}
      </ErrorBoundary>
    );
  }

  const bn = lang === 'bn';
  const isHomePage = page === 'home';

  const openHomeNotifications = async () => {
    setHomeNotifOpen(true);
    if (unreadCount > 0) {
      try {
        await api.markNotificationsRead();
        setUnreadCount(0);
      } catch {
        // non-fatal
      }
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#0B0B0D] text-[#F5F5F5]">
        {/* Clean 3-Zone Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#0B0B0D]/95 backdrop-blur-md border-b border-[#26262B]">
          <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 lg:gap-8">
            <button
              type="button"
              onClick={handleHeaderLogoClick}
              className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-lg select-none"
            >
              <EarnKoroLogo size={32} inverted />
            </button>

            <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-[#A1A1AA]">
              {NAV_ITEMS.map((item) => {
                const isActive = page === item.id || (item.id === 'wallet' && page === 'convert');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                      isActive ? 'text-[#D4AF37]' : 'hover:text-[#F5F5F5]'
                    }`}
                  >
                    {bn ? item.bn : item.en}
                    {isActive && (
                      <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-[#D4AF37]" />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              {isHomePage ? (
                <button
                  type="button"
                  onClick={() => void openHomeNotifications()}
                  aria-label={bn ? 'নোটিফিকেশন' : 'Notifications'}
                  className="relative w-10 h-10 rounded-xl border border-[#26262B] bg-[#171719] hover:border-[#D4AF37]/60 flex items-center justify-center text-[#F5F5F5] hover:text-[#D4AF37] transition-colors"
                >
                  <Bell className="w-4.5 h-4.5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#0B0B0D] text-[10px] font-bold flex items-center justify-center font-mono">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNavigate('messages')}
                  aria-label={bn ? 'মেসেজ' : 'Messages'}
                  className={`relative w-10 h-10 rounded-xl border flex items-center justify-center transition-colors ${
                    page === 'messages'
                      ? 'border-[#D4AF37] bg-[#171719] text-[#D4AF37]'
                      : 'border-[#26262B] bg-[#171719] hover:border-[#D4AF37]/60 text-[#F5F5F5] hover:text-[#D4AF37]'
                  }`}
                >
                  <MessageCircle className="w-4.5 h-4.5" />
                  {unreadMessagesCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#0B0B0D] text-[10px] font-bold flex items-center justify-center font-mono">
                      {unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleNavigate('wallet')}
                className="px-3.5 sm:px-4 h-10 rounded-xl bg-[#171719] hover:bg-[#1E1E22] border border-[#D4AF37]/50 text-[#D4AF37] text-xs font-bold font-mono tabular-nums whitespace-nowrap shrink-0 transition-colors"
              >
                {formatBdt(user.availableBdt)}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-28 lg:pb-12">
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
              unreadMessagesCount={unreadMessagesCount}
              liveStreams={liveStreams}
              liveConfigured={liveConfigured}
              canGoLive={canGoLive}
              feedRefreshTick={feedRefreshTick}
              onOpenLive={(stream) => setActiveLiveStream(stream)}
              onOpenStartLive={() => setShowStartLiveModal(true)}
              onOpenProfile={(uid) => setProfileModalUid(uid)}
              onToast={showToast}
              notifOpen={homeNotifOpen}
              onCloseNotif={() => setHomeNotifOpen(false)}
            />
          )}

          {page === 'notices' && (
            <div className="ek-page-enter space-y-5">
              <NoticeBoard
                notices={notices}
                lang={lang}
                paymentGuaranteeConfirmed={Boolean(settings.paymentGuaranteeConfirmed)}
              />
            </div>
          )}

          {page === 'messages' && (
            <MessagesPage
              user={user}
              lang={lang}
              initialTarget={chatTargetUser}
              incomingMessageTick={incomingMessageTick}
              onStartCall={(target, callType) =>
                setCallState({ mode: 'confirm', callType, targetUser: target })
              }
              onOpenProfile={(uid) => setProfileModalUid(uid)}
              onUnreadChanged={setUnreadMessagesCount}
              onToast={showToast}
            />
          )}

          {page === 'tasks' && (
            <TasksPage
              lang={lang}
              userId={user.uid}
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

          {page === 'terms' && (
            <TermsPage onBack={() => navigatePath('/')} onNavigatePath={navigatePath} />
          )}

          {page === 'privacy' && (
            <PrivacyPage onBack={() => navigatePath('/')} onNavigatePath={navigatePath} />
          )}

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

        <div className="pb-20 lg:pb-0">
          <LegalFooter
            onNavigatePath={navigatePath}
            summaryText="100 Coins = 1 Taka · bKash / Nagad / Rocket"
            dark
          />
        </div>

        {/* Mobile Bottom Navigation */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#0B0B0D]/95 backdrop-blur-md border-t border-[#26262B] pb-safe">
          <div className="grid grid-cols-6 h-full items-center">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = page === item.id || (item.id === 'wallet' && page === 'convert');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`flex flex-col items-center justify-center h-full gap-0.5 min-w-[44px] transition-colors ${
                    active ? 'text-[#D4AF37]' : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                  <span className="text-[10px] sm:text-[11px] font-semibold tracking-tight leading-tight px-0.5">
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
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
            onClick={() => setShowDownloadModal(false)}
          >
            <div
              className="relative w-full max-w-xs rounded-2xl bg-[#171719] p-6 shadow-2xl border border-[#D4AF37]/25 text-center space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowDownloadModal(false)}
                aria-label="Close"
                className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22]"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex flex-col items-center gap-3 pt-1">
                <EarnKoroLogo size={44} showWordmark={false} inverted />
                <div>
                  <h2 className="text-lg font-bold text-[#F5F5F5]">App Download</h2>
                  <p className="text-xs text-[#A1A1AA] mt-1">
                    {bn ? 'EarnKoro মোবাইল ওয়েব অ্যাপ' : 'EarnKoro Mobile Web App'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadApp}
                className="w-full h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </button>
            </div>
          </div>
        )}

        {/* Public User Profile Modal */}
        {profileModalUid && (
          <UserProfileModal
            targetUid={profileModalUid}
            lang={lang}
            onClose={() => setProfileModalUid(null)}
            onMessage={(target) => {
              setChatTargetUser(target);
              handleNavigate('messages');
            }}
            onStartCall={(target, callType) =>
              setCallState({ mode: 'confirm', callType, targetUser: target })
            }
            onToast={showToast}
          />
        )}

        {/* Point-Based Call Modal */}
        {callState && (
          <CallModal
            user={user}
            lang={lang}
            mode={callState.mode}
            targetUser={callState.targetUser}
            callType={callState.callType}
            call={callState.call}
            summary={callState.summary}
            onClose={() => setCallState(null)}
            onUserUpdated={setUser}
            onCallStarted={(started) =>
              setCallState((prev) => (prev ? { ...prev, mode: 'active', call: started } : null))
            }
            onCallEnded={(summary) =>
              setCallState((prev) => (prev ? { ...prev, mode: 'summary', summary } : null))
            }
            onToast={showToast}
          />
        )}

        {/* Live Stream Viewer/Host Modal */}
        {activeLiveStream && (
          <LiveStreamModal
            stream={activeLiveStream}
            lang={lang}
            liveConfigured={liveConfigured}
            onClose={() => setActiveLiveStream(null)}
            onEnded={() => void loadSocialMeta()}
            onToast={showToast}
          />
        )}

        {/* Start Live Modal */}
        {showStartLiveModal && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowStartLiveModal(false)}
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!liveTitle.trim()) return;
                setStartingLive(true);
                try {
                  const res = await api.startLive({ title: liveTitle.trim(), description: liveDesc.trim() });
                  setShowStartLiveModal(false);
                  setLiveTitle('');
                  setLiveDesc('');
                  setActiveLiveStream(res.stream);
                  void loadSocialMeta();
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Unable to start live stream.');
                } finally {
                  setStartingLive(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-[#171719] rounded-2xl border border-[#D4AF37]/25 p-6 shadow-2xl space-y-4 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Radio className="w-5 h-5 text-rose-400" />
                  <h3 className="text-base font-bold text-[#F5F5F5]">
                    {bn ? 'লাইভ শুরু করুন' : 'Start Live Stream'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStartLiveModal(false)}
                  aria-label="Close"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {!liveConfigured && (
                <div className="rounded-xl bg-amber-500/12 border border-amber-500/30 p-3 text-amber-300 leading-relaxed">
                  {bn
                    ? 'ভিডিও স্ট্রিমিং প্রোভাইডার (LiveKit/Agora/Mux) সার্ভারে কনফিগার করা হয়নি। কনফিগার করার পর লাইভ ভিডিও চালু হবে।'
                    : 'Live streaming provider (LiveKit/Agora/Mux) is not configured on the server yet.'}
                </div>
              )}
              <input
                type="text"
                required
                value={liveTitle}
                onChange={(e) => setLiveTitle(e.target.value)}
                placeholder={bn ? 'লাইভের শিরোনাম' : 'Live title'}
                className="w-full h-10 px-3.5 rounded-xl bg-[#0B0B0D] border border-[#26262B] text-[#F5F5F5] placeholder-[#71717A] focus:outline-none focus:border-[#D4AF37]"
              />
              <textarea
                rows={2}
                value={liveDesc}
                onChange={(e) => setLiveDesc(e.target.value)}
                placeholder={bn ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)' : 'Short description (optional)'}
                className="w-full p-3 rounded-xl bg-[#0B0B0D] border border-[#26262B] text-[#F5F5F5] placeholder-[#71717A] focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="submit"
                disabled={startingLive || !liveConfigured}
                className="w-full h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] font-bold disabled:opacity-50"
              >
                {startingLive ? (bn ? 'শুরু হচ্ছে...' : 'Starting...') : bn ? 'লাইভ চালু করুন' : 'Go Live'}
              </button>
            </form>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#171719] border border-[#D4AF37]/40 text-[#F5F5F5] text-xs font-semibold shadow-2xl whitespace-nowrap max-w-[92vw] truncate">
            {toast}
          </div>
        )}
      </div>
      {splashOverlay}
    </ErrorBoundary>
  );
}
