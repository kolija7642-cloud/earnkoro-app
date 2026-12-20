import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Heart,
  Play,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  APP_INSTALL_OFFERS,
  BORO_SURVEY_DAILY_LIMIT,
  BORO_SURVEY_QUESTIONS,
  FEED_THEMES,
  GAME_LEVELS,
} from '../lib/catalog';
import type { CreatorVideoRecord, UserProfile } from '../lib/dataService';
import type { AdminSurveyItem } from '../lib/adminStore';

export type ActiveModalType =
  | null
  | 'boro_survey'
  | 'app_install'
  | 'game_task'
  | 'refer'
  | 'video_watch';

interface EarnModalsProps {
  activeModal: ActiveModalType;
  selectedVideo: CreatorVideoRecord | null;
  profile: UserProfile | null;
  adminSurveys?: AdminSurveyItem[];
  busy: boolean;
  onClose: () => void;
  onRequireAuth: () => void;
  onGrantReward: (opts: {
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
  }) => Promise<void>;
  onVideoView: (videoId: string) => Promise<void>;
  onVideoLike: (videoId: string) => Promise<void>;
}

const ModalShell: React.FC<{
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, subtitle, onClose, children }) => (
  <div
    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#041A13]/65 backdrop-blur-sm p-0 sm:p-4"
    onClick={onClose}
  >
    <div
      className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl border border-[#E0E8E3] shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-10 h-1 bg-[#D2DDD7] rounded-full mx-auto mt-3 sm:hidden" />
      <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3 border-b border-[#E9F0EC]">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-[#0E241C] leading-snug">{title}</h3>
          {subtitle && <p className="text-xs text-[#4A6359] mt-0.5">{subtitle}</p>}
        </div>
        <button
          onClick={onClose}
          aria-label="বন্ধ করুন"
          className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#4A6359] hover:bg-[#F2F6F4] hover:text-[#0E241C] transition-colors shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </div>
  </div>
);

export const EarnModals: React.FC<EarnModalsProps> = ({
  activeModal,
  selectedVideo,
  profile,
  adminSurveys,
  busy,
  onClose,
  onRequireAuth,
  onGrantReward,
  onVideoView,
  onVideoLike,
}) => {
  const [boroStep, setBoroStep] = useState(0);
  const [boroReward, setBoroReward] = useState<number | null>(null);

  const [installingId, setInstallingId] = useState<string | null>(null);
  const [readyAppId, setReadyAppId] = useState<string | null>(null);
  const [claimedApps, setClaimedApps] = useState<string[]>([]);

  const [levelIdx, setLevelIdx] = useState(0);
  const [taps, setTaps] = useState(0);
  const [targetPos, setTargetPos] = useState({ x: 50, y: 50 });
  const [levelDone, setLevelDone] = useState(false);
  const [levelClaimed, setLevelClaimed] = useState(false);

  const [copiedCode, setCopiedCode] = useState(false);
  const [refInput, setRefInput] = useState('');
  const [refFriends, setRefFriends] = useState(5);
  const [refAvgEarn, setRefAvgEarn] = useState(600);
  const [refApplied, setRefApplied] = useState(false);

  const [watchSec, setWatchSec] = useState(0);
  const [likedLocal, setLikedLocal] = useState(false);
  const viewSentRef = useRef<string | null>(null);

  useEffect(() => {
    setBoroStep(0);
    setBoroReward(null);
    setInstallingId(null);
    setReadyAppId(null);
    setTaps(0);
    setLevelDone(false);
    setLevelClaimed(false);
    setCopiedCode(false);
    setRefApplied(false);
    setWatchSec(0);
    setLikedLocal(false);
    viewSentRef.current = null;
  }, [activeModal, selectedVideo?.id]);

  useEffect(() => {
    if (activeModal !== 'video_watch' || !selectedVideo) return;
    if (watchSec >= 8) {
      if (
        selectedVideo.id &&
        !selectedVideo.id.startsWith('curated_') &&
        viewSentRef.current !== selectedVideo.id &&
        profile
      ) {
        viewSentRef.current = selectedVideo.id;
        void onVideoView(selectedVideo.id);
      }
      return;
    }
    const t = window.setTimeout(() => setWatchSec((s) => s + 1), 1000);
    return () => window.clearTimeout(t);
  }, [activeModal, selectedVideo, watchSec, profile, onVideoView]);

  if (!activeModal) return null;

  const ensureAuth = (): boolean => {
    if (!profile) {
      onRequireAuth();
      return false;
    }
    return true;
  };

  if (activeModal === 'boro_survey') {
    const activeSurveys = (adminSurveys ?? []).filter((s) => s.enabled);
    const surveyList =
      activeSurveys.length > 0
        ? activeSurveys.map((s) => ({
            qBn: s.question,
            optionsBn: s.options,
            rewardTaka: s.rewardTaka,
            dailyLimit: s.dailyLimit,
          }))
        : BORO_SURVEY_QUESTIONS.map((q) => ({
            qBn: q.qBn,
            optionsBn: q.optionsBn,
            rewardTaka: 0,
            dailyLimit: BORO_SURVEY_DAILY_LIMIT,
          }));
    const dailyCap = surveyList[0]?.dailyLimit ?? BORO_SURVEY_DAILY_LIMIT;
    const used = profile?.boroSurveyCount ?? 0;
    const allOff = adminSurveys !== undefined && activeSurveys.length === 0;
    const limitReached = used >= dailyCap;
    const q = surveyList[Math.min(boroStep, surveyList.length - 1)];
    return (
      <ModalShell
        title="বড় সার্ভে"
        subtitle={`দৈনিক ${dailyCap}টি • ১৫০ – ৪০০ টাকা • ${Math.min(used, dailyCap)}/${dailyCap}`}
        onClose={onClose}
      >
        {allOff ? (
          <div className="text-center py-6 space-y-2">
            <p className="text-base font-bold text-[#0E241C]">এই মুহূর্তে সার্ভে বন্ধ আছে</p>
            <p className="text-xs text-[#4A6359]">পরে আবার চেষ্টা করুন।</p>
          </div>
        ) : limitReached ? (
          <div className="text-center py-6 space-y-2">
            <p className="text-base font-bold text-[#0E241C]">আজকের সীমা শেষ ({dailyCap}/{dailyCap})</p>
            <p className="text-xs text-[#4A6359]">আগামীকাল আবার আসবে।</p>
          </div>
        ) : boroReward !== null ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#ECFDF5] text-[#047857] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <p className="text-3xl font-extrabold font-mono text-[#064E3B] tabular-nums">+৳{boroReward}</p>
              <p className="text-xs text-[#4A6359] mt-1">পেন্ডিং ব্যালেন্সে যোগ হয়েছে</p>
            </div>
            <button
              onClick={onClose}
              className="w-full py-3 rounded-xl bg-[#064E3B] text-white font-semibold text-sm hover:bg-[#047857]"
            >
              সম্পন্ন
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[#4A6359]">
              <span>প্রশ্ন {boroStep + 1} / {surveyList.length}</span>
              <span className="font-mono font-bold text-[#047857]">
                {q.rewardTaka > 0 ? `৳${q.rewardTaka}` : '৳১৫০–৳৪০০'}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#E9F0EC] overflow-hidden">
              <div
                className="h-full bg-[#047857] transition-all duration-200"
                style={{ width: `${((boroStep + 1) / surveyList.length) * 100}%` }}
              />
            </div>
            <p className="text-base font-semibold text-[#0E241C]">{q.qBn}</p>
            <div className="space-y-2.5 pt-1">
              {q.optionsBn.map((opt) => (
                <button
                  key={opt}
                  disabled={busy}
                  onClick={async () => {
                    if (boroStep + 1 < surveyList.length) {
                      setBoroStep(boroStep + 1);
                    } else {
                      if (!ensureAuth()) return;
                      const tiers = [150, 200, 250, 300, 350, 400];
                      const chosen =
                        q.rewardTaka > 0
                          ? q.rewardTaka
                          : tiers[Math.floor(Math.random() * tiers.length)];
                      await onGrantReward({
                        taskKey: 'boro_survey',
                        txType: 'earn',
                        title: `বড় সার্ভে #${used + 1}`,
                        pointsDelta: 0,
                        directTakaDelta: chosen,
                        counterField: 'boroSurveyCount',
                      });
                      setBoroReward(chosen);
                    }
                  }}
                  className="w-full text-left px-4 py-3.5 rounded-xl border border-[#DCE6E0] text-sm font-medium text-[#0E241C] hover:border-[#047857] hover:bg-[#ECFDF5]/60 transition-colors min-h-[48px]"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}
      </ModalShell>
    );
  }

  if (activeModal === 'app_install') {
    const startInstall = (appId: string) => {
      if (!ensureAuth()) return;
      setInstallingId(appId);
      setReadyAppId(null);
      window.setTimeout(() => {
        setInstallingId(null);
        setReadyAppId(appId);
      }, 2200);
    };

    return (
      <ModalShell
        title="অ্যাপ ইনস্টল"
        subtitle="প্রতি অ্যাপ • ৮০ টাকা"
        onClose={onClose}
      >
        <div className="space-y-3">
          {APP_INSTALL_OFFERS.map((app) => {
            const done = claimedApps.includes(app.id);
            const installing = installingId === app.id;
            const ready = readyAppId === app.id;
            return (
              <div
                key={app.id}
                className="rounded-2xl border border-[#E0E8E3] p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0E241C] truncate">{app.nameBn}</p>
                  <p className="text-xs text-[#4A6359] mt-0.5">
                    • {app.sizeBn} • <span className="font-mono font-bold text-[#B8860B]">৳{app.rewardTaka}</span>
                  </p>
                </div>
                {done ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#047857] shrink-0">
                    <CheckCircle2 className="w-4 h-4" /> সম্পন্ন
                  </span>
                ) : ready ? (
                  <button
                    disabled={busy}
                    onClick={async () => {
                      if (!ensureAuth()) return;
                      await onGrantReward({
                        taskKey: 'app_install',
                        txType: 'earn',
                        title: `অ্যাপ ইনস্টল: ${app.nameBn}`,
                        pointsDelta: 0,
                        directTakaDelta: app.rewardTaka,
                        counterField: 'videoWatchCount',
                      });
                      setClaimedApps((prev) => [...prev, app.id]);
                      setReadyAppId(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#C8961E] text-[#052218] text-xs font-bold hover:bg-[#E8C158] shrink-0"
                  >
                    +৳৮০ নিন
                  </button>
                ) : (
                  <button
                    disabled={installing || Boolean(installingId)}
                    onClick={() => startInstall(app.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#047857] disabled:opacity-50 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {installing ? 'হচ্ছে...' : 'ইনস্টল'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'game_task') {
    const lvl = GAME_LEVELS[levelIdx % GAME_LEVELS.length];
    const handleTap = () => {
      if (levelDone) return;
      const next = taps + 1;
      setTaps(next);
      setTargetPos({ x: 16 + Math.random() * 68, y: 18 + Math.random() * 64 });
      if (next >= lvl.targetTaps) {
        setLevelDone(true);
      }
    };

    return (
      <ModalShell
        title="গেম টাস্ক"
        subtitle={`${lvl.titleBn} • সম্পন্ন করলে ৳${lvl.rewardTaka}`}
        onClose={onClose}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
            <span className="text-[#4A6359]">
              ট্যাপ: <strong className="text-[#0E241C]">{taps}/{lvl.targetTaps}</strong>
            </span>
            <span className="text-[#B8860B] font-bold">পুরস্কার: ৳{lvl.rewardTaka}</span>
          </div>

          <div className="relative h-64 rounded-2xl bg-[#04241B] overflow-hidden border border-[#0B3E2F]">
            {!levelDone ? (
              <button
                onClick={handleTap}
                aria-label="ট্যাপ করুন"
                style={{ left: `${targetPos.x}%`, top: `${targetPos.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-gradient-to-br from-[#F4D57B] to-[#B8860B] text-[#052218] font-extrabold text-2xl shadow-lg active:scale-90 transition-transform flex items-center justify-center"
              >
                ৳
              </button>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <p className="text-xs text-[#E8C158] font-semibold">{lvl.titleBn} সম্পন্ন</p>
                <p className="text-3xl font-extrabold font-mono text-white tabular-nums">+৳{lvl.rewardTaka}</p>
                <div className="flex items-center gap-2.5">
                  {!levelClaimed ? (
                    <button
                      disabled={busy}
                      onClick={async () => {
                        if (!ensureAuth()) return;
                        await onGrantReward({
                          taskKey: 'game_task',
                          txType: 'earn',
                          title: `গেম ${lvl.titleBn} সম্পন্ন`,
                          pointsDelta: 0,
                          directTakaDelta: lvl.rewardTaka,
                          counterField: 'gamePlayCount',
                        });
                        setLevelClaimed(true);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#059669] text-white font-semibold text-sm hover:bg-[#047857]"
                    >
                      টাকা নিন
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setLevelIdx((i) => i + 1);
                        setTaps(0);
                        setLevelDone(false);
                        setLevelClaimed(false);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#C8961E] text-[#052218] font-bold text-sm hover:bg-[#E8C158]"
                    >
                      পরের লেভেল
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'refer') {
    const code = profile?.referralCode || 'EARNKORO';
    const baseBonus = refFriends * 50;
    const commBonus = Math.round(refFriends * refAvgEarn * 0.05);
    return (
      <ModalShell
        title="রেফার"
        subtitle="৫০ টাকা + ৭ দিন ৫% কমিশন"
        onClose={onClose}
      >
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#064E3B] p-4 text-white flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#E8C158] font-medium">রেফার কোড</p>
              <p className="text-xl font-extrabold font-mono tracking-wider mt-0.5">{code}</p>
            </div>
            <button
              onClick={() => {
                void navigator.clipboard?.writeText(code);
                setCopiedCode(true);
                window.setTimeout(() => setCopiedCode(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C8961E] text-[#052218] text-xs font-bold hover:bg-[#E8C158] shrink-0"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'কপি হয়েছে' : 'কপি'}
            </button>
          </div>

          <div className="space-y-3 border-b border-[#E9F0EC] pb-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[#4A6359]">
                <span>রেফার সংখ্যা</span>
                <span className="font-mono font-bold text-[#0E241C] tabular-nums">{refFriends}</span>
              </div>
              <input type="range" min={1} max={50} value={refFriends} onChange={(e) => setRefFriends(Number(e.target.value))} className="w-full accent-[#047857]" />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[#4A6359]">
                <span>বন্ধুপ্রতি ৭ দিনের আয়</span>
                <span className="font-mono font-bold text-[#0E241C] tabular-nums">৳{refAvgEarn}</span>
              </div>
              <input type="range" min={100} max={3000} step={100} value={refAvgEarn} onChange={(e) => setRefAvgEarn(Number(e.target.value))} className="w-full accent-[#C8961E]" />
            </div>
            <div className="flex items-center justify-between pt-1 text-sm">
              <span className="text-[#4A6359]">৳{baseBonus} + ৫% (৳{commBonus})</span>
              <span className="font-mono font-extrabold text-[#064E3B] tabular-nums text-base">৳{(baseBonus + commBonus).toLocaleString()}</span>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#0E241C]">বন্ধুর রেফার কোড</label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={16}
                value={refInput}
                onChange={(e) => setRefInput(e.target.value.toUpperCase())}
                placeholder="EK123456"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DCE6E0] text-sm font-mono uppercase focus:outline-none focus:border-[#047857]"
              />
              <button
                disabled={busy || refInput.trim().length < 4 || refApplied}
                onClick={async () => {
                  if (!ensureAuth()) return;
                  await onGrantReward({
                    taskKey: 'referral_bonus',
                    txType: 'referral',
                    title: `রেফার (${refInput.trim()})`,
                    pointsDelta: 0,
                    directTakaDelta: 50,
                    isReferral: true,
                    referralCodeUsed: refInput.trim(),
                  });
                  setRefApplied(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#047857] disabled:opacity-45 shrink-0"
              >
                {refApplied ? <Sparkles className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                {refApplied ? '+৳৫০ যোগ' : 'প্রয়োগ'}
              </button>
            </div>
          </div>
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'video_watch' && selectedVideo) {
    const theme = FEED_THEMES[selectedVideo.themeIndex % FEED_THEMES.length];
    const progress = Math.min(100, (watchSec / 8) * 100);
    return (
      <ModalShell
        title={selectedVideo.title}
        subtitle={selectedVideo.creatorName}
        onClose={onClose}
      >
        <div className="space-y-4">
          <div className="relative h-72 rounded-2xl overflow-hidden bg-[#06241B]">
            <img
              src={theme.image}
              alt={selectedVideo.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
            <div className="absolute top-3 right-3">
              <button
                onClick={async () => {
                  if (likedLocal) return;
                  setLikedLocal(true);
                  if (profile && !selectedVideo.id.startsWith('curated_')) {
                    await onVideoLike(selectedVideo.id);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/50 backdrop-blur-sm text-white text-xs font-semibold"
              >
                <Heart className={`w-3.5 h-3.5 ${likedLocal ? 'fill-rose-500 text-rose-500' : ''}`} />
                {(selectedVideo.likes + (likedLocal ? 1 : 0)).toLocaleString()}
              </button>
            </div>
            <div className="absolute bottom-3 left-3 right-3 text-white space-y-2">
              <p className="text-xs text-white/85">{selectedVideo.caption}</p>
              <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden">
                <div className="h-full bg-[#E8C158] transition-all duration-500" style={{ width: `${progress}%` }} />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-white/80">
                <span className="inline-flex items-center gap-1"><Play className="w-3 h-3" /> {watchSec}/8 সে.</span>
                <span>{selectedVideo.views.toLocaleString()} ভিউ</span>
              </div>
            </div>
          </div>
        </div>
      </ModalShell>
    );
  }

  return null;
};
