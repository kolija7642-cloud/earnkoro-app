import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Loader2,
  Lock,
  Play,
  ShieldAlert,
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
  const [blRestriction, setBlRestriction] = useState<string | null>(null);
  const [blLoading, setBlLoading] = useState(false);
  const [blError, setBlError] = useState('');
  const [blFetchedOnce, setBlFetchedOnce] = useState(false);
  const [loading, setLoading] = useState(true);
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

  const loadAll = useCallback(async () => {
    setLoading(true);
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
      setError(err instanceof Error ? err.message : 'Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBitLabsSurveys = useCallback(async () => {
    setBlLoading(true);
    setBlError('');
    setBlFetchedOnce(true);
    try {
      const res = await api.bitLabsSurveys(userId);
      setBlSurveys(Array.isArray(res.surveys) ? res.surveys : []);
      setBlLaunchUrl(res.launchUrl || null);
      setBlRestriction(res.restrictionReason || null);
      if (res.error) setBlError(res.error);
    } catch (err) {
      setBlSurveys([]);
      setBlError(
        err instanceof Error
          ? err.message
          : bn
            ? 'BitLabs সার্ভে লোড করা যায়নি।'
            : 'Unable to load BitLabs surveys.'
      );
    } finally {
      setBlLoading(false);
    }
  }, [bn, userId]);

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
              ? 'TheoremReach সার্ভে লিঙ্ক প্রস্তুত হয়েছে। এখন বাটনে চাপ দিয়ে খুলুন।'
              : 'TheoremReach survey link is ready. Tap the button to open.'
          );
        }
      } catch (err) {
        setTrLaunchUrl(null);
        setTrLaunchError(
          err instanceof Error
            ? err.message
            : bn
              ? 'TheoremReach সার্ভে খোলা যায়নি।'
              : 'Unable to open TheoremReach surveys.'
        );
      } finally {
        setTrLaunching(false);
      }
    },
    [bn, onToast, userId]
  );

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Auto-prefetch signed TheoremReach launch link when Surveys & Offers tab is visible and configured
  useEffect(() => {
    const isTrConfigured = Boolean(
      trStatus?.configured || partners.some((p) => p.id === 'theoremreach' && p.status === 'active')
    );
    if (tab !== 'partners' || !isTrConfigured || trLaunching || trLaunchError) return;
    const isFresh = trLaunchUrl && Date.now() - trLaunchFetchedAt < 4 * 60 * 1000;
    if (!isFresh) {
      void prepareTheoremReachLaunch(false);
    }
  }, [tab, trStatus, partners, trLaunchUrl, trLaunchFetchedAt, trLaunching, trLaunchError, prepareTheoremReachLaunch]);

  // Auto-load live BitLabs surveys once when Surveys & Offers tab is opened and token is configured
  useEffect(() => {
    const isBlConfigured = Boolean(
      blStatus?.configured || partners.some((p) => p.id === 'bitlabs' && p.status === 'active')
    );
    if (tab !== 'partners' || !isBlConfigured || blLoading || blFetchedOnce) return;
    void loadBitLabsSurveys();
  }, [tab, blStatus, partners, blLoading, blFetchedOnce, loadBitLabsSurveys]);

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
      await loadAll();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Submission failed.');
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
      setVideoError(err instanceof Error ? err.message : 'Unable to start video session.');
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
      await loadAll();
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Unable to verify video completion.');
    } finally {
      setVideoBusy(false);
    }
  };

  const videoProgress = Math.min(100, Math.round((videoElapsedSec / Math.max(1, videoRequiredSec)) * 100));

  return (
    <div className="space-y-6 ek-page-enter">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            {bn ? 'কাজ ও আয়' : 'Tasks & Earning'}
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            {bn
              ? 'শুধুমাত্র ফান্ডেড ও যাচাইকৃত কাজ এখানে দেখানো হয়।'
              : 'Only funded, verified tasks and official partner integrations are listed.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#E2E8F0]/70 self-start">
          {(
            [
              { id: 'micro', en: 'Micro Jobs', bn: 'মাইক্রো জব' },
              { id: 'partners', en: 'Surveys & Offers', bn: 'সার্ভে ও অফার' },
              { id: 'videos', en: 'Watch Videos', bn: 'ভিডিও' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-white text-[#1D4ED8] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {bn ? item.bn : item.en}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          <div className="h-40 bg-white rounded-3xl border border-[#E2E8F0]" />
          <div className="h-40 bg-white rounded-3xl border border-[#E2E8F0]" />
        </div>
      ) : error ? (
        <div className="bg-white rounded-3xl border border-[#E2E8F0] p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <button
            type="button"
            onClick={loadAll}
            className="px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold"
          >
            {bn ? 'আবার চেষ্টা করুন' : 'Retry'}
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
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      categoryFilter === 'all'
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {bn ? 'সব বিভাগ' : 'All'}
                  </button>
                  {availableCategories.map((c) => (
                    <button
                      key={c.category}
                      type="button"
                      onClick={() => setCategoryFilter(c.category)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        categoryFilter === c.category
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {categoryLabel(c.category, lang)} ({c.count})
                    </button>
                  ))}
                </div>
              )}

              {filteredMicroTasks.length === 0 ? (
                <div className="bg-white rounded-3xl border border-[#E2E8F0] p-10 text-center space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center mx-auto">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    {bn ? 'কোনো মাইক্রো জব উপলব্ধ নেই' : 'No micro-jobs published right now'}
                  </h2>
                  <p className="text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">
                    {bn
                      ? 'টাইপিং, ইমেজ টু টেক্সট, পিডিএফ টু ওয়ার্ড, ডেটা এন্ট্রি, ট্রান্সক্রিপশন ও যাচাইকরণের ফান্ডেড কাজ অ্যাডমিন প্রকাশ করলে এখানে দেখা যাবে।'
                      : 'Image to Text, PDF to Word, Data Entry, Excel formatting, Audio Transcription, and document tasks appear here only when funded and published by admin.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredMicroTasks.map((task) => {
                    const sub = task.userSubmission;
                    const subMeta = sub ? SUBMISSION_STATUS_LABEL[sub.status] : null;
                    const canSubmit = !sub || sub.status === 'revision_requested';
                    return (
                      <article
                        key={task.id}
                        className="bg-white rounded-3xl border border-[#E2E8F0] p-6 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                            <span>{categoryLabel(task.category, lang)}</span>
                            <span className="font-mono font-bold text-[#059669] tabular-nums">
                              +{formatPts(task.rewardPoints)}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-[#0F172A]">
                            {bn ? task.titleBn || task.title : task.title}
                          </h3>
                          <p className="text-xs text-[#475569] leading-relaxed whitespace-pre-line line-clamp-3">
                            {bn ? task.instructionsBn || task.instructions : task.instructions}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748B] pt-1">
                            <span>
                              <Clock className="w-3 h-3 inline mr-1 -mt-0.5" />
                              {task.estimatedMinutes} min
                            </span>
                            <span>
                              · {task.remainingQuantity ?? Math.max(0, task.quantity - task.completedCount)}{' '}
                              {bn ? 'টি বাকি' : 'left'}
                            </span>
                            {task.deadline && (
                              <span>· {bn ? 'শেষ' : 'Due'} {task.deadline}</span>
                            )}
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-3">
                          {subMeta ? (
                            <span className={`text-xs font-semibold ${subMeta.tone}`}>
                              {bn ? subMeta.bn : subMeta.en}
                            </span>
                          ) : (
                            <span className="text-xs text-[#64748B]">
                              {bn ? 'জমা দেওয়া হয়নি' : 'Not started'}
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={!canSubmit}
                            onClick={() => {
                              setActiveTask(task);
                              setWorkText('');
                              setAttachment(null);
                              setSubmitError('');
                            }}
                            className="px-4 h-10 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF] disabled:bg-[#E2E8F0] disabled:text-[#64748B] transition-colors"
                          >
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
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* My Submissions History */}
              {mySubmissions.length > 0 && (
                <section className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-4">
                  <h2 className="text-base font-bold text-[#0F172A]">
                    {bn ? 'আমার জমা দেওয়া কাজ' : 'My Submissions'}
                  </h2>
                  <div className="divide-y divide-[#F1F5F9]">
                    {mySubmissions.map((s) => {
                      const meta = SUBMISSION_STATUS_LABEL[s.status] || SUBMISSION_STATUS_LABEL.pending_review;
                      return (
                        <div key={s.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0F172A] truncate">
                              {bn ? s.taskTitleBn || s.taskTitle : s.taskTitle}
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              {formatDateTime(s.updatedAt, lang)}
                              {s.attachmentName ? ` · ${s.attachmentName}` : ''}
                              {s.reviewNote ? ` · ${s.reviewNote}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            {s.rewardedPoints > 0 && (
                              <span className="font-mono text-xs font-bold text-[#059669]">
                                +{formatPts(s.rewardedPoints)}
                              </span>
                            )}
                            <span className={`text-xs font-semibold ${meta.tone}`}>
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

          {/* SURVEYS & OFFERWALLS TAB (8 Official Partners) */}
          {tab === 'partners' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] px-4 py-3.5 flex items-start gap-3">
                <ShieldAlert className="w-4.5 h-4.5 text-[#1D4ED8] shrink-0 mt-0.5" />
                <p className="text-xs text-[#1E3A8A] leading-relaxed">
                  {bn
                    ? 'শুধুমাত্র অনুমোদিত অফিসিয়াল পার্টনার এবং সার্ভার-সাইড পোস্টব্যাক ভেরিফিকেশনের মাধ্যমে পয়েন্ট দেওয়া হয়। কোনো ভুয়া সার্ভে বা অনুমানকৃত আয় এখানে দেখানো হয় না।'
                    : 'Points are credited exclusively through approved official partners and verified server-side postbacks with signature checks and deduplication. Unconfigured partners remain disabled.'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[...partners]
                  .sort((a, b) => {
                    const rank = (id: string) => (id === 'theoremreach' ? 0 : id === 'bitlabs' ? 1 : 2);
                    return rank(a.id) - rank(b.id);
                  })
                  .map((partner) => {
                  const isTheoremReach = partner.id === 'theoremreach';
                  const isBitLabs = partner.id === 'bitlabs';
                  const isLive = isTheoremReach
                    ? Boolean(trStatus?.configured || partner.status === 'active')
                    : isBitLabs
                      ? Boolean(blStatus?.configured || partner.status === 'active')
                      : partner.status === 'active';
                  const callbackReady = isTheoremReach
                    ? Boolean(trStatus?.callbackSecretConfigured ?? partner.callbackSecretConfigured)
                    : isBitLabs
                      ? Boolean(blStatus?.callbackSecretConfigured ?? partner.callbackSecretConfigured)
                      : isLive;
                  const postbackHint =
                    isTheoremReach && trStatus?.postbackUrlHint
                      ? trStatus.postbackUrlHint
                      : isBitLabs && blStatus?.postbackUrlHint
                        ? blStatus.postbackUrlHint
                        : partner.postbackUrlHint || `/api/postbacks/${partner.id}`;
                  const missingList =
                    isTheoremReach && trStatus?.missingVars
                      ? trStatus.missingVars
                      : isBitLabs && blStatus?.missingVars
                        ? blStatus.missingVars
                        : partner.missingVars || partner.requiredEnvVars;

                  return (
                    <article
                      key={partner.id}
                      className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-bold text-[#0F172A]">{partner.name}</h3>
                          <p className="text-xs text-[#64748B] capitalize mt-0.5">
                            {partner.type} · {partner.supportedCountries.join(', ')}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
                            isLive ? 'text-[#059669]' : 'text-[#64748B]'
                          }`}
                        >
                          {isLive ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {bn ? 'সক্রিয়' : 'Active'}
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              {bn ? 'সেটআপ প্রয়োজন' : 'Setup required'}
                            </>
                          )}
                        </span>
                      </div>

                      <p className="text-xs text-[#475569] leading-relaxed">{partner.notes}</p>

                      {isTheoremReach ? (
                        <div className="space-y-3">
                          {isLive ? (
                            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 space-y-2.5">
                              <p className="text-xs font-semibold text-[#065F46]">
                                {bn
                                  ? 'THEOREMREACH_API_KEY সার্ভারে পাওয়া গেছে। সার্ভে খুলতে নিচের বাটনে চাপুন।'
                                  : 'TheoremReach API key is configured on the server. Tap below to open surveys.'}
                              </p>
                              {trLaunchUrl ? (
                                <a
                                  href={trLaunchUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="w-full h-11 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                  <span>{bn ? 'TheoremReach সার্ভে খুলুন' : 'Open TheoremReach Surveys'}</span>
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  disabled={trLaunching}
                                  onClick={() => void prepareTheoremReachLaunch(true)}
                                  className="w-full h-11 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
                                >
                                  {trLaunching ? (
                                    <>
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                      <span>{bn ? 'সার্ভে প্রস্তুত হচ্ছে...' : 'Preparing survey...'}</span>
                                    </>
                                  ) : (
                                    <>
                                      <ExternalLink className="w-4 h-4" />
                                      <span>{bn ? 'TheoremReach সার্ভে খুলুন' : 'Open TheoremReach Surveys'}</span>
                                    </>
                                  )}
                                </button>
                              )}
                              {trLaunchUrl && (
                                <button
                                  type="button"
                                  disabled={trLaunching}
                                  onClick={() => void prepareTheoremReachLaunch(true)}
                                  className="w-full h-9 rounded-lg border border-[#A7F3D0] bg-white hover:bg-[#F0FDF4] text-[#065F46] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
                                >
                                  {trLaunching && <Loader2 className="w-3 h-3 animate-spin" />}
                                  <span>{bn ? 'নতুন সার্ভে লিঙ্ক রিফ্রেশ করুন' : 'Refresh Survey Link'}</span>
                                </button>
                              )}
                              {trLaunchError && (
                                <p className="text-xs font-semibold text-rose-700">{trLaunchError}</p>
                              )}
                            </div>
                          ) : (
                            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1.5 text-[11px] text-[#475569]">
                              <p className="font-semibold text-[#334155]">
                                {bn ? 'প্রয়োজনীয় সার্ভার কনফিগারেশন:' : 'Required server configuration:'}
                              </p>
                              <p className="font-mono break-all text-[#1D4ED8]">
                                {missingList.join(' · ')}
                              </p>
                              <button
                                type="button"
                                onClick={() => void prepareTheoremReachLaunch(true)}
                                disabled={trLaunching}
                                className="mt-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:border-[#1D4ED8] text-[#0F172A] text-[11px] font-semibold inline-flex items-center gap-1.5"
                              >
                                {trLaunching ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <ExternalLink className="w-3 h-3" />
                                )}
                                <span>{bn ? 'সার্ভার স্ট্যাটাস যাচাই ও চালু করুন' : 'Check & Launch'}</span>
                              </button>
                              {trLaunchError && (
                                <p className="text-[11px] font-semibold text-rose-600 pt-1">{trLaunchError}</p>
                              )}
                            </div>
                          )}

                          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1 text-[11px] text-[#475569]">
                            <p>
                              <span className="font-semibold text-[#0F172A]">Callback URL:</span>{' '}
                              <span className="font-mono break-all">{postbackHint}</span>
                            </p>
                            {!callbackReady && (
                              <p className="text-[#92400E] font-medium">
                                {bn
                                  ? 'নোট: স্বয়ংক্রিয় পয়েন্ট যাচাইয়ের জন্য সার্ভারে THEOREMREACH_SECRET_KEY সেট করতে হবে।'
                                  : 'Note: Set THEOREMREACH_SECRET_KEY on the server to verify callbacks and credit points automatically.'}
                              </p>
                            )}
                            {trStatus && trStatus.persistedStorage === false && (
                              <p className="text-[#92400E] font-medium">
                                {bn
                                  ? 'নোট: Vercel serverless-এ স্থায়ীভাবে পয়েন্ট যোগ করতে শেয়ার্ড ডাটাবেস (যেমন Firestore/PostgreSQL) সংযুক্ত করতে হবে।'
                                  : 'Note: Connect a shared server database (e.g. Firestore/PostgreSQL) on Vercel so S2S callbacks can permanently credit wallets.'}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : isBitLabs ? (
                        <div className="space-y-3">
                          {isLive ? (
                            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-[#065F46]">
                                  {blLoading
                                    ? bn
                                      ? 'BitLabs সার্ভে লোড হচ্ছে...'
                                      : 'Loading live BitLabs surveys...'
                                    : blSurveys.length > 0
                                      ? bn
                                        ? `${blSurveys.length}টি লাইভ সার্ভে পাওয়া গেছে`
                                        : `${blSurveys.length} live surveys available`
                                      : bn
                                        ? 'BitLabs সংযুক্ত'
                                        : 'BitLabs connected'}
                                </p>
                                <button
                                  type="button"
                                  disabled={blLoading}
                                  onClick={() => void loadBitLabsSurveys()}
                                  className="px-2.5 py-1 rounded-lg border border-[#A7F3D0] bg-white hover:bg-[#F0FDF4] text-[#065F46] text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-60"
                                >
                                  {blLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                                  <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
                                </button>
                              </div>

                              {blLaunchUrl && (
                                <a
                                  href={blLaunchUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="w-full h-11 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                  <span>{bn ? 'BitLabs সার্ভে ওয়াল খুলুন' : 'Open BitLabs Survey Wall'}</span>
                                </a>
                              )}

                              {blError && (
                                <p className="text-xs font-semibold text-rose-700">{blError}</p>
                              )}

                              {!blLoading && !blError && blSurveys.length === 0 && (
                                <p className="text-[11px] text-[#065F46]/85 leading-relaxed">
                                  {blRestriction
                                    ? bn
                                      ? `বর্তমানে সার্ভে সীমাবদ্ধ (${blRestriction})।`
                                      : `No surveys right now (${blRestriction}).`
                                    : bn
                                      ? 'এই মুহূর্তে আপনার প্রোফাইল বা লোকেশনে কোনো BitLabs সার্ভে নেই। কিছুক্ষণ পর আবার চেষ্টা করুন।'
                                      : 'No BitLabs surveys are available for your profile/region right now. Please check back later.'}
                                </p>
                              )}

                              {blSurveys.length > 0 && (
                                <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                                  {blSurveys.map((survey) => (
                                    <a
                                      key={survey.id}
                                      href={survey.clickUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-[#A7F3D0]/80 hover:border-[#059669] transition-colors"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        {survey.categoryIconUrl ? (
                                          <img
                                            src={survey.categoryIconUrl}
                                            alt=""
                                            className="w-6 h-6 shrink-0"
                                            referrerPolicy="no-referrer"
                                          />
                                        ) : null}
                                        <div className="min-w-0">
                                          <p className="text-xs font-bold text-[#0F172A] truncate">
                                            {survey.categoryName}
                                          </p>
                                          <p className="text-[11px] text-[#64748B]">
                                            {survey.loi > 0 ? `${survey.loi} min` : 'Survey'}
                                            {survey.cpi ? ` · $${survey.cpi}` : ''}
                                          </p>
                                        </div>
                                      </div>
                                      <span className="font-mono font-bold text-xs text-[#059669] whitespace-nowrap shrink-0">
                                        +{survey.value}
                                      </span>
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1.5 text-[11px] text-[#475569]">
                              <p className="font-semibold text-[#334155]">
                                {bn ? 'প্রয়োজনীয় সার্ভার কনফিগারেশন:' : 'Required server configuration:'}
                              </p>
                              <p className="font-mono break-all text-[#1D4ED8]">
                                {missingList.join(' · ')}
                              </p>
                              <button
                                type="button"
                                onClick={() => void loadBitLabsSurveys()}
                                disabled={blLoading}
                                className="mt-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:border-[#1D4ED8] text-[#0F172A] text-[11px] font-semibold inline-flex items-center gap-1.5"
                              >
                                {blLoading ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <ExternalLink className="w-3 h-3" />
                                )}
                                <span>{bn ? 'সার্ভার স্ট্যাটাস যাচাই করুন' : 'Check Live Surveys'}</span>
                              </button>
                              {blError && (
                                <p className="text-[11px] font-semibold text-rose-600 pt-1">{blError}</p>
                              )}
                            </div>
                          )}

                          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1 text-[11px] text-[#475569]">
                            <p>
                              <span className="font-semibold text-[#0F172A]">Callback URL:</span>{' '}
                              <span className="font-mono break-all">{postbackHint}</span>
                            </p>
                            {!callbackReady && (
                              <p className="text-[#92400E] font-medium">
                                {bn
                                  ? 'নোট: কলব্যাক যাচাইয়ের জন্য BITLABS_S2S_KEY / BITLABS_SECRET_KEY সেট করুন।'
                                  : 'Note: Set BITLABS_S2S_KEY / BITLABS_SECRET_KEY on Vercel to verify S2S callbacks.'}
                              </p>
                            )}
                            {blStatus && blStatus.persistedStorage === false && (
                              <p className="text-[#92400E] font-medium">
                                {bn
                                  ? 'নোট: Vercel serverless-এ স্থায়ীভাবে পয়েন্ট যোগ করতে শেয়ার্ড ডাটাবেস সংযুক্ত করতে হবে।'
                                  : 'Note: Connect a shared server database (Firestore/PostgreSQL) on Vercel to persist wallet credits.'}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : !isLive ? (
                        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1 text-[11px] text-[#475569]">
                          <p className="font-semibold text-[#334155]">
                            {bn ? 'প্রয়োজনীয় সার্ভার কনফিগারেশন:' : 'Required server configuration:'}
                          </p>
                          <p className="font-mono break-all text-[#1D4ED8]">
                            {partner.requiredEnvVars.join(' · ')}
                          </p>
                          <p className="text-[#64748B]">
                            Postback: <span className="font-mono">/api/postbacks/{partner.id}</span>
                          </p>
                        </div>
                      ) : (
                        <div className="rounded-xl bg-[#ECFDF5] p-3 text-xs text-[#065F46]">
                          {bn
                            ? 'পার্টনার সংযুক্ত হয়েছে। এই মুহূর্তে লাইভ সার্ভে ফিড সিঙ্ক হলে এখানে দেখা যাবে।'
                            : 'Partner configured. Available surveys will appear once returned by the live partner feed.'}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* WATCH VIDEOS TAB */}
          {tab === 'videos' && (
            <div className="space-y-4">
              {videoTasks.length === 0 ? (
                <div className="bg-white rounded-3xl border border-[#E2E8F0] p-10 text-center space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center mx-auto">
                    <Video className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    {bn ? 'বর্তমানে কোনো স্পনসরড ভিডিও নেই' : 'No sponsored videos available right now'}
                  </h2>
                  <p className="text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">
                    {bn
                      ? 'সাধারণ YouTube ভিউ বা অননুমোদিত বিজ্ঞাপনে পয়েন্ট দেওয়া হয় না। অনুমোদিত ও ফান্ডেড স্পনসরড ভিডিও চালু হলে এখানে দেখা যাবে।'
                      : 'Ordinary YouTube views and unauthorized ad interactions are never rewarded. Approved sponsored and rewarded-video campaigns appear here when active.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {videoTasks.map((vid) => {
                    const dailyLimit = vid.dailyLimitPerUser || 1;
                    const used = vid.todayViewsByUser || 0;
                    const maxed = used >= dailyLimit;
                    return (
                      <article
                        key={vid.id}
                        className="bg-white rounded-3xl border border-[#E2E8F0] overflow-hidden flex flex-col"
                      >
                        <div className="relative aspect-video bg-[#0F172A] flex items-center justify-center">
                          {vid.thumbnailUrl ? (
                            <img
                              src={vid.thumbnailUrl}
                              alt={vid.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Play className="w-10 h-10 text-white/70" />
                          )}
                        </div>
                        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs text-[#64748B]">
                              <span>{vid.durationSeconds || 30}s</span>
                              <span className="font-mono font-bold text-[#059669]">
                                +{formatPts(vid.rewardPoints)}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-[#0F172A]">
                              {bn ? vid.titleBn || vid.title : vid.title}
                            </h3>
                            <p className="text-[11px] text-[#64748B]">
                              {bn ? 'আজ দেখেছেন:' : 'Today:'} {used}/{dailyLimit}
                              {vid.sponsorName ? ` · ${vid.sponsorName}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={maxed}
                            onClick={() => startVideoTask(vid)}
                            className="w-full h-10 rounded-xl bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857] disabled:bg-[#E2E8F0] disabled:text-[#64748B] transition-colors inline-flex items-center justify-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            {maxed
                              ? bn
                                ? 'দৈনিক সীমা শেষ'
                                : 'Daily limit reached'
                              : bn
                                ? 'ভিডিও দেখুন'
                                : 'Watch & Earn'}
                          </button>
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
          className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveTask(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl border border-[#E2E8F0] p-6 space-y-5 shadow-2xl max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#64748B]">
                  {categoryLabel(activeTask.category, lang)} · +{formatPts(activeTask.rewardPoints)}
                </p>
                <h3 className="text-lg font-bold text-[#0F172A] mt-0.5">
                  {bn ? activeTask.titleBn || activeTask.title : activeTask.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTask(null)}
                aria-label="Close"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-xs text-[#334155] leading-relaxed whitespace-pre-line">
              {bn ? activeTask.instructionsBn || activeTask.instructions : activeTask.instructions}
            </div>

            <form onSubmit={handleSubmitWork} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#334155]">
                  {bn ? 'আপনার সম্পন্ন কাজ লিখুন' : 'Completed Work / Answer'}
                </label>
                <textarea
                  rows={5}
                  value={workText}
                  onChange={(e) => setWorkText(e.target.value)}
                  placeholder={bn ? 'এখানে কাজের উত্তর বা টেক্সট দিন...' : 'Paste or type your completed work here...'}
                  className="w-full p-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              {activeTask.allowFileUpload && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#334155]">
                    {bn ? 'ফাইল সংযুক্ত করুন (ঐচ্ছিক, সর্বোচ্চ ২ MB)' : 'Attach File (optional, max 2 MB)'}
                  </label>
                  <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-[#94A3B8] text-xs font-semibold text-[#334155] hover:border-[#1D4ED8] hover:text-[#1D4ED8] cursor-pointer transition-colors">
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
                <p className="text-xs font-semibold text-rose-600">{submitError}</p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTask(null)}
                  className="px-4 h-11 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#334155]"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 h-11 rounded-xl bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857] disabled:opacity-50"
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
          className="fixed inset-0 z-50 bg-[#0F172A]/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={closeVideoModal}
        >
          <div
            className="w-full max-w-lg bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#E2E8F0]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#F1F5F9]">
              <h3 className="text-sm font-bold text-[#0F172A] truncate">
                {bn ? activeVideo.titleBn || activeVideo.title : activeVideo.title}
              </h3>
              <button
                type="button"
                onClick={closeVideoModal}
                aria-label="Close"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9]"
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
                  <Play className="w-10 h-10 mx-auto" />
                  <p className="text-xs">
                    {bn ? 'স্পনসরড ভিডিও প্লে হচ্ছে...' : 'Sponsored campaign verification active'}
                  </p>
                </div>
              )}
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#334155]">
                  <span>{bn ? 'দেখার অগ্রগতি' : 'Viewing progress'}</span>
                  <span className="font-mono tabular-nums">
                    {Math.min(videoElapsedSec, videoRequiredSec)}s / {videoRequiredSec}s
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#059669] transition-all duration-300"
                    style={{ width: `${videoProgress}%` }}
                  />
                </div>
              </div>

              {videoError && (
                <p className="text-xs font-semibold text-rose-600">{videoError}</p>
              )}

              <button
                type="button"
                disabled={videoBusy || !videoSessionId || videoElapsedSec < videoRequiredSec}
                onClick={claimVideoReward}
                className="w-full h-11 rounded-xl bg-[#059669] text-white text-sm font-semibold hover:bg-[#047857] disabled:bg-[#E2E8F0] disabled:text-[#64748B] transition-colors"
              >
                {videoElapsedSec < videoRequiredSec
                  ? bn
                    ? `${videoRequiredSec - videoElapsedSec} সেকেন্ড অপেক্ষা করুন`
                    : `Watch ${videoRequiredSec - videoElapsedSec}s more`
                  : bn
                    ? `+${activeVideo.rewardPoints} পয়েন্ট সংগ্রহ করুন`
                    : `Claim +${activeVideo.rewardPoints} pts`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
