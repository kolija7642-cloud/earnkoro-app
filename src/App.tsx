import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Home,
  Layers,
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
import { EarnModals, type ActiveModalType } from './components/EarnModals';
import { HomePage } from './components/pages/HomePage';
import { EarnPage } from './components/pages/EarnPage';
import { AddaRoomPage } from './components/pages/AddaRoomPage';
import { WalletPage } from './components/pages/WalletPage';
import { ProfilePage } from './components/pages/ProfilePage';
import { ADDA_GIFTS, CURATED_SHORT_VIDEOS, PageId, formatTaka } from './lib/catalog';
import {
  isAdminLoggedIn,
  loadAdminSettings,
  loadAdminSurveys,
  type AdminSettings,
  type AdminSurveyItem,
} from './lib/adminStore';
import {
  applyLocalCoinBuy,
  applyLocalProfileUpdate,
  applyLocalReward,
  applyLocalWithdrawal,
  clearLocalSession,
  getActiveLocalSession,
  type LocalUserData,
  type StoredAccount,
} from './lib/localAuth';
import type {
  AddaGiftRecord,
  AddaMessageRecord,
  AddaRoomRecord,
  CreatorVideoRecord,
  TransactionRecord,
  UserProfile,
  VideoCommentRecord,
  WithdrawalRecord,
} from './lib/dataService';

const NAV_ITEMS: { id: PageId; labelBn: string; icon: React.ElementType }[] = [
  { id: 'home', labelBn: 'হোম', icon: Home },
  { id: 'earn', labelBn: 'আয়', icon: Layers },
  { id: 'adda', labelBn: 'আড্ডা', icon: Radio },
  { id: 'wallet', labelBn: 'ওয়ালেট', icon: Wallet },
  { id: 'profile', labelBn: 'প্রোফাইল', icon: UserIcon },
];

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

export default function App() {
  const [page, setPage] = useState<PageId>('home');
  const [sessionReady, setSessionReady] = useState(false);
  const [account, setAccount] = useState<StoredAccount | null>(null);
  const [userData, setUserData] = useState<LocalUserData | null>(null);
  const [videos, setVideos] = useState<CreatorVideoRecord[]>(CURATED_SHORT_VIDEOS);
  const [addaRooms, setAddaRooms] = useState<AddaRoomRecord[]>([]);
  const [roomMessagesMap, setRoomMessagesMap] = useState<Record<string, AddaMessageRecord[]>>({});
  const [roomGiftsMap, setRoomGiftsMap] = useState<Record<string, AddaGiftRecord[]>>({});
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [selectedVideo, setSelectedVideo] = useState<CreatorVideoRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminLoggedIn, setAdminLoggedIn] = useState(false);
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(() => loadAdminSettings());
  const [adminSurveys, setAdminSurveys] = useState<AdminSurveyItem[]>(() => loadAdminSurveys());
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<{ prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> } | null>(null);
  const headerTapCountRef = useRef(0);
  const headerTapTimerRef = useRef<number | null>(null);

  const profile: UserProfile | null = userData?.profile ?? null;
  const transactions: TransactionRecord[] = userData?.transactions ?? [];
  const withdrawals: WithdrawalRecord[] = userData?.withdrawals ?? [];

  const syncAdminState = useCallback(() => {
    setAdminSettings(loadAdminSettings());
    setAdminSurveys(loadAdminSurveys());
    const active = getActiveLocalSession();
    if (active) {
      setAccount(active.account);
      setUserData(active.data);
    } else {
      setAccount(null);
      setUserData(null);
    }
  }, []);

  const triggerSecretAdmin = useCallback(() => {
    setShowAdminLogin(true);
  }, []);

  const handleHeaderLogoClick = () => {
    setPage('home');
    headerTapCountRef.current += 1;
    if (headerTapTimerRef.current) window.clearTimeout(headerTapTimerRef.current);
    if (headerTapCountRef.current >= 5) {
      headerTapCountRef.current = 0;
      triggerSecretAdmin();
      return;
    }
    headerTapTimerRef.current = window.setTimeout(() => {
      headerTapCountRef.current = 0;
    }, 2200);
  };

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    const active = getActiveLocalSession();
    if (active) {
      setAccount(active.account);
      setUserData(active.data);
    }
    setAdminLoggedIn(isAdminLoggedIn());
    setAdminSettings(loadAdminSettings());
    setAdminSurveys(loadAdminSurveys());
    setAddaRooms(loadLocalRooms());
    setSessionReady(true);
  }, []);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as unknown as { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> });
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
        showToast('অ্যাপ ইনস্টল শুরু হয়েছে');
      }
      return;
    }
    setShowDownloadModal(false);
    showToast('EarnKoro অ্যাপ ডাউনলোড শুরু হয়েছে');
  };

  const handleLoginSuccess = (nextAccount: StoredAccount, nextData: LocalUserData) => {
    setAccount(nextAccount);
    setUserData(nextData);
    setPage('home');
    showToast('লগইন সম্পন্ন হয়েছে');
  };

  const handleSignOut = async () => {
    clearLocalSession();
    setAccount(null);
    setUserData(null);
    setActiveModal(null);
    showToast('লগআউট সম্পন্ন');
  };

  const handleGrantReward = async (opts: {
    taskKey: string;
    txType: 'earn' | 'checkin' | 'referral' | 'video' | 'bonus';
    title: string;
    pointsDelta: number;
    directTakaDelta?: number;
    counterField?:
      | 'boroSurveyCount'
      | 'chotoSurveyCount'
      | 'quizSpinCount'
      | 'gamePlayCount'
      | 'videoWatchCount';
    isReferral?: boolean;
    referralCodeUsed?: string;
  }) => {
    if (!userData) return;
    setBusy(true);
    try {
      const updated = applyLocalReward(userData, opts);
      setUserData(updated);
      const label = opts.directTakaDelta ? `+৳${opts.directTakaDelta}` : `+${opts.pointsDelta}`;
      showToast(`${label} • পেন্ডিং ব্যালেন্সে যোগ হয়েছে`);
    } finally {
      setBusy(false);
    }
  };

  const handleVideoView = useCallback(async (videoId: string) => {
    setVideos((prev) =>
      prev.map((v) => (v.id === videoId ? { ...v, views: v.views + 1 } : v))
    );
  }, []);

  const handleVideoLike = useCallback(async (videoId: string) => {
    setVideos((prev) =>
      prev.map((v) => (v.id === videoId ? { ...v, likes: v.likes + 1 } : v))
    );
  }, []);

  const handleVideoShare = useCallback(
    async (vid: CreatorVideoRecord) => {
      void navigator.clipboard?.writeText(window.location.href);
      setVideos((prev) =>
        prev.map((v) => (v.id === vid.id ? { ...v, shares: v.shares + 1 } : v))
      );
      showToast('লিংক কপি হয়েছে');
    },
    [showToast]
  );

  const handleLoadComments = async (_videoId: string): Promise<VideoCommentRecord[]> => [];

  const handleAddComment = async (_videoId: string, text: string): Promise<VideoCommentRecord | null> => {
    if (!profile) return null;
    return {
      id: `c_${Date.now()}`,
      authorId: profile.uid,
      authorName: profile.displayName,
      text: text.trim(),
    };
  };

  const handleCreateAddaRoom = async (input: {
    title: string;
    topic: string;
    singerName: string;
    mode: 'audio' | 'video' | 'mixed';
    maxParticipants: number;
  }) => {
    if (!profile) return;
    setBusy(true);
    try {
      const created: AddaRoomRecord = {
        id: `room_${Date.now()}`,
        hostId: profile.uid,
        hostName: profile.displayName,
        title: input.title.trim(),
        topic: input.topic.trim(),
        singerName: input.singerName.trim(),
        mode: input.mode,
        maxParticipants: Math.max(10, Math.min(20, input.maxParticipants)),
        publicHostConsent: true,
        noPrivatePaidCall: true,
        participantNames: [profile.displayName],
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
      showToast('আড্ডা রুম চালু হয়েছে');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinAddaRoom = async (room: AddaRoomRecord) => {
    if (!profile) return;
    setAddaRooms((prev) => {
      const next = prev.map((r) =>
        r.id === room.id
          ? { ...r, participantNames: Array.from(new Set([...r.participantNames, profile.displayName])) }
          : r
      );
      saveLocalRooms(next);
      return next;
    });
  };

  const handleKickAddaUser = async (roomId: string, targetName: string) => {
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
    showToast(`${targetName}-কে সরানো হয়েছে`);
  };

  const handleSendAddaGift = async (room: AddaRoomRecord, giftType: 'Flower' | 'Love' | 'Diamond') => {
    if (!profile || !userData) return;
    const def = ADDA_GIFTS.find((g) => g.id === giftType)!;
    setBusy(true);
    try {
      const nextProfile: UserProfile = {
        ...profile,
        coinsBalance: Math.max(0, profile.coinsBalance - def.coins),
        hostEarningsCoins:
          room.hostId === profile.uid ? profile.hostEarningsCoins + def.hostShare : profile.hostEarningsCoins,
      };
      const tx: TransactionRecord = {
        id: `tx_${Date.now()}`,
        ownerId: profile.uid,
        type: 'gift',
        taskKey: `gift_${giftType.toLowerCase()}`,
        title: `${def.labelBn} গিফট পাঠানো`,
        pointsDelta: 0,
        takaDelta: -def.coins,
        status: 'paid',
      };
      const nextUserData: LocalUserData = {
        ...userData,
        profile: nextProfile,
        transactions: [tx, ...userData.transactions].slice(0, 40),
      };
      setUserData(nextUserData);
      localStorage.setItem(`earnkoro_user_data_${profile.uid}`, JSON.stringify(nextUserData));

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
      setRoomMessagesMap((prev) => ({
        ...prev,
        [room.id]: [
          ...(prev[room.id] || []),
          {
            id: `m_${Date.now()}`,
            senderId: profile.uid,
            senderName: profile.displayName,
            kind: 'gift',
            text: `${def.labelBn} গিফট (${def.coins} কয়েন)`,
          },
        ],
      }));
      setRoomGiftsMap((prev) => ({
        ...prev,
        [room.id]: [
          {
            id: `g_${Date.now()}`,
            senderId: profile.uid,
            senderName: profile.displayName,
            giftType,
            coins: def.coins,
            hostShare: def.hostShare,
            singerShare: def.singerShare,
            ownerShare: def.ownerShare,
          },
          ...(prev[room.id] || []),
        ],
      }));
      showToast('গিফট পাঠানো হয়েছে');
    } finally {
      setBusy(false);
    }
  };

  const handleBuyCoinsBkash = async (coins: number, takaAmount: number, bkashNumber: string) => {
    if (!userData) return;
    setBusy(true);
    try {
      const updated = applyLocalCoinBuy(userData, coins, takaAmount, bkashNumber);
      setUserData(updated);
      showToast(`+${coins} কয়েন যোগ হয়েছে`);
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async (method: 'bKash' | 'Nagad', accountNumber: string, amountTaka: number) => {
    if (!userData) return;
    setBusy(true);
    try {
      const updated = applyLocalWithdrawal(userData, method, accountNumber, amountTaka);
      setUserData(updated);
      showToast(`${method} ${formatTaka(amountTaka)} আবেদন জমা হয়েছে`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAccount = async (details: { displayName: string; phone: string; city: string }) => {
    if (!userData) return;
    setBusy(true);
    try {
      const updated = applyLocalProfileUpdate(userData, details);
      setUserData(updated);
      showToast('তথ্য সংরক্ষিত হয়েছে');
    } finally {
      setBusy(false);
    }
  };

  const openModal = (modal: ActiveModalType, video?: CreatorVideoRecord) => {
    if (video) setSelectedVideo(video);
    setActiveModal(modal);
  };

  if (!sessionReady) {
    return <div className="min-h-screen bg-[#F0F4F9]" />;
  }

  if (adminLoggedIn) {
    return (
      <ErrorBoundary>
        <AdminPanel
          onLogout={() => {
            setAdminLoggedIn(false);
            setShowAdminLogin(false);
            syncAdminState();
          }}
          onDataChanged={syncAdminState}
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

  if (!account || !profile) {
    return (
      <ErrorBoundary>
        <LoginScreen
          onSuccess={handleLoginSuccess}
          onSecretAdminTrigger={triggerSecretAdmin}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F5F8F6] text-[#0E241C] flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/92 backdrop-blur-md border-b border-[#E0E8E3]">
          <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
            <button
              onClick={handleHeaderLogoClick}
              className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] rounded-lg select-none"
            >
              <EarnKoroLogo size={32} />
            </button>

            <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-[#4A6359]">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    page === item.id ? 'text-[#064E3B]' : 'hover:text-[#0E241C]'
                  }`}
                >
                  {item.labelBn}
                  {page === item.id && <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-[#064E3B]" />}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                onClick={() => setPage('wallet')}
                className="px-4 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-semibold font-mono tabular-nums hover:bg-[#047857] whitespace-nowrap shrink-0 min-h-[40px]"
              >
                {formatTaka(profile.pendingTaka + profile.availableTaka)}
              </button>
              {page === 'home' && (
                <button
                  type="button"
                  onClick={() => setShowDownloadModal(true)}
                  aria-label="App Download"
                  title="App Download"
                  className="w-8 h-8 rounded-full bg-[#059669] hover:bg-[#047857] active:scale-95 text-white flex items-center justify-center shrink-0 transition-all shadow-sm"
                >
                  <Download className="w-4 h-4 text-white" strokeWidth={2.25} />
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-12 space-y-5">
          {adminSettings.appNotice.trim() && (
            <div className="rounded-2xl bg-[#FEF9EB] border border-[#E8C158]/50 px-4 py-3 text-xs font-semibold text-[#7A5605]">
              {adminSettings.appNotice}
            </div>
          )}
          {page === 'home' && (
            <HomePage
              profile={profile}
              videos={videos}
              onNavigate={setPage}
              onOpenModal={openModal}
              onVideoLike={handleVideoLike}
              onVideoShare={handleVideoShare}
              onLoadComments={handleLoadComments}
              onAddComment={handleAddComment}
              onRequireAuth={() => setPage('profile')}
            />
          )}
          {page === 'earn' && (
            <EarnPage profile={profile} onOpenModal={openModal} />
          )}
          {page === 'adda' && (
            <AddaRoomPage
              profile={profile}
              rooms={addaRooms}
              busy={busy}
              onCreateRoom={handleCreateAddaRoom}
              onJoinRoom={handleJoinAddaRoom}
              onKickUser={handleKickAddaUser}
              onLoadRoomFeed={async (roomId) => ({
                messages: roomMessagesMap[roomId] || [],
                gifts: roomGiftsMap[roomId] || [],
              })}
              onSendRoomMessage={async (roomId, text) => {
                const msg: AddaMessageRecord = {
                  id: `m_${Date.now()}`,
                  senderId: profile.uid,
                  senderName: profile.displayName,
                  kind: 'message',
                  text,
                };
                setRoomMessagesMap((prev) => ({
                  ...prev,
                  [roomId]: [...(prev[roomId] || []), msg],
                }));
                return msg;
              }}
              onSendGift={handleSendAddaGift}
              onBuyCoinsBkash={handleBuyCoinsBkash}
              onRequireAuth={() => setPage('profile')}
            />
          )}
          {page === 'wallet' && (
            <WalletPage
              profile={profile}
              transactions={transactions}
              withdrawals={withdrawals}
              adminSettings={adminSettings}
              busy={busy}
              onRequireAuth={() => setPage('profile')}
              onWithdraw={handleWithdraw}
              onOpenAdda={() => setPage('adda')}
            />
          )}
          {page === 'profile' && (
            <ProfilePage
              profile={profile}
              busy={busy}
              onSaveAccount={handleSaveAccount}
              onRequireAuth={() => setPage('profile')}
              onSignOut={handleSignOut}
            />
          )}
        </main>

        <footer className="hidden lg:block border-t border-[#E0E8E3] bg-white">
          <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-4 text-xs text-[#4A6359]">
            <EarnKoroLogo size={24} />
            <p>১০০০ পয়েন্ট = ১০০ টাকা • পরের মাসের ১০ তারিখ • bKash / Nagad</p>
            <p>১ মোবাইল = ১ অ্যাকাউন্ট • VPN নিষেধ</p>
          </div>
        </footer>

        {/* Mobile Bottom Tab Bar */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#E0E8E3] pb-safe">
          <div className="grid grid-cols-5 h-full items-center">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  className={`flex flex-col items-center justify-center h-full gap-0.5 min-w-[44px] transition-colors ${
                    active ? 'text-[#064E3B]' : 'text-[#61786F]'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                  <span className="text-[11px] font-semibold tracking-tight truncate max-w-full px-1">
                    {item.labelBn}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        <EarnModals
          activeModal={activeModal}
          selectedVideo={selectedVideo}
          profile={profile}
          adminSurveys={adminSurveys}
          busy={busy}
          onClose={() => setActiveModal(null)}
          onRequireAuth={() => setPage('profile')}
          onGrantReward={handleGrantReward}
          onVideoView={handleVideoView}
          onVideoLike={handleVideoLike}
        />

        {showDownloadModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={() => setShowDownloadModal(false)}
          >
            <div
              className="relative w-full max-w-xs rounded-2xl bg-white p-6 shadow-2xl border border-[#E0E8E3] text-center space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowDownloadModal(false)}
                aria-label="Close"
                className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center text-[#61786F] hover:bg-[#F1F5F3] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex flex-col items-center gap-3 pt-1">
                <EarnKoroLogo size={44} showWordmark={false} />
                <div>
                  <h2 className="text-lg font-bold text-[#0E241C]">App Download</h2>
                  <p className="text-xs text-[#4A6359] mt-1">EarnKoro • অ্যান্ড্রয়েড অ্যাপ</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadApp}
                className="w-full py-2.5 px-4 rounded-xl bg-[#059669] hover:bg-[#047857] active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-sm"
              >
                <Download className="w-4 h-4 text-white" strokeWidth={2.25} />
                <span>Download</span>
              </button>
            </div>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#04241B] text-white text-xs font-semibold shadow-xl border border-white/10 whitespace-nowrap max-w-[92vw] truncate">
            {toast}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
