import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  Briefcase,
  ClipboardCheck,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  Gift,
  Image as ImageIcon,
  Keyboard,
  Loader2,
  Play,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Table2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  api,
  type BitLabsStatus,
  type BitLabsSurveyItem,
  type PartnerItem,
  type ServerUser,
  type TaskItem,
  type TheoremReachStatus,
} from '../../lib/api';
import {
  SUBMISSION_STATUS_LABEL,
  categoryLabel,
  formatDateTime,
  formatPts,
  type Lang,
} from '../../lib/i18n';

interface TasksPageProps {
  lang: Lang;
  userId?: string;
  initialTab?: 'micro' | 'partners' | 'videos';
  initialCategory?: string;
  onUserUpdated: (user: ServerUser) => void;
  onToast: (msg: string) => void;
}

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

const TECHNICAL_TERM_RE =
  /api[_\s-]?key|secret|s2s|hmac|signature|postback|callback|env|vercel|firestore|postgres|supabase|database|theoremreach_|bitlabs_|missing[_\s-]?var|unconfigured|persisted/i;

function sanitizeUserError(message: string, fallback: string): string {
  if (!message || TECHNICAL_TERM_RE.test(message)) {
    return fallback;
  }
  return message;
}

const DARK_STATUS_TONE: Record<string, string> = {
  pending_review: 'text-amber-400',
  approved: 'text-emerald-400',
  rejected: 'text-rose-400',
  revision_requested: 'text-sky-400',
};

function getTaskCategoryIcon(category: string): React.ElementType {
  switch (category) {
    case 'typing':
    case 'text_correction':
      return Keyboard;
    case 'data_entry':
    case 'excel_formatting':
      return Table2;
    case 'pdf_to_word':
    case 'document_formatting':
      return FileText;
    case 'image_to_text':
      return ImageIcon;
    case 'transcription':
      return AudioLines;
    case 'verification':
      return ShieldCheck;
    case 'surveys':
      return ClipboardCheck;
    case 'offers':
      return Gift;
    case 'watch_videos':
      return PlayCircle;
    default:
      return Briefcase;
  }
}

const PartnerSurveyIcon: React.FC<{ iconUrl?: string; fallbackIcon?: React.ElementType }> = ({
  iconUrl,
  fallbackIcon: FallbackIcon = ClipboardCheck,
}) => {
  const [failed, setFailed] = useState(false);

  if (!iconUrl || failed) {
    return (
      <span className="w-10 h-10 rounded-xl bg-[#D4AF37]/12 text-[#E8C158] flex items-center justify-center shrink-0">
        <FallbackIcon className="w-5 h-5" strokeWidth={2} />
      </span>
    );
  }

  return (
    <span className="w-10 h-10 rounded-xl bg-[#1E1E22] border border-[#26262B] flex items-center justify-center shrink-0 overflow-hidden p-1.5">
      <img
        src={iconUrl}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </span>
  );
};

export const TasksPage: React.FC<TasksPageProps> = ({
  lang,
  userId,
  initialTab = 'micro',
  initialCategory = 'all',
  onUserUpdated,
  onToast,
}) => {
  const bn = lang === 'bn';
  const [tab, setTab] = useState<'micro' | 'partners' | 'videos'>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategory);

  const [microTasks, setMicroTasks] = useState<TaskItem[]>([]);
  const [videoTasks, setVideoTasks] = useState<TaskItem[]>([]);
  const [availableCategories, setAvailableCategories] = useState<{ category: string; count: number }[]>([]);
  const [mySubmissions, setMySubmissions] = useState<
    {
      id: string;
      taskId: string;
      taskTitle: string;
      taskTitleBn: string;
      status: string;
      reviewNote: string;
      rewardedPoints: number;
      attachmentName?: string;
      createdAt: string;
      updatedAt: string;
    }[]
  >([]);
  const [partners, setPartners] = useState<PartnerItem[]>([]);
  const [trStatus, setTrStatus] = useState<TheoremReachStatus | null>(null);
  const [trLaunching, setTrLaunching] = useState(false);
  const [trLaunchUrl, setTrLaunchUrl] = useState<string | null>(null);
  const [trLaunchFetchedAt, setTrLaunchFetchedAt] = useState<number>(0);
  const [trLaunchError, setTrLaunchError] = useState('');
  const [blStatus, setBlStatus] = useState<BitLabsStatus | null>(null);
  const [blSurveys, setBlSurveys] = useState<BitLabsSurveyItem[]>([]);
  const [blLaunchUrl, setBlLaunchUrl] = useState<string | null>(null);
  const [blLoading, setBlLoading] = useState(false);
  const [blFetchedOnce, setBlFetchedOnce] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Task submission modal
  const [activeTask, setActiveTask] = useState<TaskItem | null>(null);
  const [workText, setWorkText] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; mime: string; dataUrl: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Video player modal with verified server-side session
  const [activeVideo, setActiveVideo] = useState<TaskItem | null>(null);
  const [videoSessionId, setVideoSessionId] = useState<string | null>(null);
  const [videoRequiredSec, setVideoRequiredSec] = useState(30);
  const [videoElapsedSec, setVideoElapsedSec] = useState(0);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoError, setVideoError] = useState('');
  const timerRef = useRef<number | null>(null);

  const loadAll = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (opts?.silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const [microRes, videoRes, partnerRes, liveTrStatus, liveBlStatus] = await Promise.all([
          api.tasks({ type: 'micro' }),
          api.tasks({ type: 'video' }),
          api.partners(),
          api.theoremReachStatus().catch(() => null),
          api.bitLabsStatus().catch(() => null),
        ]);
        setMicroTasks(microRes.tasks);
        setAvailableCategories(microRes.availableCategories.filter((c) => c.category !== 'watch_videos'));
        setMySubmissions(microRes.mySubmissions);
        setVideoTasks(videoRes.tasks);
        setPartners(partnerRes.partners);
        setTrStatus(liveTrStatus);
        setBlStatus(liveBlStatus);
      } catch (err) {
        const raw = err instanceof Error ? err.message : '';
        setError(
          sanitizeUserError(
            raw,
            bn ? 'কাজগুলো লোড করা যায়নি। আবার চেষ্টা করুন।' : 'Unable to load tasks right now. Please try again.'
          )
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [bn]
  );

  const loadBitLabsSurveys = useCallback(async () => {
    setBlLoading(true);
    setBlFetchedOnce(true);
    try {
      const res = await api.bitLabsSurveys(userId);
      setBlSurveys(Array.isArray(res.surveys) ? res.surveys : []);
      setBlLaunchUrl(res.launchUrl || null);
    } catch {
      setBlSurveys([]);
      setBlLaunchUrl(null);
    } finally {
      setBlLoading(false);
    }
  }, [userId]);

  const prepareTheoremReachLaunch = useCallback(
    async (notify = false) => {
      setTrLaunching(true);
      setTrLaunchError('');
      try {
        const res = await api.launchTheoremReach(userId);
        setTrLaunchUrl(res.launchUrl);
        setTrLaunchFetchedAt(Date.now());
        if (notify) {
          onToast(
            bn
              ? 'সার্ভে প্রস্তুত হয়েছে। খুলতে Start Task বাটনে চাপুন।'
              : 'Surveys are ready. Tap Start Task to begin.'
          );
        }
      } catch (err) {
        setTrLaunchUrl(null);
        const raw = err instanceof Error ? err.message : '';
        setTrLaunchError(
          sanitizeUserError(
            raw,
            bn ? 'এই মুহূর্তে সার্ভে খোলা যাচ্ছে না।' : 'Surveys are temporarily unavailable.'
          )
        );
      } finally {
        setTrLaunching(false);
      }
    },
    [bn, onToast, userId]
  );

  const isTrConfigured = Boolean(
    trStatus?.configured || partners.some((p) => p.id === 'theoremreach' && p.status === 'active')
  );
  const isBlConfigured = Boolean(
    blStatus?.configured || partners.some((p) => p.id === 'bitlabs' && p.status === 'active')
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadAll({ silent: true });
      if (tab === 'partners') {
        const tasks: Promise<unknown>[] = [];
        if (isBlConfigured) {
          tasks.push(loadBitLabsSurveys());
        }
        if (isTrConfigured) {
          tasks.push(prepareTheoremReachLaunch(false));
        }
        if (tasks.length > 0) {
          await Promise.allSettled(tasks);
        }
      }
    } finally {
      setRefreshing(false);
    }
  }, [loadAll, tab, isBlConfigured, isTrConfigured, loadBitLabsSurveys, prepareTheoremReachLaunch]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Auto-prefetch signed TheoremReach launch link when Surveys & Offers tab is visible and configured
  useEffect(() => {
    if (tab !== 'partners' || !isTrConfigured || trLaunching || trLaunchError) return;
    const isFresh = trLaunchUrl && Date.now() - trLaunchFetchedAt < 4 * 60 * 1000;
    if (!isFresh) {
      void prepareTheoremReachLaunch(false);
    }
  }, [tab, isTrConfigured, trLaunchUrl, trLaunchFetchedAt, trLaunching, trLaunchError, prepareTheoremReachLaunch]);

  // Auto-load live BitLabs surveys once when Surveys & Offers tab is opened and configured
  useEffect(() => {
    if (tab !== 'partners' || !isBlConfigured || blLoading || blFetchedOnce) return;
    void loadBitLabsSurveys();
  }, [tab, isBlConfigured, blLoading, blFetchedOnce, loadBitLabsSurveys]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setCategoryFilter(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const filteredMicroTasks =
    categoryFilter === 'all'
      ? microTasks
      : microTasks.filter((t) => t.category === categoryFilter);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setSubmitError(bn ? 'ফাইলের সাইজ সর্বোচ্চ ২ MB।' : 'File size must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachment({
        name: file.name,
        mime: file.type || 'application/octet-stream',
        dataUrl: String(reader.result || ''),
      });
      setSubmitError('');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask) return;
    setSubmitError('');
    if (!workText.trim() && !attachment) {
      setSubmitError(bn ? 'কাজের লেখা দিন অথবা ফাইল আপলোড করুন।' : 'Enter your completed work or attach a file.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.submitTask(activeTask.id, {
        textContent: workText.trim(),
        attachmentName: attachment?.name,
        attachmentMime: attachment?.mime,
        attachmentDataUrl: attachment?.dataUrl,
      });
      if (res.user) onUserUpdated(res.user);
      setActiveTask(null);
      setWorkText('');
      setAttachment(null);
      onToast(bn ? 'কাজ পর্যালোচনার জন্য জমা হয়েছে।' : 'Work submitted for review.');
      await loadAll({ silent: true });
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setSubmitError(
        sanitizeUserError(raw, bn ? 'কাজ জমা দেওয়া যায়নি। আবার চেষ্টা করুন।' : 'Submission failed. Please try again.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const startVideoTask = async (vid: TaskItem) => {
    setActiveVideo(vid);
    setVideoError('');
    setVideoElapsedSec(0);
    setVideoSessionId(null);
    if (timerRef.current) window.clearInterval(timerRef.current);
    setVideoBusy(true);
    try {
      const session = await api.startVideo(vid.id);
      setVideoSessionId(session.sessionId);
      setVideoRequiredSec(session.requiredSeconds);
      timerRef.current = window.setInterval(() => {
        setVideoElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setVideoError(
        sanitizeUserError(raw, bn ? 'ভিডিও সেশন শুরু করা যায়নি।' : 'Unable to start video right now.')
      );
    } finally {
      setVideoBusy(false);
    }
  };

  const closeVideoModal = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setActiveVideo(null);
    setVideoSessionId(null);
    setVideoElapsedSec(0);
    setVideoError('');
  };

  const claimVideoReward = async () => {
    if (!activeVideo || !videoSessionId) return;
    setVideoBusy(true);
    setVideoError('');
    try {
      const res = await api.completeVideo(activeVideo.id, videoSessionId);
      onUserUpdated(res.user);
      onToast(
        bn
          ? `+${res.rewardedPoints} পয়েন্ট আপনার ব্যালেন্সে যোগ হয়েছে!`
          : `+${res.rewardedPoints} points added to your balance!`
      );
      closeVideoModal();
      await loadAll({ silent: true });
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setVideoError(
        sanitizeUserError(raw, bn ? 'রিওয়ার্ড সংগ্রহ করা যায়নি। আবার চেষ্টা করুন।' : 'Unable to claim reward right now.')
      );
    } finally {
      setVideoBusy(false);
    }
  };

  const videoProgress = Math.min(100, Math.round((videoElapsedSec / Math.max(1, videoRequiredSec)) * 100));

  // Build real, user-facing partner opportunities only (no unconfigured partners or technical diagnostics)
  const showTheoremReachCard = isTrConfigured && Boolean(trLaunchUrl);
  const showBitLabsWallCard = isBlConfigured && Boolean(blLaunchUrl);
  const partnerSurveysLoading =
    tab === 'partners' &&
    ((isBlConfigured && blLoading && blSurveys.length === 0 && !blLaunchUrl) ||
      (isTrConfigured && trLaunching && !trLaunchUrl));
  const totalLivePartnerItems =
    (showTheoremReachCard ? 1 : 0) + (showBitLabsWallCard ? 1 : 0) + blSurveys.length;

  const isBusyRefreshing = refreshing || (tab === 'partners' && (blLoading || trLaunching));

  return (
    <div className="space-y-6 ek-page-enter">
      {/* Header & Three Clear Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F5F5F5] tracking-tight">
            {bn ? 'কাজ ও আয়' : 'Tasks'}
          </h1>
          <p className="text-xs sm:text-sm text-[#A1A1AA]">
            {bn
              ? 'উপলব্ধ কাজ সম্পন্ন করে সরাসরি পুরস্কার অর্জন করুন।'
              : 'Complete available tasks to earn verified rewards.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={isBusyRefreshing || loading}
          aria-label={bn ? 'রিফ্রেশ' : 'Refresh'}
          className="self-start sm:self-auto inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#171719] hover:bg-[#1E1E22] border border-[#26262B] hover:border-[#D4AF37]/50 text-xs font-semibold text-[#E4E4E7] hover:text-[#E8C158] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isBusyRefreshing ? 'animate-spin' : ''}`} />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      {/* Gold-Highlighted Segmented Tabs */}
      <div className="w-full sm:w-auto sm:inline-flex grid grid-cols-3 items-center gap-1 p-1 rounded-2xl bg-[#171719] border border-[#26262B]">
        {(
          [
            { id: 'micro', en: 'Micro Jobs', bn: 'মাইক্রো জব' },
            { id: 'partners', en: 'Surveys & Offers', bn: 'সার্ভে ও অফার' },
            { id: 'videos', en: 'Watch Videos', bn: 'ভিডিও দেখুন' },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[42px] px-2.5 sm:px-5 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap truncate transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                active
                  ? 'bg-[#D4AF37] text-[#0B0B0D] shadow-[0_6px_18px_-6px_rgba(212,175,55,0.55)]'
                  : 'text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22]'
              }`}
            >
              {bn ? item.bn : item.en}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          <div className="h-44 bg-[#171719] rounded-2xl border border-[#26262B]" />
          <div className="h-44 bg-[#171719] rounded-2xl border border-[#26262B]" />
          <div className="h-44 bg-[#171719] rounded-2xl border border-[#26262B] hidden lg:block" />
        </div>
      ) : error ? (
        <div className="bg-[#171719] rounded-3xl border border-[#D4AF37]/20 p-8 sm:p-10 text-center space-y-4">
          <p className="text-sm font-semibold text-rose-400">{error}</p>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs font-bold transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{bn ? 'আবার চেষ্টা করুন' : 'Refresh'}</span>
          </button>
        </div>
      ) : (
        <>
          {/* MICRO JOBS TAB */}
          {tab === 'micro' && (
            <div className="space-y-6">
              {availableCategories.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`h-9 px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                      categoryFilter === 'all'
                        ? 'bg-[#D4AF37]/20 border border-[#D4AF37]/60 text-[#E8C158]'
                        : 'bg-[#171719] border border-[#26262B] text-[#A1A1AA] hover:text-[#F5F5F5] hover:border-[#3F3F46]'
                    }`}
                  >
                    {bn ? 'সব বিভাগ' : 'All'}
                  </button>
                  {availableCategories.map((c) => (
                    <button
                      key={c.category}
                      type="button"
                      onClick={() => setCategoryFilter(c.category)}
                      className={`h-9 px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                        categoryFilter === c.category
                          ? 'bg-[#D4AF37]/20 border border-[#D4AF37]/60 text-[#E8C158]'
                          : 'bg-[#171719] border border-[#26262B] text-[#A1A1AA] hover:text-[#F5F5F5] hover:border-[#3F3F46]'
                      }`}
                    >
                      {categoryLabel(c.category, lang)} ({c.count})
                    </button>
                  ))}
                </div>
              )}

              {filteredMicroTasks.length === 0 ? (
                <div className="bg-[#171719] rounded-3xl border border-[#D4AF37]/20 p-8 sm:p-12 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/12 text-[#E8C158] flex items-center justify-center mx-auto">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-base font-bold text-[#F5F5F5]">
                      {bn ? 'এই মুহূর্তে কোনো মাইক্রো জব নেই' : 'No micro jobs available right now'}
                    </h2>
                    <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto leading-relaxed">
                      {bn
                        ? 'নতুন কাজ যুক্ত হলে এখানে দেখা যাবে। পুনরায় যাচাই করতে রিফ্রেশ করুন।'
                        : 'New tasks will appear here as soon as they are available.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRefresh()}
                    disabled={refreshing}
                    className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-xs font-bold transition-all disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                    <span>{bn ? 'রিফ্রেশ করুন' : 'Refresh'}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredMicroTasks.map((task) => {
                    const sub = task.userSubmission;
                    const subMeta = sub ? SUBMISSION_STATUS_LABEL[sub.status] : null;
                    const subTone = sub ? DARK_STATUS_TONE[sub.status] || 'text-[#A1A1AA]' : '';
                    const canSubmit = !sub || sub.status === 'revision_requested';
                    const Icon = getTaskCategoryIcon(task.category);
                    const remaining = task.remainingQuantity ?? Math.max(0, task.quantity - task.completedCount);

                    return (
                      <article
                        key={task.id}
                        className="group rounded-2xl bg-[#171719] border border-[#D4AF37]/20 hover:border-[#D4AF37]/50 p-5 flex flex-col justify-between gap-4 transition-all duration-150"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start gap-3">
                            <span className="w-10 h-10 rounded-xl bg-[#D4AF37]/12 text-[#E8C158] flex items-center justify-center shrink-0">
                              <Icon className="w-5 h-5" strokeWidth={2} />
                            </span>
                            <div className="min-w-0 flex-1 space-y-1">
                              <h3 className="text-sm sm:text-[15px] font-bold text-[#F5F5F5] leading-snug line-clamp-2 group-hover:text-[#F3D174] transition-colors">
                                {bn ? task.titleBn || task.title : task.title}
                              </h3>
                              <p className="text-xs text-[#A1A1AA] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                                <span>{categoryLabel(task.category, lang)}</span>
                                {task.estimatedMinutes > 0 && (
                                  <>
                                    <span aria-hidden="true" className="text-[#3F3F46]">·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      {task.estimatedMinutes} min
                                    </span>
                                  </>
                                )}
                                <span aria-hidden="true" className="text-[#3F3F46]">·</span>
                                <span>
                                  {remaining} {bn ? 'টি বাকি' : 'left'}
                                </span>
                              </p>
                            </div>
                          </div>

                          {(subMeta || task.deadline) && (
                            <p className="text-xs flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#A1A1AA]">
                              {subMeta && (
                                <span className={`font-semibold ${subTone}`}>
                                  {bn ? subMeta.bn : subMeta.en}
                                </span>
                              )}
                              {subMeta && task.deadline && (
                                <span aria-hidden="true" className="text-[#3F3F46]">·</span>
                              )}
                              {task.deadline && (
                                <span>
                                  {bn ? 'শেষ' : 'Due'} {task.deadline}
                                </span>
                              )}
                            </p>
                          )}
                        </div>

                        <div className="pt-3 border-t border-[#26262B] flex items-center justify-between gap-3">
                          <span className="font-mono font-bold text-sm text-[#E8C158] tabular-nums whitespace-nowrap">
                            +{formatPts(task.rewardPoints)}
                          </span>
                          <button
                            type="button"
                            disabled={!canSubmit}
                            onClick={() => {
                              setActiveTask(task);
                              setWorkText('');
                              setAttachment(null);
                              setSubmitError('');
                            }}
                            className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-xs font-bold whitespace-nowrap shrink-0 transition-all disabled:bg-[#26262B] disabled:text-[#71717A] disabled:cursor-not-allowed"
                          >
                            <span>
                              {sub?.status === 'revision_requested'
                                ? bn
                                  ? 'পুনরায় জমা দিন'
                                  : 'Resubmit'
                                : sub
                                  ? bn
                                    ? 'জমা হয়েছে'
                                    : 'Submitted'
                                  : bn
                                    ? 'কাজ শুরু করুন'
                                    : 'Start Task'}
                            </span>
                            {canSubmit && <ArrowRight className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* My Submissions History */}
              {mySubmissions.length > 0 && (
                <section className="bg-[#171719] rounded-3xl border border-[#26262B] p-5 sm:p-6 space-y-4">
                  <h2 className="text-base font-bold text-[#F5F5F5]">
                    {bn ? 'আমার জমা দেওয়া কাজ' : 'My Submissions'}
                  </h2>
                  <div className="divide-y divide-[#26262B]">
                    {mySubmissions.map((s) => {
                      const meta = SUBMISSION_STATUS_LABEL[s.status] || SUBMISSION_STATUS_LABEL.pending_review;
                      const tone = DARK_STATUS_TONE[s.status] || 'text-[#A1A1AA]';
                      return (
                        <div
                          key={s.id}
                          className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#F5F5F5] truncate">
                              {bn ? s.taskTitleBn || s.taskTitle : s.taskTitle}
                            </p>
                            <p className="text-[11px] text-[#A1A1AA]">
                              {formatDateTime(s.updatedAt, lang)}
                              {s.attachmentName ? ` · ${s.attachmentName}` : ''}
                              {s.reviewNote ? ` · ${s.reviewNote}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            {s.rewardedPoints > 0 && (
                              <span className="font-mono text-xs font-bold text-[#E8C158] tabular-nums">
                                +{formatPts(s.rewardedPoints)}
                              </span>
                            )}
                            <span className={`text-xs font-semibold ${tone}`}>
                              {bn ? meta.bn : meta.en}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* SURVEYS & OFFERS TAB (Live approved partner tasks only) */}
          {tab === 'partners' && (
            <div className="space-y-4">
              {partnerSurveysLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
                  <div className="h-40 bg-[#171719] rounded-2xl border border-[#26262B]" />
                  <div className="h-40 bg-[#171719] rounded-2xl border border-[#26262B]" />
                  <div className="h-40 bg-[#171719] rounded-2xl border border-[#26262B] hidden lg:block" />
                </div>
              ) : totalLivePartnerItems === 0 ? (
                <div className="bg-[#171719] rounded-3xl border border-[#D4AF37]/20 p-8 sm:p-12 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/12 text-[#E8C158] flex items-center justify-center mx-auto">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-base font-bold text-[#F5F5F5]">
                      {bn ? 'এই মুহূর্তে কোনো সার্ভে বা অফার নেই' : 'No surveys or offers available right now'}
                    </h2>
                    <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto leading-relaxed">
                      {bn
                        ? 'নতুন সার্ভে বা অফার চালু হলে এখানে দেখানো হবে। কিছুক্ষণ পর আবার রিফ্রেশ করুন।'
                        : 'Approved partner surveys and offers will appear here when available. Check back shortly.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRefresh()}
                    disabled={isBusyRefreshing}
                    className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-xs font-bold transition-all disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isBusyRefreshing ? 'animate-spin' : ''}`} />
                    <span>{bn ? 'রিফ্রেশ করুন' : 'Refresh'}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* Individual live BitLabs surveys */}
                  {blSurveys.map((survey) => (
                    <article
                      key={`bl-${survey.id}`}
                      className="group rounded-2xl bg-[#171719] border border-[#D4AF37]/20 hover:border-[#D4AF37]/50 p-5 flex flex-col justify-between gap-4 transition-all duration-150"
                    >
                      <div className="flex items-start gap-3">
                        <PartnerSurveyIcon iconUrl={survey.categoryIconUrl} fallbackIcon={ClipboardCheck} />
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="text-sm sm:text-[15px] font-bold text-[#F5F5F5] leading-snug line-clamp-2 group-hover:text-[#F3D174] transition-colors">
                            {survey.categoryName || (bn ? 'সার্ভে' : 'Survey')}
                          </h3>
                          <p className="text-xs text-[#A1A1AA] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                            <span>BitLabs</span>
                            {survey.loi > 0 && (
                              <>
                                <span aria-hidden="true" className="text-[#3F3F46]">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {survey.loi} min
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#26262B] flex items-center justify-between gap-3">
                        <span className="font-mono font-bold text-sm text-[#E8C158] tabular-nums whitespace-nowrap">
                          +{survey.value}
                        </span>
                        <a
                          href={survey.clickUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-xs font-bold whitespace-nowrap shrink-0 transition-all"
                        >
                          <span>{bn ? 'কাজ শুরু করুন' : 'Start Task'}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </article>
                  ))}

                  {/* Live TheoremReach survey wall */}
                  {showTheoremReachCard && trLaunchUrl && (
                    <article className="group rounded-2xl bg-[#171719] border border-[#D4AF37]/25 hover:border-[#D4AF37]/55 p-5 flex flex-col justify-between gap-4 transition-all duration-150">
                      <div className="flex items-start gap-3">
                        <PartnerSurveyIcon fallbackIcon={ClipboardList} />
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="text-sm sm:text-[15px] font-bold text-[#F5F5F5] leading-snug group-hover:text-[#F3D174] transition-colors">
                            {bn ? 'TheoremReach সার্ভে' : 'TheoremReach Surveys'}
                          </h3>
                          <p className="text-xs text-[#A1A1AA]">
                            {bn ? 'সার্ভে' : 'Surveys'}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#26262B] flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-[#E8C158] whitespace-nowrap">
                          {bn ? 'সার্ভে অনুযায়ী পুরস্কার' : 'Varies per survey'}
                        </span>
                        <a
                          href={trLaunchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-xs font-bold whitespace-nowrap shrink-0 transition-all"
                        >
                          <span>{bn ? 'কাজ শুরু করুন' : 'Start Task'}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </article>
                  )}

                  {/* Live BitLabs full survey wall */}
                  {showBitLabsWallCard && blLaunchUrl && (
                    <article className="group rounded-2xl bg-[#171719] border border-[#D4AF37]/25 hover:border-[#D4AF37]/55 p-5 flex flex-col justify-between gap-4 transition-all duration-150">
                      <div className="flex items-start gap-3">
                        <PartnerSurveyIcon fallbackIcon={Gift} />
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="text-sm sm:text-[15px] font-bold text-[#F5F5F5] leading-snug group-hover:text-[#F3D174] transition-colors">
                            {bn ? 'BitLabs সার্ভে ও অফার' : 'BitLabs Surveys & Offers'}
                          </h3>
                          <p className="text-xs text-[#A1A1AA]">
                            {bn ? 'সার্ভে ও অফার' : 'Surveys & Offers'}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#26262B] flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-[#E8C158] whitespace-nowrap">
                          {bn ? 'অফার অনুযায়ী পুরস্কার' : 'Varies per offer'}
                        </span>
                        <a
                          href={blLaunchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-xs font-bold whitespace-nowrap shrink-0 transition-all"
                        >
                          <span>{bn ? 'কাজ শুরু করুন' : 'Start Task'}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </article>
                  )}
                </div>
              )}
            </div>
          )}

          {/* WATCH VIDEOS TAB */}
          {tab === 'videos' && (
            <div className="space-y-4">
              {videoTasks.length === 0 ? (
                <div className="bg-[#171719] rounded-3xl border border-[#D4AF37]/20 p-8 sm:p-12 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/12 text-[#E8C158] flex items-center justify-center mx-auto">
                    <Video className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-base font-bold text-[#F5F5F5]">
                      {bn ? 'বর্তমানে কোনো ভিডিও উপলব্ধ নেই' : 'No videos available right now'}
                    </h2>
                    <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto leading-relaxed">
                      {bn
                        ? 'নতুন ভিডিও চালু হলে এখানে দেখা যাবে। পুনরায় যাচাই করতে রিফ্রেশ করুন।'
                        : 'Approved video tasks will appear here as soon as they are available.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRefresh()}
                    disabled={refreshing}
                    className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-xs font-bold transition-all disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                    <span>{bn ? 'রিফ্রেশ করুন' : 'Refresh'}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {videoTasks.map((vid) => {
                    const dailyLimit = vid.dailyLimitPerUser || 1;
                    const used = vid.todayViewsByUser || 0;
                    const maxed = used >= dailyLimit;
                    const durationSec = vid.durationSeconds || 30;
                    const durationLabel =
                      durationSec >= 60
                        ? `${Math.ceil(durationSec / 60)} min`
                        : `${durationSec}s`;

                    return (
                      <article
                        key={vid.id}
                        className="group rounded-2xl bg-[#171719] border border-[#D4AF37]/20 hover:border-[#D4AF37]/50 overflow-hidden flex flex-col justify-between transition-all duration-150"
                      >
                        <div className="relative aspect-video bg-[#0B0B0D] flex items-center justify-center overflow-hidden">
                          {vid.thumbnailUrl ? (
                            <img
                              src={vid.thumbnailUrl}
                              alt={bn ? vid.titleBn || vid.title : vid.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-[#1E1E22] to-[#0B0B0D] flex items-center justify-center">
                              <Play className="w-10 h-10 text-[#D4AF37]/60" />
                            </div>
                          )}
                        </div>

                        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                          <div className="flex items-start gap-3">
                            <span className="w-9 h-9 rounded-xl bg-[#D4AF37]/12 text-[#E8C158] flex items-center justify-center shrink-0">
                              <PlayCircle className="w-4.5 h-4.5" strokeWidth={2} />
                            </span>
                            <div className="min-w-0 flex-1 space-y-1">
                              <h3 className="text-sm sm:text-[15px] font-bold text-[#F5F5F5] leading-snug line-clamp-2 group-hover:text-[#F3D174] transition-colors">
                                {bn ? vid.titleBn || vid.title : vid.title}
                              </h3>
                              <p className="text-xs text-[#A1A1AA] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {durationLabel}
                                </span>
                                <span aria-hidden="true" className="text-[#3F3F46]">·</span>
                                <span>
                                  {used}/{dailyLimit} {bn ? 'আজ' : 'today'}
                                </span>
                                {vid.sponsorName && (
                                  <>
                                    <span aria-hidden="true" className="text-[#3F3F46]">·</span>
                                    <span className="truncate">{vid.sponsorName}</span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-[#26262B] flex items-center justify-between gap-3">
                            <span className="font-mono font-bold text-sm text-[#E8C158] tabular-nums whitespace-nowrap">
                              +{formatPts(vid.rewardPoints)}
                            </span>
                            <button
                              type="button"
                              disabled={maxed}
                              onClick={() => void startVideoTask(vid)}
                              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] active:scale-[0.98] text-[#0B0B0D] text-xs font-bold whitespace-nowrap shrink-0 transition-all disabled:bg-[#26262B] disabled:text-[#71717A] disabled:cursor-not-allowed"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>
                                {maxed
                                  ? bn
                                    ? 'সীমা শেষ'
                                    : 'Limit Reached'
                                  : bn
                                    ? 'কাজ শুরু করুন'
                                    : 'Start Task'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Submit Work Modal */}
      {activeTask && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveTask(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-[#171719] rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/25 p-6 space-y-5 shadow-2xl max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#E8C158] font-medium tabular-nums">
                  {categoryLabel(activeTask.category, lang)} · +{formatPts(activeTask.rewardPoints)}
                </p>
                <h3 className="text-lg font-bold text-[#F5F5F5] mt-0.5">
                  {bn ? activeTask.titleBn || activeTask.title : activeTask.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTask(null)}
                aria-label="Close"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22] transition-colors"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#0B0B0D] border border-[#26262B] p-4 text-xs text-[#D4D4D8] leading-relaxed whitespace-pre-line">
              {bn ? activeTask.instructionsBn || activeTask.instructions : activeTask.instructions}
            </div>

            <form onSubmit={handleSubmitWork} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#E4E4E7]">
                  {bn ? 'আপনার সম্পন্ন কাজ লিখুন' : 'Completed Work / Answer'}
                </label>
                <textarea
                  rows={5}
                  value={workText}
                  onChange={(e) => setWorkText(e.target.value)}
                  placeholder={bn ? 'এখানে কাজের উত্তর বা টেক্সট দিন...' : 'Paste or type your completed work here...'}
                  className="w-full p-3.5 rounded-xl bg-[#0B0B0D] border border-[#26262B] text-sm text-[#F5F5F5] placeholder-[#71717A] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {activeTask.allowFileUpload && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#E4E4E7]">
                    {bn ? 'ফাইল সংযুক্ত করুন (ঐচ্ছিক, সর্বোচ্চ ২ MB)' : 'Attach File (optional, max 2 MB)'}
                  </label>
                  <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-[#3F3F46] text-xs font-semibold text-[#D4D4D8] hover:border-[#D4AF37] hover:text-[#E8C158] cursor-pointer transition-colors">
                    <Upload className="w-4 h-4" />
                    <span>{attachment ? attachment.name : bn ? 'ফাইল নির্বাচন করুন' : 'Choose file'}</span>
                    <input
                      type="file"
                      onChange={handleFileChange}
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.png,.jpg,.jpeg,.webp,.mp3,.wav"
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {submitError && (
                <p className="text-xs font-semibold text-rose-400">{submitError}</p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTask(null)}
                  className="px-4 h-11 rounded-xl border border-[#26262B] text-xs font-semibold text-[#D4D4D8] hover:text-[#F5F5F5] hover:bg-[#1E1E22] transition-colors"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs font-bold disabled:opacity-50 transition-colors"
                >
                  {submitting
                    ? bn
                      ? 'জমা হচ্ছে...'
                      : 'Submitting...'
                    : bn
                      ? 'কাজ জমা দিন'
                      : 'Submit Work'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Video Watch Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={closeVideoModal}
        >
          <div
            className="w-full max-w-lg bg-[#171719] rounded-3xl overflow-hidden shadow-2xl border border-[#D4AF37]/25"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#26262B]">
              <h3 className="text-sm font-bold text-[#F5F5F5] truncate">
                {bn ? activeVideo.titleBn || activeVideo.title : activeVideo.title}
              </h3>
              <button
                type="button"
                onClick={closeVideoModal}
                aria-label="Close"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-black aspect-video flex items-center justify-center">
              {activeVideo.videoUrl ? (
                <video
                  src={activeVideo.videoUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center text-white/80 space-y-2 p-6">
                  <Play className="w-10 h-10 mx-auto text-[#D4AF37]" />
                  <p className="text-xs text-[#D4D4D8]">
                    {bn ? 'ভিডিও চলছে...' : 'Video playback active'}
                  </p>
                </div>
              )}
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#D4D4D8]">
                  <span>{bn ? 'দেখার অগ্রগতি' : 'Viewing progress'}</span>
                  <span className="font-mono tabular-nums text-[#E8C158]">
                    {Math.min(videoElapsedSec, videoRequiredSec)}s / {videoRequiredSec}s
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[#26262B] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#D4AF37] transition-all duration-300"
                    style={{ width: `${videoProgress}%` }}
                  />
                </div>
              </div>

              {videoError && (
                <p className="text-xs font-semibold text-rose-400">{videoError}</p>
              )}

              <button
                type="button"
                disabled={videoBusy || !videoSessionId || videoElapsedSec < videoRequiredSec}
                onClick={claimVideoReward}
                className="w-full h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-sm font-bold disabled:bg-[#26262B] disabled:text-[#71717A] transition-colors inline-flex items-center justify-center gap-2"
              >
                {videoBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {videoElapsedSec < videoRequiredSec
                    ? bn
                      ? `${videoRequiredSec - videoElapsedSec} সেকেন্ড অপেক্ষা করুন`
                      : `Watch ${videoRequiredSec - videoElapsedSec}s more`
                    : bn
                      ? `+${activeVideo.rewardPoints} পয়েন্ট সংগ্রহ করুন`
                      : `Claim +${activeVideo.rewardPoints} pts`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
