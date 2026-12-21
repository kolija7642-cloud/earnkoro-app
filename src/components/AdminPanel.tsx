import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Ban,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Phone,
  Plus,
  Radio,
  Search,
  Settings,
  ShieldAlert,
  Smartphone,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { EarnKoroLogo } from './EarnKoroLogo';
import { AdminAffiliatesSection } from './admin/AdminAffiliatesSection';
import { api, setAdminToken, type CallItem, type NoticeItem, type PartnerItem, type ServerUser, type TaskItem, type TransactionItem, type WithdrawalItem, type WithdrawalWindowInfo } from '../lib/api';
import { formatBdt, formatDateTime, formatPts } from '../lib/i18n';

interface AdminPanelProps {
  onLogout: () => void;
  onDataChanged: () => void;
}

type AdminSection =
  | 'dashboard'
  | 'users'
  | 'tasks'
  | 'submissions'
  | 'partners'
  | 'withdrawals'
  | 'social'
  | 'media'
  | 'notices'
  | 'affiliates'
  | 'notifications'
  | 'reports'
  | 'settings';

const NAV_ITEMS: { id: AdminSection; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'users', label: 'Users & Agents', icon: Users },
  { id: 'tasks', label: 'Tasks & Videos', icon: Plus },
  { id: 'submissions', label: 'Submissions', icon: ClipboardCheck },
  { id: 'partners', label: 'Survey & Offerwalls', icon: Activity },
  { id: 'affiliates', label: 'Affiliates (10)', icon: Award },
  { id: 'withdrawals', label: 'Withdrawals', icon: Wallet },
  { id: 'social', label: 'Social & Reports', icon: MessageSquare },
  { id: 'media', label: 'Calls & Live', icon: Radio },
  { id: 'notices', label: 'Notice Board', icon: Megaphone },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'reports', label: 'Reports & Fraud', icon: ShieldAlert },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const TASK_CATEGORIES = [
  'typing',
  'data_entry',
  'image_to_text',
  'pdf_to_word',
  'excel_formatting',
  'transcription',
  'text_correction',
  'document_formatting',
  'verification',
  'watch_videos',
];

export const AdminPanel: React.FC<AdminPanelProps> = ({ onLogout, onDataChanged }) => {
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    totalVerifiedRevenueBdt: 0,
    totalUserRewardsBdt: 0,
    totalAgentCommissionsBdt: 0,
    pendingSubmissions: 0,
    pendingWithdrawals: 0,
    platformExpensesBdt: 0,
    netEarningsBdt: 0,
  });
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [submissions, setSubmissions] = useState<
    {
      id: string;
      taskId: string;
      taskTitle: string;
      userId: string;
      userName: string;
      userMobile: string;
      textContent: string;
      attachmentName?: string;
      attachmentMime?: string;
      attachmentDataUrl?: string;
      status: string;
      reviewNote?: string;
      rewardedPoints: number;
      createdAt: string;
    }[]
  >([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [partners, setPartners] = useState<(PartnerItem & { configured: boolean; missingVars: string[]; enabledByAdmin: boolean })[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<{ id: string; actorId: string; action: string; target: string; details: string; createdAt: string }[]>([]);
  const [fraudFlags, setFraudFlags] = useState<{
    duplicateDevices: {
      deviceId: string;
      userIds: string[];
      lastSeenAt?: string;
      accounts?: {
        uid: string;
        name: string;
        mobileLocal: string;
        blocked: boolean;
        createdAt: string;
        lastLoginAt: string;
        loginTimes: string[];
      }[];
    }[];
    blockedUsers: { uid: string; name: string; mobileLocal: string }[];
    rejectedSubmissions: number;
    reversedPostbacks: number;
  }>({ duplicateDevices: [], blockedUsers: [], rejectedSubmissions: 0, reversedPostbacks: 0 });
  const [windowInfo, setWindowInfo] = useState<WithdrawalWindowInfo | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [settingsForm, setSettingsForm] = useState({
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
    platformExpensesBdt: 0,
    appNotice: '',
    appNoticeBn: '',
    bkashMerchantNumber: '',
    nagadMerchantNumber: '',
  });

  // New Task Form
  const [taskForm, setTaskForm] = useState({
    category: 'typing',
    title: '',
    titleBn: '',
    instructions: '',
    verifiedRevenueBdt: 100,
    fundedBudgetBdt: 1000,
    quantity: 10,
    estimatedMinutes: 15,
    deadline: '',
    featured: false,
    allowFileUpload: true,
    videoUrl: '',
    thumbnailUrl: '',
    durationSeconds: 30,
    dailyLimitPerUser: 3,
    sponsorName: '',
  });

  // Notification Form
  const [notifForm, setNotifForm] = useState({ userId: 'all', title: '', body: '', kind: 'info' });

  // Notice Board State & Form
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    body: '',
    paymentDateText: 'প্রতি মাসের ১০ থেকে ১৫ তারিখ',
    eligibilityText: 'মাসে অন্তত ১০ দিন নিয়ম মেনে কাজ করলে এবং পেমেন্টের শর্ত পূরণ করলে যাচাই শেষে পেমেন্ট দেওয়া হবে।',
    targetUserId: 'all',
    published: true,
  });

  const [paymentRefs, setPaymentRefs] = useState<Record<string, string>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  // Multiple Accounts Monitoring modals
  const [noticeTargetUser, setNoticeTargetUser] = useState<{ uid: string; name: string; mobileLocal: string } | null>(null);
  const [directNoticeTitle, setDirectNoticeTitle] = useState('Multiple Accounts Warning');
  const [directNoticeBody, setDirectNoticeBody] = useState(
    'আমাদের সিস্টেমে একই ডিভাইস থেকে একাধিক অ্যাকাউন্ট লগইন দেখা গেছে। অনুগ্রহ করে EarnKoro-র নিয়ম অনুযায়ী একটি ডিভাইসে একটি অ্যাকাউন্ট ব্যবহার করুন। কোনো প্রশ্ন থাকলে এডমিন সাপোর্টে যোগাযোগ করুন।'
  );
  const [suspendTargetUser, setSuspendTargetUser] = useState<{ uid: string; name: string; mobileLocal: string } | null>(null);
  const [suspendReason, setSuspendReason] = useState('Multiple accounts detected on same device');

  // Social Moderation, Calls & Live Admin state
  const [socialData, setSocialData] = useState<{
    posts: {
      id: string;
      authorId: string;
      authorName: string;
      authorMobile: string;
      content: string;
      mediaType: string;
      likesCount: number;
      commentsCount: number;
      removedByAdmin: boolean;
      createdAt: string;
    }[];
    comments: {
      id: string;
      postId: string;
      authorId: string;
      authorName: string;
      content: string;
      removedByAdmin?: boolean;
      createdAt: string;
    }[];
    reports: {
      id: string;
      reporterId: string;
      reporterName: string;
      targetType: 'post' | 'user' | 'live';
      targetId: string;
      reason: string;
      status: 'open' | 'resolved' | 'dismissed';
      adminNote?: string;
      createdAt: string;
    }[];
    calls: (CallItem & { callerName: string; receiverName: string })[];
    callTransactions: TransactionItem[];
    liveStreams: {
      id: string;
      hostId: string;
      hostName: string;
      title: string;
      status: string;
      viewerCount: number;
      maxViewers: number;
      startedAt: string;
      endedAt?: string;
    }[];
    mediaStatus: {
      rtcConfigured: boolean;
      rtcProvider: string;
      liveConfigured: boolean;
      liveProvider: string;
    };
  }>({
    posts: [],
    comments: [],
    reports: [],
    calls: [],
    callTransactions: [],
    liveStreams: [],
    mediaStatus: { rtcConfigured: false, rtcProvider: 'none', liveConfigured: false, liveProvider: 'none' },
  });
  const [socialSettingsForm, setSocialSettingsForm] = useState({
    audioCallPointsPerMin: 10,
    videoCallPointsPerMin: 25,
    liveStreamMaxMinutes: 60,
    liveStreamMaxConcurrent: 5,
    paymentGuaranteeConfirmed: false,
  });

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [data, socialRes] = await Promise.all([
        api.adminOverview(),
        api.adminSocialOverview().catch(() => null),
      ]);
      setStats(data.stats);
      setUsers(data.users);
      setTasks(data.tasks);
      setSubmissions(data.submissions);
      setWithdrawals(data.withdrawals);
      setPartners(data.partners);
      setTransactions(data.transactions);
      setAuditLogs(data.auditLogs);
      setFraudFlags(data.fraudFlags);
      setNotices(Array.isArray(data.notices) ? data.notices : []);
      setWindowInfo(data.withdrawalWindow);
      setSettingsForm({
        conversionPointsPer10Bdt: data.settings.conversionPointsPer10Bdt,
        minWithdrawBdt: data.settings.minWithdrawBdt,
        withdrawFeeBdt: data.settings.withdrawFeeBdt,
        withdrawFeePct: data.settings.withdrawFeePct,
        withdrawWindowStartDay: data.settings.withdrawWindowStartDay,
        withdrawWindowEndDay: data.settings.withdrawWindowEndDay,
        withdrawEnabled: data.settings.withdrawEnabled,
        userSharePct: data.settings.userSharePct,
        agentSharePct: data.settings.agentSharePct,
        platformSharePct: data.settings.platformSharePct,
        platformExpensesBdt: data.settings.platformExpensesBdt,
        appNotice: data.settings.appNotice,
        appNoticeBn: data.settings.appNoticeBn,
        bkashMerchantNumber: data.settings.bkashMerchantNumber,
        nagadMerchantNumber: data.settings.nagadMerchantNumber,
      });
      if (socialRes) {
        setSocialData({
          posts: socialRes.posts,
          comments: socialRes.comments,
          reports: socialRes.reports,
          calls: socialRes.calls,
          callTransactions: socialRes.callTransactions,
          liveStreams: socialRes.liveStreams,
          mediaStatus: socialRes.mediaStatus,
        });
        setSocialSettingsForm(socialRes.socialSettings);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleLogout = async () => {
    try {
      await api.adminLogout();
    } finally {
      setAdminToken(null);
      onLogout();
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return u.name.toLowerCase().includes(q) || u.mobileLocal.includes(q) || u.role.includes(q);
  });

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.adminCreateTask({
        ...taskForm,
        userSharePct: settingsForm.userSharePct,
        agentSharePct: settingsForm.agentSharePct,
      });
      flash('Funded task published.');
      setTaskForm({
        ...taskForm,
        title: '',
        titleBn: '',
        instructions: '',
        videoUrl: '',
        thumbnailUrl: '',
        sponsorName: '',
      });
      await loadOverview();
      onDataChanged();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to create task.');
    }
  };

  const handleReview = async (id: string, status: 'approved' | 'rejected' | 'revision_requested') => {
    try {
      await api.adminReviewSubmission(id, { status, reviewNote: reviewNotes[id] || '' });
      flash(`Submission marked ${status.replace(/_/g, ' ')}.`);
      await loadOverview();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Review failed.');
    }
  };

  const handleWithdrawalAction = async (id: string, status: 'under_review' | 'paid' | 'rejected') => {
    try {
      await api.adminUpdateWithdrawal(id, {
        status,
        paymentRef: paymentRefs[id] || '',
      });
      flash(`Withdrawal marked ${status.replace(/_/g, ' ')}.`);
      await loadOverview();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Withdrawal update failed.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.adminUpdateSettings(settingsForm);
      flash('Settings saved.');
      await loadOverview();
      onDataChanged();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save settings.');
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.adminSendNotification(notifForm);
      setNotifForm({ userId: 'all', title: '', body: '', kind: 'info' });
      flash('Notification sent.');
      await loadOverview();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to send notification.');
    }
  };

  const resetNoticeForm = () => {
    setEditingNoticeId(null);
    setNoticeForm({
      title: '',
      body: '',
      paymentDateText: 'প্রতি মাসের ১০ থেকে ১৫ তারিখ',
      eligibilityText: 'মাসে অন্তত ১০ দিন নিয়ম মেনে কাজ করলে এবং পেমেন্টের শর্ত পূরণ করলে যাচাই শেষে পেমেন্ট দেওয়া হবে।',
      targetUserId: 'all',
      published: true,
    });
  };

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingNoticeId) {
        await api.adminUpdateNotice(editingNoticeId, noticeForm);
        flash('Notice updated on Notice Board.');
      } else {
        await api.adminCreateNotice(noticeForm);
        flash(noticeForm.published ? 'Notice published to Notice Board.' : 'Notice saved as hidden draft.');
      }
      resetNoticeForm();
      await loadOverview();
      onDataChanged();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save notice.');
    }
  };

  const handleStartEditNotice = (notice: NoticeItem) => {
    setEditingNoticeId(notice.id);
    setNoticeForm({
      title: notice.title,
      body: notice.body,
      paymentDateText: notice.paymentDateText || '',
      eligibilityText: notice.eligibilityText || '',
      targetUserId: notice.targetUserId || 'all',
      published: notice.published,
    });
  };

  const handleToggleNoticePublished = async (notice: NoticeItem) => {
    try {
      await api.adminUpdateNotice(notice.id, { published: !notice.published });
      flash(!notice.published ? 'Notice published.' : 'Notice turned off.');
      await loadOverview();
      onDataChanged();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to update notice status.');
    }
  };

  const handleDeleteNotice = async (noticeId: string) => {
    try {
      await api.adminDeleteNotice(noticeId);
      if (editingNoticeId === noticeId) resetNoticeForm();
      flash('Notice deleted.');
      await loadOverview();
      onDataChanged();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to delete notice.');
    }
  };

  const multipleAccountUserIds = new Set<string>();
  for (const grp of fraudFlags.duplicateDevices) {
    for (const uid of grp.userIds) multipleAccountUserIds.add(uid);
  }

  const handleOpenSendNotice = (target: { uid: string; name: string; mobileLocal: string }) => {
    setNoticeTargetUser(target);
    setDirectNoticeTitle('Multiple Accounts Warning');
    setDirectNoticeBody(
      'আমাদের সিস্টেমে একই ডিভাইস থেকে একাধিক অ্যাকাউন্ট লগইন দেখা গেছে। অনুগ্রহ করে EarnKoro-র নিয়ম অনুযায়ী একটি ডিভাইসে একটি অ্যাকাউন্ট ব্যবহার করুন। কোনো প্রশ্ন থাকলে এডমিন সাপোর্টে যোগাযোগ করুন।'
    );
  };

  const handleSubmitDirectNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTargetUser) return;
    try {
      await api.adminCreateNotice({
        title: directNoticeTitle.trim(),
        body: directNoticeBody.trim(),
        paymentDateText: '',
        eligibilityText: '',
        targetUserId: noticeTargetUser.uid,
        published: true,
      });
      await api.adminSendNotification({
        userId: noticeTargetUser.uid,
        title: directNoticeTitle.trim(),
        body: directNoticeBody.trim(),
        kind: 'warning',
      });
      flash(`Notice sent to ${noticeTargetUser.name}.`);
      setNoticeTargetUser(null);
      await loadOverview();
      onDataChanged();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to send notice.');
    }
  };

  const handleConfirmSuspend = async () => {
    if (!suspendTargetUser) return;
    try {
      await api.adminUpdateUser(suspendTargetUser.uid, {
        blocked: true,
        note: suspendReason.trim() || 'Suspended by admin',
      });
      flash(`${suspendTargetUser.name} suspended.`);
      setSuspendTargetUser(null);
      await loadOverview();
      onDataChanged();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to suspend account.');
    }
  };

  const handleReactivateUser = async (target: { uid: string; name: string }) => {
    try {
      await api.adminUpdateUser(target.uid, {
        blocked: false,
        note: 'Reactivated by admin',
      });
      flash(`${target.name} reactivated.`);
      await loadOverview();
      onDataChanged();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to reactivate account.');
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F172A] text-slate-200 w-64 shrink-0">
      <div className="p-5 border-b border-slate-800 flex items-center justify-between">
        <EarnKoroLogo size={28} inverted />
        <button
          type="button"
          onClick={() => setMobileMenu(false)}
          className="lg:hidden text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setMobileMenu(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="p-3 border-t border-slate-800">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-950/50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Logout Admin
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex text-[#0F172A]">
      <aside className="hidden lg:block sticky top-0 h-screen">{sidebarContent}</aside>

      {mobileMenu && (
        <div
          className="fixed inset-0 z-50 bg-black/50 lg:hidden flex"
          onClick={() => setMobileMenu(false)}
        >
          <div onClick={(e) => e.stopPropagation()}>{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className="lg:hidden w-9 h-9 rounded-lg border border-[#E2E8F0] flex items-center justify-center"
            >
              <Menu className="w-4.5 h-4.5" />
            </button>
            <h1 className="text-base font-bold text-[#0F172A] capitalize">
              {NAV_ITEMS.find((n) => n.id === section)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/api/admin/backup"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
            >
              <Database className="w-3.5 h-3.5" />
              Backup JSON
            </a>
            <a
              href="/api/admin/transactions.csv"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              CSV
            </a>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {loading ? (
            <p className="text-xs text-[#64748B] py-12 text-center">Loading admin overview...</p>
          ) : error ? (
            <div className="bg-white rounded-2xl border border-rose-200 p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-rose-700">{error}</p>
              <button
                type="button"
                onClick={loadOverview}
                className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {/* DASHBOARD */}
              {section === 'dashboard' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'Total Users', value: stats.totalUsers },
                      { label: 'Active Users (7d)', value: stats.activeUsers },
                      { label: 'Verified Revenue', value: formatBdt(stats.totalVerifiedRevenueBdt) },
                      { label: 'User Rewards', value: formatBdt(stats.totalUserRewardsBdt) },
                      { label: 'Agent Commissions', value: formatBdt(stats.totalAgentCommissionsBdt) },
                      { label: 'Pending Submissions', value: stats.pendingSubmissions },
                      { label: 'Pending Withdrawals', value: stats.pendingWithdrawals },
                      { label: 'Net Earnings', value: formatBdt(stats.netEarningsBdt) },
                    ].map((kpi) => (
                      <div key={kpi.label} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-1.5">
                        <p className="text-xs text-[#64748B]">{kpi.label}</p>
                        <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0F172A]">
                          {kpi.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {windowInfo && (
                    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-[#0F172A]">Monthly Withdrawal Window (Asia/Dhaka)</p>
                        <p className="text-[#64748B] mt-0.5">
                          Day {windowInfo.startDay} (12:00 AM) – Day {windowInfo.endDay} (11:59 PM) BST
                        </p>
                      </div>
                      <span className={`font-semibold ${windowInfo.isOpen ? 'text-[#059669]' : 'text-[#1D4ED8]'}`}>
                        {windowInfo.isOpen ? 'Open Now' : `Closed · Next: ${windowInfo.nextOpenLabelEn}`}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* USERS & AGENTS */}
              {section === 'users' && (
                <div className="space-y-4">
                  <div className="relative max-w-md">
                    <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search by name, mobile, or role..."
                      className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                    />
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                          <th className="py-3 px-4">User</th>
                          <th className="py-3 px-4">Role</th>
                          <th className="py-3 px-4 text-right">Points</th>
                          <th className="py-3 px-4 text-right">BDT</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {filteredUsers.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-10 text-center text-[#64748B]">No registered users found.</td>
                          </tr>
                        ) : (
                          filteredUsers.map((u) => (
                            <tr key={u.uid}>
                              <td className="py-3 px-4">
                                <p className="font-semibold text-[#0F172A]">{u.name}</p>
                                <p className="font-mono text-[11px] text-[#64748B]">{u.mobileLocal}</p>
                                {multipleAccountUserIds.has(u.uid) && (
                                  <p className="text-[11px] font-bold text-rose-600 mt-0.5">
                                    Multiple Accounts Detected
                                  </p>
                                )}
                              </td>
                              <td className="py-3 px-4 capitalize">
                                <select
                                  value={u.role}
                                  onChange={async (e) => {
                                    await api.adminUpdateUser(u.uid, { role: e.target.value });
                                    flash('Role updated.');
                                    await loadOverview();
                                  }}
                                  className="px-2 py-1 rounded-lg border border-[#CBD5E1] text-xs bg-white"
                                >
                                  <option value="user">user</option>
                                  <option value="agent">agent</option>
                                </select>
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">
                                {u.availablePoints.toLocaleString()}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">
                                {formatBdt(u.availableBdt)}
                              </td>
                              <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleOpenSendNotice({ uid: u.uid, name: u.name, mobileLocal: u.mobileLocal })}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#BFDBFE] text-[#1D4ED8] text-[11px] font-semibold hover:bg-[#EFF6FF]"
                                >
                                  <Megaphone className="w-3 h-3" />
                                  Send Notice
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (u.blocked) {
                                      void handleReactivateUser({ uid: u.uid, name: u.name });
                                    } else {
                                      setSuspendTargetUser({ uid: u.uid, name: u.name, mobileLocal: u.mobileLocal });
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
                                    u.blocked
                                      ? 'border-[#A7F3D0] text-[#059669] hover:bg-[#ECFDF5]'
                                      : 'border-rose-200 text-rose-600 hover:bg-rose-50'
                                  }`}
                                >
                                  <Ban className="w-3 h-3" />
                                  {u.blocked ? 'Reactivate' : 'Suspend'}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api.adminDeleteUser(u.uid);
                                    flash('User deleted.');
                                    await loadOverview();
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-[11px] font-semibold"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TASKS & VIDEOS */}
              {section === 'tasks' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <form onSubmit={handleCreateTask} className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                    <h2 className="text-sm font-bold text-[#0F172A]">Publish Funded Task / Video</h2>
                    <select
                      value={taskForm.category}
                      onChange={(e) => setTaskForm({ ...taskForm, category: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-xs bg-white"
                    >
                      {TASK_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={taskForm.title}
                      onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                      placeholder="Task title (English)"
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-xs"
                    />
                    <input
                      type="text"
                      value={taskForm.titleBn}
                      onChange={(e) => setTaskForm({ ...taskForm, titleBn: e.target.value })}
                      placeholder="Task title (Bangla, optional)"
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-xs"
                    />
                    <textarea
                      rows={3}
                      required
                      value={taskForm.instructions}
                      onChange={(e) => setTaskForm({ ...taskForm, instructions: e.target.value })}
                      placeholder="Clear instructions & acceptance criteria"
                      className="w-full p-3 rounded-lg border border-[#CBD5E1] text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] text-[#64748B]">Verified Revenue / Completion (৳)</label>
                        <input
                          type="number"
                          min={1}
                          value={taskForm.verifiedRevenueBdt}
                          onChange={(e) => setTaskForm({ ...taskForm, verifiedRevenueBdt: Number(e.target.value) })}
                          className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-[#64748B]">Total Funded Budget (৳)</label>
                        <input
                          type="number"
                          min={1}
                          value={taskForm.fundedBudgetBdt}
                          onChange={(e) => setTaskForm({ ...taskForm, fundedBudgetBdt: Number(e.target.value) })}
                          className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-xs font-mono"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-[#64748B]">Quantity</label>
                        <input
                          type="number"
                          min={1}
                          value={taskForm.quantity}
                          onChange={(e) => setTaskForm({ ...taskForm, quantity: Number(e.target.value) })}
                          className="w-full h-10 px-2.5 rounded-lg border border-[#CBD5E1] text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-[#64748B]">Est. min</label>
                        <input
                          type="number"
                          min={1}
                          value={taskForm.estimatedMinutes}
                          onChange={(e) => setTaskForm({ ...taskForm, estimatedMinutes: Number(e.target.value) })}
                          className="w-full h-10 px-2.5 rounded-lg border border-[#CBD5E1] text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-[#64748B]">Deadline</label>
                        <input
                          type="date"
                          value={taskForm.deadline}
                          onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}
                          className="w-full h-10 px-2 rounded-lg border border-[#CBD5E1] text-xs"
                        />
                      </div>
                    </div>
                    {taskForm.category === 'watch_videos' && (
                      <div className="space-y-2 pt-1">
                        <input
                          type="url"
                          value={taskForm.videoUrl}
                          onChange={(e) => setTaskForm({ ...taskForm, videoUrl: e.target.value })}
                          placeholder="Direct sponsored video URL (https://...)"
                          className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            min={10}
                            value={taskForm.durationSeconds}
                            onChange={(e) => setTaskForm({ ...taskForm, durationSeconds: Number(e.target.value) })}
                            placeholder="Seconds"
                            className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-xs font-mono"
                          />
                          <input
                            type="number"
                            min={1}
                            value={taskForm.dailyLimitPerUser}
                            onChange={(e) => setTaskForm({ ...taskForm, dailyLimitPerUser: Number(e.target.value) })}
                            placeholder="Daily limit"
                            className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-xs font-mono"
                          />
                        </div>
                      </div>
                    )}
                    <p className="text-[11px] text-[#475569] bg-[#F8FAFC] p-2.5 rounded-lg font-mono">
                      Split preview: User {settingsForm.userSharePct}% ({Math.floor(((taskForm.verifiedRevenueBdt * settingsForm.userSharePct) / 100) * (settingsForm.conversionPointsPer10Bdt / 10))} pts) · Agent {settingsForm.agentSharePct}% · Platform {settingsForm.platformSharePct}%
                    </p>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={taskForm.featured}
                        onChange={(e) => setTaskForm({ ...taskForm, featured: e.target.checked })}
                      />
                      Mark as featured on Home
                    </label>
                    <button
                      type="submit"
                      className="w-full h-10 rounded-lg bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857]"
                    >
                      Publish Funded Task
                    </button>
                  </form>

                  <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
                    <div className="p-4 border-b border-[#E2E8F0] text-sm font-bold">
                      Published Tasks ({tasks.length})
                    </div>
                    {tasks.length === 0 ? (
                      <p className="p-8 text-center text-xs text-[#64748B]">No tasks published yet.</p>
                    ) : (
                      tasks.map((t) => (
                        <div key={t.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <p className="font-bold text-[#0F172A] truncate">{t.title}</p>
                            <p className="text-[#64748B]">
                              {t.category} · {formatPts(t.rewardPoints)} · {t.completedCount}/{t.quantity} done · Spent {formatBdt(t.spentBudgetBdt)}/{formatBdt(t.fundedBudgetBdt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                await api.adminUpdateTask(t.id, { status: t.status === 'active' ? 'paused' : 'active' });
                                await loadOverview();
                                onDataChanged();
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] font-semibold"
                            >
                              {t.status === 'active' ? 'Pause' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await api.adminDeleteTask(t.id);
                                await loadOverview();
                                onDataChanged();
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 font-semibold"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* SUBMISSIONS */}
              {section === 'submissions' && (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
                  {submissions.length === 0 ? (
                    <p className="p-10 text-center text-xs text-[#64748B]">No task submissions yet.</p>
                  ) : (
                    submissions.map((s) => (
                      <div key={s.id} className="p-5 space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#0F172A]">{s.taskTitle}</p>
                            <p className="text-[#64748B]">
                              {s.userName} ({s.userMobile}) · {formatDateTime(s.createdAt, 'en')}
                            </p>
                          </div>
                          <span className="font-semibold capitalize text-[#1D4ED8]">{s.status.replace(/_/g, ' ')}</span>
                        </div>
                        {s.textContent && (
                          <p className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 text-[#334155] whitespace-pre-wrap">
                            {s.textContent}
                          </p>
                        )}
                        {s.attachmentName && s.attachmentDataUrl && (
                          <a
                            href={s.attachmentDataUrl}
                            download={s.attachmentName}
                            className="inline-flex items-center gap-1.5 text-[#1D4ED8] font-semibold hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {s.attachmentName}
                          </a>
                        )}
                        {s.status !== 'approved' && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={reviewNotes[s.id] || ''}
                              onChange={(e) => setReviewNotes({ ...reviewNotes, [s.id]: e.target.value })}
                              placeholder="Review note (optional)"
                              className="flex-1 min-w-[200px] h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleReview(s.id, 'approved')}
                              className="px-3 h-9 rounded-lg bg-[#059669] text-white font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReview(s.id, 'revision_requested')}
                              className="px-3 h-9 rounded-lg bg-[#1D4ED8] text-white font-semibold"
                            >
                              Request Revision
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReview(s.id, 'rejected')}
                              className="px-3 h-9 rounded-lg bg-rose-600 text-white font-semibold"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* PARTNERS */}
              {section === 'partners' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {partners.map((p) => (
                    <div key={p.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3 text-xs">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="text-sm font-bold text-[#0F172A]">{p.name}</h3>
                          <p className="text-[#64748B] capitalize">{p.type} · Env: {p.configured ? 'Configured' : 'Missing secrets'}</p>
                        </div>
                        <span className={`font-semibold ${p.configured && p.enabledByAdmin ? 'text-[#059669]' : 'text-[#64748B]'}`}>
                          {p.configured && p.enabledByAdmin ? 'Live' : 'Disabled'}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[#1D4ED8] break-all">
                        Secrets: {p.requiredEnvVars.join(', ')}
                      </p>
                      <div className="flex flex-wrap gap-3 pt-1">
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={p.enabledByAdmin}
                            onChange={async (e) => {
                              await api.adminUpdatePartner(p.id, { enabledByAdmin: e.target.checked });
                              flash('Partner updated.');
                              await loadOverview();
                            }}
                          />
                          Enabled by admin
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={p.cashConvertibleAllowed}
                            onChange={async (e) => {
                              await api.adminUpdatePartner(p.id, { cashConvertibleAllowed: e.target.checked });
                              flash('Cash permission updated.');
                              await loadOverview();
                            }}
                          />
                          Cash-convertible permitted
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* WITHDRAWALS */}
              {section === 'withdrawals' && (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
                  {withdrawals.length === 0 ? (
                    <p className="p-10 text-center text-xs text-[#64748B]">No withdrawal requests yet.</p>
                  ) : (
                    withdrawals.map((w) => (
                      <div key={w.id} className="p-5 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#0F172A]">
                              {w.userName} · {w.method} <span className="font-mono">{w.accountNumber}</span>
                            </p>
                            <p className="text-[#64748B]">
                              {w.id} · Month {w.monthKey} · Gross {formatBdt(w.amountBdt)} · Fee {formatBdt(w.feeBdt)} · Net {formatBdt(w.netBdt)}
                            </p>
                          </div>
                          <span className="font-bold capitalize text-[#1D4ED8]">{w.status.replace(/_/g, ' ')}</span>
                        </div>
                        {w.status !== 'paid' && w.status !== 'rejected' && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={paymentRefs[w.id] || ''}
                              onChange={(e) => setPaymentRefs({ ...paymentRefs, [w.id]: e.target.value })}
                              placeholder="bKash/Nagad TxID (required for Paid)"
                              className="flex-1 min-w-[200px] h-9 px-3 rounded-lg border border-[#CBD5E1] font-mono text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleWithdrawalAction(w.id, 'under_review')}
                              className="px-3 h-9 rounded-lg border border-[#CBD5E1] font-semibold"
                            >
                              Under Review
                            </button>
                            <button
                              type="button"
                              onClick={() => handleWithdrawalAction(w.id, 'paid')}
                              className="px-3 h-9 rounded-lg bg-[#059669] text-white font-semibold"
                            >
                              Mark Paid
                            </button>
                            <button
                              type="button"
                              onClick={() => handleWithdrawalAction(w.id, 'rejected')}
                              className="px-3 h-9 rounded-lg bg-rose-600 text-white font-semibold"
                            >
                              Reject & Refund
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* SOCIAL & REPORTS MODERATION */}
              {section === 'social' && (
                <div className="space-y-6 text-xs">
                  {/* Reports Queue */}
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-[#0F172A]">
                        User / Post / Live Reports ({socialData.reports.length})
                      </h2>
                      <span className="text-[11px] font-semibold text-rose-600">
                        {socialData.reports.filter((r) => r.status === 'open').length} open
                      </span>
                    </div>
                    {socialData.reports.length === 0 ? (
                      <p className="py-6 text-center text-[#64748B]">No reports submitted yet.</p>
                    ) : (
                      <div className="divide-y divide-[#F1F5F9]">
                        {socialData.reports.map((r) => (
                          <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-0.5 min-w-0 flex-1">
                              <p className="font-bold text-[#0F172A] capitalize">
                                {r.targetType} report · <span className="font-mono text-[#64748B]">{r.targetId}</span>
                              </p>
                              <p className="text-[#334155]">{r.reason}</p>
                              <p className="text-[11px] text-[#64748B]">
                                By {r.reporterName} · {formatDateTime(r.createdAt, 'en')} · Status: <span className="font-semibold capitalize">{r.status}</span>
                              </p>
                            </div>
                            {r.status === 'open' && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api.adminUpdateReport(r.id, { status: 'resolved' });
                                    flash('Report marked resolved.');
                                    await loadOverview();
                                  }}
                                  className="px-3 h-8 rounded-lg bg-[#059669] text-white font-semibold"
                                >
                                  Resolve
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api.adminUpdateReport(r.id, { status: 'dismissed' });
                                    flash('Report dismissed.');
                                    await loadOverview();
                                  }}
                                  className="px-3 h-8 rounded-lg border border-[#CBD5E1] text-[#334155] font-semibold"
                                >
                                  Dismiss
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Posts Moderation */}
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Social Posts ({socialData.posts.length})
                    </h2>
                    {socialData.posts.length === 0 ? (
                      <p className="py-6 text-center text-[#64748B]">No posts created yet.</p>
                    ) : (
                      <div className="divide-y divide-[#F1F5F9] max-h-96 overflow-y-auto">
                        {socialData.posts.map((p) => (
                          <div key={p.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-0.5 min-w-0 flex-1">
                              <p className="font-bold text-[#0F172A]">
                                {p.authorName} <span className="font-mono text-[11px] font-normal text-[#64748B]">({p.authorMobile})</span>
                              </p>
                              <p className="text-[#334155] line-clamp-2">{p.content || `[${p.mediaType}]`}</p>
                              <p className="text-[11px] text-[#64748B]">
                                {formatDateTime(p.createdAt, 'en')} · {p.likesCount} likes · {p.commentsCount} comments
                                {p.removedByAdmin ? ' · REMOVED' : ''}
                              </p>
                            </div>
                            {!p.removedByAdmin && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.adminRemovePost(p.id);
                                  flash('Post removed.');
                                  await loadOverview();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Comments Moderation */}
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Comments ({socialData.comments.length})
                    </h2>
                    {socialData.comments.length === 0 ? (
                      <p className="py-6 text-center text-[#64748B]">No comments yet.</p>
                    ) : (
                      <div className="divide-y divide-[#F1F5F9] max-h-72 overflow-y-auto">
                        {socialData.comments.map((c) => (
                          <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-[#0F172A]">
                                {c.authorName}: <span className="font-normal text-[#334155]">{c.content}</span>
                              </p>
                              <p className="text-[10px] text-[#64748B]">{formatDateTime(c.createdAt, 'en')}</p>
                            </div>
                            {!c.removedByAdmin && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.adminRemoveComment(c.id);
                                  flash('Comment removed.');
                                  await loadOverview();
                                }}
                                className="px-2.5 h-7 rounded-lg bg-rose-50 text-rose-700 font-semibold shrink-0"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* CALLS, LIVE STREAMING & VERIFICATION SETTINGS */}
              {section === 'media' && (
                <div className="space-y-6 text-xs">
                  {/* Provider Status */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className={`rounded-2xl border p-5 space-y-1 ${socialData.mediaStatus.rtcConfigured ? 'bg-[#ECFDF5] border-[#A7F3D0]' : 'bg-amber-50 border-amber-200'}`}>
                      <p className="font-bold text-[#0F172A] flex items-center gap-2">
                        <Phone className="w-4 h-4" />
                        Audio / Video Calling Provider
                      </p>
                      <p className="text-[#334155]">
                        {socialData.mediaStatus.rtcConfigured
                          ? `Configured (${socialData.mediaStatus.rtcProvider})`
                          : 'Not configured — set LIVEKIT_URL/API_KEY/API_SECRET, AGORA_APP_ID, or TURN_SERVER_URL in .env. Calls stay safely disabled (0 points charged).'}
                      </p>
                    </div>
                    <div className={`rounded-2xl border p-5 space-y-1 ${socialData.mediaStatus.liveConfigured ? 'bg-[#ECFDF5] border-[#A7F3D0]' : 'bg-amber-50 border-amber-200'}`}>
                      <p className="font-bold text-[#0F172A] flex items-center gap-2">
                        <Radio className="w-4 h-4" />
                        Live Streaming Provider
                      </p>
                      <p className="text-[#334155]">
                        {socialData.mediaStatus.liveConfigured
                          ? `Configured (${socialData.mediaStatus.liveProvider})`
                          : 'Not configured — set LIVEKIT_*, AGORA_*, or MUX_* keys in .env. Going live stays safely disabled until configured.'}
                      </p>
                    </div>
                  </div>

                  {/* Call Rates, Live Limits & Payment Guarantee Toggle */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        await api.adminUpdateSocialSettings(socialSettingsForm);
                        flash('Call, Live & Notice settings saved.');
                        await loadOverview();
                        onDataChanged();
                      } catch (err) {
                        flash(err instanceof Error ? err.message : 'Failed to save settings.');
                      }
                    }}
                    className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4"
                  >
                    <h2 className="text-sm font-bold text-[#0F172A]">Call Point Rates, Live Limits & Notice Board Verification</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div>
                        <label className="block font-semibold text-[#334155] mb-1">Audio Call (pts/min)</label>
                        <input
                          type="number"
                          min={0}
                          value={socialSettingsForm.audioCallPointsPerMin}
                          onChange={(e) => setSocialSettingsForm({ ...socialSettingsForm, audioCallPointsPerMin: Number(e.target.value) })}
                          className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#334155] mb-1">Video Call (pts/min)</label>
                        <input
                          type="number"
                          min={0}
                          value={socialSettingsForm.videoCallPointsPerMin}
                          onChange={(e) => setSocialSettingsForm({ ...socialSettingsForm, videoCallPointsPerMin: Number(e.target.value) })}
                          className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#334155] mb-1">Live Max Minutes</label>
                        <input
                          type="number"
                          min={5}
                          max={240}
                          value={socialSettingsForm.liveStreamMaxMinutes}
                          onChange={(e) => setSocialSettingsForm({ ...socialSettingsForm, liveStreamMaxMinutes: Number(e.target.value) })}
                          className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#334155] mb-1">Max Concurrent Lives</label>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={socialSettingsForm.liveStreamMaxConcurrent}
                          onChange={(e) => setSocialSettingsForm({ ...socialSettingsForm, liveStreamMaxConcurrent: Number(e.target.value) })}
                          className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                        />
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-2 font-semibold text-[#334155] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={socialSettingsForm.paymentGuaranteeConfirmed}
                        onChange={(e) => setSocialSettingsForm({ ...socialSettingsForm, paymentGuaranteeConfirmed: e.target.checked })}
                        className="w-4 h-4 accent-[#059669]"
                      />
                      Confirm payment guarantee wording on Notice Board (OFF by default — shows verification disclaimer)
                    </label>
                    <div>
                      <button
                        type="submit"
                        className="px-5 h-10 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold"
                      >
                        Save Call & Live Settings
                      </button>
                    </div>
                  </form>

                  {/* User Live Streaming Permissions */}
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                    <h2 className="text-sm font-bold text-[#0F172A]">Live Streaming Permissions</h2>
                    <div className="divide-y divide-[#F1F5F9] max-h-64 overflow-y-auto">
                      {users.map((u) => (
                        <div key={u.uid} className="py-2.5 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-[#0F172A]">{u.name}</p>
                            <p className="font-mono text-[11px] text-[#64748B]">{u.mobileLocal}</p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.adminSetLivePermission(u.uid, !u.canGoLive);
                              flash(`Live permission ${!u.canGoLive ? 'granted' : 'revoked'} for ${u.name}.`);
                              await loadOverview();
                            }}
                            className={`px-3 h-8 rounded-lg font-semibold ${
                              u.canGoLive
                                ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                                : 'bg-[#F8FAFC] text-[#475569] border border-[#CBD5E1]'
                            }`}
                          >
                            {u.canGoLive ? 'Can Go Live (ON)' : 'Grant Live (OFF)'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Active & Past Live Streams */}
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                    <h2 className="text-sm font-bold text-[#0F172A]">Live Streams ({socialData.liveStreams.length})</h2>
                    {socialData.liveStreams.length === 0 ? (
                      <p className="py-4 text-center text-[#64748B]">No live streams recorded yet.</p>
                    ) : (
                      <div className="divide-y divide-[#F1F5F9]">
                        {socialData.liveStreams.map((s) => (
                          <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="font-bold text-[#0F172A]">{s.title}</p>
                              <p className="text-[11px] text-[#64748B]">
                                Host: {s.hostName} · Viewers: {s.viewerCount} (max {s.maxViewers}) · Status: {s.status}
                              </p>
                            </div>
                            {s.status === 'live' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.adminEndLive(s.id, 'Ended by admin moderation');
                                  flash('Live stream ended.');
                                  await loadOverview();
                                }}
                                className="px-3 h-8 rounded-lg bg-rose-600 text-white font-semibold"
                              >
                                Force End
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Call History & Call Charge Transactions */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                      <h2 className="text-sm font-bold text-[#0F172A]">Call History ({socialData.calls.length})</h2>
                      {socialData.calls.length === 0 ? (
                        <p className="py-4 text-center text-[#64748B]">No calls recorded yet.</p>
                      ) : (
                        <div className="divide-y divide-[#F1F5F9] max-h-72 overflow-y-auto">
                          {socialData.calls.map((c) => (
                            <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-semibold text-[#0F172A] truncate">
                                  {c.callerName} → {c.receiverName} ({c.callType})
                                </p>
                                <p className="text-[11px] text-[#64748B]">
                                  {c.status} · {c.durationSeconds}s · {formatDateTime(c.startedAt, 'en')}
                                </p>
                              </div>
                              <span className="font-mono font-bold text-[#1D4ED8] shrink-0">
                                {c.pointsCharged} pts
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                      <h2 className="text-sm font-bold text-[#0F172A]">Call Point Transactions ({socialData.callTransactions.length})</h2>
                      {socialData.callTransactions.length === 0 ? (
                        <p className="py-4 text-center text-[#64748B]">No call deductions yet.</p>
                      ) : (
                        <div className="divide-y divide-[#F1F5F9] max-h-72 overflow-y-auto">
                          {socialData.callTransactions.map((tx) => (
                            <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-semibold text-[#0F172A] truncate">{tx.note}</p>
                                <p className="text-[11px] text-[#64748B]">{formatDateTime(tx.createdAt, 'en')}</p>
                              </div>
                              <span className="font-mono font-bold text-rose-600 shrink-0">
                                {tx.pointsDelta} pts
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* NOTICE BOARD */}
              {section === 'notices' && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  <form
                    onSubmit={handleSaveNotice}
                    className="xl:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-[#0F172A]">
                        {editingNoticeId ? 'নোটিশ সম্পাদনা করুন (Edit Notice)' : 'নতুন নোটিশ লিখুন (New Notice)'}
                      </h2>
                      {editingNoticeId && (
                        <button
                          type="button"
                          onClick={resetNoticeForm}
                          className="text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A]"
                        >
                          Cancel edit
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">
                        প্রাপক (Target Audience)
                      </label>
                      <select
                        value={noticeForm.targetUserId}
                        onChange={(e) => setNoticeForm({ ...noticeForm, targetUserId: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white"
                      >
                        <option value="all">সব ব্যবহারকারী (All Users)</option>
                        {users.map((u) => (
                          <option key={u.uid} value={u.uid}>
                            {u.name} ({u.mobileLocal})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">
                        শিরোনাম (Notice Title)
                      </label>
                      <input
                        type="text"
                        required
                        value={noticeForm.title}
                        onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                        placeholder="📢 EarnKoro — পেমেন্ট ও আস্থা নিয়ে বিশেষ নোটিশ"
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">
                        নোটিশের বার্তা (Message)
                      </label>
                      <textarea
                        rows={7}
                        required
                        value={noticeForm.body}
                        onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })}
                        placeholder="এখানে বিস্তারিত নোটিশ লিখুন..."
                        className="w-full p-3 rounded-lg border border-[#CBD5E1] leading-relaxed"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">
                        পেমেন্টের তারিখ (Payment Date)
                      </label>
                      <input
                        type="text"
                        value={noticeForm.paymentDateText}
                        onChange={(e) => setNoticeForm({ ...noticeForm, paymentDateText: e.target.value })}
                        placeholder="প্রতি মাসের ১০ থেকে ১৫ তারিখ"
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">
                        যোগ্যতার শর্ত (Eligibility Conditions)
                      </label>
                      <textarea
                        rows={2}
                        value={noticeForm.eligibilityText}
                        onChange={(e) => setNoticeForm({ ...noticeForm, eligibilityText: e.target.value })}
                        placeholder="মাসে অন্তত ১০ দিন নিয়ম মেনে কাজ করলে..."
                        className="w-full p-3 rounded-lg border border-[#CBD5E1]"
                      />
                    </div>

                    <label className="inline-flex items-center gap-2 font-semibold text-[#334155] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={noticeForm.published}
                        onChange={(e) => setNoticeForm({ ...noticeForm, published: e.target.checked })}
                        className="w-4 h-4 accent-[#059669]"
                      />
                      এখনই প্রকাশ করুন (Publish immediately on Notice Board)
                    </label>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-2 px-5 h-10 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {editingNoticeId ? 'Update Notice' : 'Save & Publish'}
                      </button>
                      {editingNoticeId && (
                        <button
                          type="button"
                          onClick={resetNoticeForm}
                          className="px-4 h-10 rounded-lg border border-[#CBD5E1] text-[#334155] font-semibold hover:bg-[#F8FAFC]"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="xl:col-span-7 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-[#0F172A]">
                        Notice Board List ({notices.length})
                      </h2>
                      <span className="text-[11px] text-[#64748B]">
                        Latest published notice appears first on user dashboard
                      </span>
                    </div>

                    {notices.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center text-xs text-[#64748B]">
                        No notices yet. Create your first notice using the form.
                      </div>
                    ) : (
                      notices.map((n) => (
                        <div
                          key={n.id}
                          className={`bg-white rounded-2xl border p-5 space-y-3 text-xs ${
                            n.published ? 'border-[#BFDBFE]' : 'border-[#E2E8F0] opacity-80'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0 flex-1">
                              <h3 className="text-sm font-bold text-[#0F172A] leading-snug">{n.title}</h3>
                              <p className="text-[11px] text-[#64748B]">
                                Target:{' '}
                                <span className="font-semibold text-[#334155]">
                                  {n.targetUserId === 'all'
                                    ? 'সব ব্যবহারকারী (All Users)'
                                    : `${n.targetUserName || 'User'} (${n.targetUserMobile || n.targetUserId})`}
                                </span>
                                {' · '}
                                Updated {formatDateTime(n.updatedAt, 'en')}
                              </p>
                            </div>
                            <span
                              className={`text-[11px] font-bold shrink-0 ${
                                n.published ? 'text-[#059669]' : 'text-amber-700'
                              }`}
                            >
                              {n.published ? 'Published (ON)' : 'Hidden (OFF)'}
                            </span>
                          </div>

                          <p className="text-[#334155] leading-relaxed whitespace-pre-line">{n.body}</p>

                          {(n.paymentDateText || n.eligibilityText) && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                              {n.paymentDateText && (
                                <div className="rounded-lg bg-[#EFF6FF] px-3 py-2 text-[#1E3A8A]">
                                  <span className="font-bold">Payment Date: </span>
                                  {n.paymentDateText}
                                </div>
                              )}
                              {n.eligibilityText && (
                                <div className="rounded-lg bg-[#ECFDF5] px-3 py-2 text-[#065F46]">
                                  <span className="font-bold">Eligibility: </span>
                                  {n.eligibilityText}
                                </div>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9]">
                            <button
                              type="button"
                              onClick={() => handleStartEditNotice(n)}
                              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] font-semibold hover:bg-[#DBEAFE]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleNoticePublished(n)}
                              className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg font-semibold ${
                                n.published
                                  ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                                  : 'bg-[#ECFDF5] text-[#059669] hover:bg-[#D1FAE5]'
                              }`}
                            >
                              {n.published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              {n.published ? 'Turn OFF' : 'Publish ON'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteNotice(n.id)}
                              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 ml-auto"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* NOTIFICATIONS */}
              {section === 'notifications' && (
                <form onSubmit={handleSendNotification} className="max-w-lg bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-3">
                  <h2 className="text-sm font-bold">Send Notification</h2>
                  <select
                    value={notifForm.userId}
                    onChange={(e) => setNotifForm({ ...notifForm, userId: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-xs bg-white"
                  >
                    <option value="all">All Users</option>
                    {users.map((u) => (
                      <option key={u.uid} value={u.uid}>{u.name} ({u.mobileLocal})</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={notifForm.title}
                    onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })}
                    placeholder="Title"
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-xs"
                  />
                  <textarea
                    rows={4}
                    required
                    value={notifForm.body}
                    onChange={(e) => setNotifForm({ ...notifForm, body: e.target.value })}
                    placeholder="Message"
                    className="w-full p-3 rounded-lg border border-[#CBD5E1] text-xs"
                  />
                  <button type="submit" className="px-5 h-10 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold">
                    Send
                  </button>
                </form>
              )}

              {/* REPORTS & FRAUD */}
              {section === 'reports' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
                      <p className="text-[#64748B]">Duplicate Devices</p>
                      <p className="text-2xl font-extrabold font-mono mt-1">{fraudFlags.duplicateDevices.length}</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
                      <p className="text-[#64748B]">Blocked Users</p>
                      <p className="text-2xl font-extrabold font-mono mt-1">{fraudFlags.blockedUsers.length}</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
                      <p className="text-[#64748B]">Rejected Submissions</p>
                      <p className="text-2xl font-extrabold font-mono mt-1">{fraudFlags.rejectedSubmissions}</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
                      <p className="text-[#64748B]">Reversed Postbacks</p>
                      <p className="text-2xl font-extrabold font-mono mt-1">{fraudFlags.reversedPostbacks}</p>
                    </div>
                  </div>

                  {/* Multiple Accounts Monitoring */}
                  <div className="bg-white rounded-2xl border border-rose-200 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                          <Smartphone className="w-4.5 h-4.5" />
                        </div>
                        <div>
                          <h2 className="text-sm font-bold text-[#0F172A]">
                            Multiple Accounts Monitoring
                          </h2>
                          <p className="text-[11px] text-[#64748B]">
                            Same device ID only · IP address is never used · No automatic suspension
                          </p>
                        </div>
                      </div>
                      <span className={`text-xs font-bold ${fraudFlags.duplicateDevices.length > 0 ? 'text-rose-600' : 'text-[#059669]'}`}>
                        {fraudFlags.duplicateDevices.length > 0
                          ? `${fraudFlags.duplicateDevices.length} device(s) flagged`
                          : 'No duplicate devices'}
                      </span>
                    </div>

                    {fraudFlags.duplicateDevices.length === 0 ? (
                      <p className="text-xs text-[#64748B] py-6 text-center">
                        No multiple accounts detected on any device.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {fraudFlags.duplicateDevices.map((group) => {
                          const accounts = group.accounts && group.accounts.length > 0
                            ? group.accounts
                            : group.userIds.map((uid) => {
                                const found = users.find((u) => u.uid === uid);
                                return {
                                  uid,
                                  name: found?.name || 'User',
                                  mobileLocal: found?.mobileLocal || '',
                                  blocked: Boolean(found?.blocked),
                                  createdAt: found?.createdAt || '',
                                  lastLoginAt: found?.lastActiveAt || '',
                                  loginTimes: found?.lastActiveAt ? [found.lastActiveAt] : [],
                                };
                              });

                          return (
                            <div
                              key={group.deviceId}
                              className="rounded-xl border border-rose-200 bg-rose-50/30 p-4 space-y-3 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="space-y-0.5">
                                  <p className="font-bold text-rose-600">
                                    Multiple Accounts Detected ({accounts.length} accounts)
                                  </p>
                                  <p className="font-mono text-[11px] text-[#475569]">
                                    Device ID: {group.deviceId}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  {group.lastSeenAt && (
                                    <span className="text-[11px] text-[#64748B]">
                                      Last login: {formatDateTime(group.lastSeenAt, 'en')}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await api.adminDismissAlert(group.deviceId);
                                        flash('False alert dismissed.');
                                        await loadOverview();
                                      } catch (err) {
                                        flash(err instanceof Error ? err.message : 'Failed to dismiss alert.');
                                      }
                                    }}
                                    className="px-2.5 h-7 rounded-lg border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                                  >
                                    Dismiss Alert
                                  </button>
                                </div>
                              </div>

                              <div className="divide-y divide-rose-100 bg-white rounded-lg border border-rose-100 overflow-hidden">
                                {accounts.map((acc) => (
                                  <div
                                    key={acc.uid}
                                    className="p-3.5 flex flex-wrap items-start justify-between gap-3"
                                  >
                                    <div className="space-y-1 min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-bold text-[#0F172A]">{acc.name}</span>
                                        <span className="font-mono text-[11px] text-[#64748B]">{acc.mobileLocal}</span>
                                        <span className="text-[11px] font-bold text-rose-600">
                                          Multiple Accounts Detected
                                        </span>
                                        {acc.blocked && (
                                          <span className="text-[11px] font-bold text-rose-700">
                                            (Suspended)
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-[#475569] space-y-0.5">
                                        <p>
                                          Last login:{' '}
                                          <span className="font-mono font-medium">
                                            {acc.lastLoginAt ? formatDateTime(acc.lastLoginAt, 'en') : '—'}
                                          </span>
                                        </p>
                                        {acc.loginTimes && acc.loginTimes.length > 1 && (
                                          <p className="text-[#64748B]">
                                            Recent logins:{' '}
                                            {acc.loginTimes
                                              .slice(0, 3)
                                              .map((t) => formatDateTime(t, 'en'))
                                              .join(' · ')}
                                          </p>
                                        )}
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenSendNotice(acc)}
                                        className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] font-semibold hover:bg-[#DBEAFE]"
                                      >
                                        <Megaphone className="w-3.5 h-3.5" />
                                        Send Notice
                                      </button>
                                      {acc.blocked ? (
                                        <button
                                          type="button"
                                          onClick={() => handleReactivateUser(acc)}
                                          className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-[#ECFDF5] text-[#059669] font-semibold hover:bg-[#D1FAE5]"
                                        >
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          Reactivate
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setSuspendTargetUser(acc)}
                                          className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
                                        >
                                          <Ban className="w-3.5 h-3.5" />
                                          Suspend
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                    <h2 className="text-sm font-bold">Audit Logs ({auditLogs.length})</h2>
                    <div className="divide-y divide-[#F1F5F9] max-h-80 overflow-y-auto text-xs">
                      {auditLogs.length === 0 ? (
                        <p className="py-6 text-center text-[#64748B]">No audit logs yet.</p>
                      ) : (
                        auditLogs.map((l) => (
                          <div key={l.id} className="py-2 flex items-center justify-between gap-2">
                            <span className="font-mono text-[#1D4ED8] font-semibold">{l.action}</span>
                            <span className="text-[#334155] truncate flex-1">{l.details || l.target}</span>
                            <span className="text-[#64748B] shrink-0">{formatDateTime(l.createdAt, 'en')}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                    <h2 className="text-sm font-bold">Recent Transactions ({transactions.length})</h2>
                    <div className="divide-y divide-[#F1F5F9] max-h-80 overflow-y-auto text-xs">
                      {transactions.length === 0 ? (
                        <p className="py-6 text-center text-[#64748B]">No transactions yet.</p>
                      ) : (
                        transactions.slice(0, 40).map((t) => (
                          <div key={t.id} className="py-2 flex items-center justify-between gap-2">
                            <span className="font-mono text-[#334155]">{t.id}</span>
                            <span className="truncate flex-1 text-[#475569]">{t.note}</span>
                            <span className="font-mono font-bold text-[#059669]">
                              {t.bdtDelta !== 0 ? formatBdt(t.bdtDelta) : `${t.pointsDelta} pts`}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* AFFILIATE PARTNERS (MAX 10) */}
              {section === 'affiliates' && (
                <AdminAffiliatesSection onToast={flash} />
              )}

              {/* SETTINGS */}
              {section === 'settings' && (
                <form onSubmit={handleSaveSettings} className="max-w-2xl bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">Points per 10 BDT</label>
                      <input
                        type="number"
                        min={10}
                        value={settingsForm.conversionPointsPer10Bdt}
                        onChange={(e) => setSettingsForm({ ...settingsForm, conversionPointsPer10Bdt: Number(e.target.value) })}
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">Min Withdrawal (BDT)</label>
                      <input
                        type="number"
                        min={10}
                        value={settingsForm.minWithdrawBdt}
                        onChange={(e) => setSettingsForm({ ...settingsForm, minWithdrawBdt: Number(e.target.value) })}
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">Withdrawal Fee Fixed (BDT)</label>
                      <input
                        type="number"
                        min={0}
                        value={settingsForm.withdrawFeeBdt}
                        onChange={(e) => setSettingsForm({ ...settingsForm, withdrawFeeBdt: Number(e.target.value) })}
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">Withdrawal Fee (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={25}
                        step="0.5"
                        value={settingsForm.withdrawFeePct}
                        onChange={(e) => setSettingsForm({ ...settingsForm, withdrawFeePct: Number(e.target.value) })}
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">Window Start Day (BST)</label>
                      <input
                        type="number"
                        min={1}
                        max={28}
                        value={settingsForm.withdrawWindowStartDay}
                        onChange={(e) => setSettingsForm({ ...settingsForm, withdrawWindowStartDay: Number(e.target.value) })}
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">Window End Day (BST)</label>
                      <input
                        type="number"
                        min={settingsForm.withdrawWindowStartDay}
                        max={31}
                        value={settingsForm.withdrawWindowEndDay}
                        onChange={(e) => setSettingsForm({ ...settingsForm, withdrawWindowEndDay: Number(e.target.value) })}
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">User Revenue Share (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={settingsForm.userSharePct}
                        onChange={(e) => setSettingsForm({ ...settingsForm, userSharePct: Number(e.target.value) })}
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">Agent Revenue Share (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={settingsForm.agentSharePct}
                        onChange={(e) => setSettingsForm({ ...settingsForm, agentSharePct: Number(e.target.value) })}
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">Platform Expenses (BDT)</label>
                      <input
                        type="number"
                        min={0}
                        value={settingsForm.platformExpensesBdt}
                        onChange={(e) => setSettingsForm({ ...settingsForm, platformExpensesBdt: Number(e.target.value) })}
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono"
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="inline-flex items-center gap-2 font-semibold text-[#334155]">
                        <input
                          type="checkbox"
                          checked={settingsForm.withdrawEnabled}
                          onChange={(e) => setSettingsForm({ ...settingsForm, withdrawEnabled: e.target.checked })}
                        />
                        Enable Monthly Withdrawals
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">App Notice (English)</label>
                    <input
                      type="text"
                      value={settingsForm.appNotice}
                      onChange={(e) => setSettingsForm({ ...settingsForm, appNotice: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">App Notice (Bangla)</label>
                    <input
                      type="text"
                      value={settingsForm.appNoticeBn}
                      onChange={(e) => setSettingsForm({ ...settingsForm, appNoticeBn: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 h-10 rounded-lg bg-[#059669] text-white font-semibold hover:bg-[#047857]"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Save Settings
                  </button>
                </form>
              )}
            </>
          )}
        </main>
      </div>

      {/* Direct User Notice Modal */}
      {noticeTargetUser && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setNoticeTargetUser(null)}
        >
          <form
            onSubmit={handleSubmitDirectNotice}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Send Notice</h3>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  To: {noticeTargetUser.name} ({noticeTargetUser.mobileLocal})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoticeTargetUser(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Notice Title</label>
              <input
                type="text"
                required
                value={directNoticeTitle}
                onChange={(e) => setDirectNoticeTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Message</label>
              <textarea
                rows={4}
                required
                value={directNoticeBody}
                onChange={(e) => setDirectNoticeBody(e.target.value)}
                className="w-full p-3 rounded-lg border border-[#CBD5E1] leading-relaxed"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoticeTargetUser(null)}
                className="px-4 h-9 rounded-lg border border-[#CBD5E1] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 h-9 rounded-lg bg-[#1D4ED8] text-white font-semibold hover:bg-[#1E40AF]"
              >
                Send to User
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Suspend Account Confirmation Modal */}
      {suspendTargetUser && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSuspendTargetUser(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-2xl border border-rose-200 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#0F172A]">Confirm Account Suspension</h3>
              <p className="text-[#475569] leading-relaxed">
                Are you sure you want to suspend{' '}
                <span className="font-bold text-[#0F172A]">{suspendTargetUser.name}</span>{' '}
                (<span className="font-mono">{suspendTargetUser.mobileLocal}</span>)?
              </p>
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Reason (optional)</label>
              <input
                type="text"
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSuspendTargetUser(null)}
                className="px-4 h-9 rounded-lg border border-[#CBD5E1] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSuspend}
                className="px-4 h-9 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
              >
                Yes, Suspend
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
