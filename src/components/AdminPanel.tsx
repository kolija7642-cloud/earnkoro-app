import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { EarnKoroLogo } from './EarnKoroLogo';
import { api, setAdminToken, type PartnerItem, type ServerUser, type TaskItem, type TransactionItem, type WithdrawalItem, type WithdrawalWindowInfo } from '../lib/api';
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
  | 'notifications'
  | 'reports'
  | 'settings';

const NAV_ITEMS: { id: AdminSection; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'users', label: 'Users & Agents', icon: Users },
  { id: 'tasks', label: 'Tasks & Videos', icon: Plus },
  { id: 'submissions', label: 'Submissions', icon: ClipboardCheck },
  { id: 'partners', label: 'Survey & Offerwalls', icon: Activity },
  { id: 'withdrawals', label: 'Withdrawals', icon: Wallet },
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
    duplicateDevices: { deviceId: string; userIds: string[] }[];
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
  const [paymentRefs, setPaymentRefs] = useState<Record<string, string>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.adminOverview();
      setStats(data.stats);
      setUsers(data.users);
      setTasks(data.tasks);
      setSubmissions(data.submissions);
      setWithdrawals(data.withdrawals);
      setPartners(data.partners);
      setTransactions(data.transactions);
      setAuditLogs(data.auditLogs);
      setFraudFlags(data.fraudFlags);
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
                                  onClick={async () => {
                                    await api.adminUpdateUser(u.uid, { blocked: !u.blocked });
                                    flash(u.blocked ? 'User unblocked.' : 'User blocked.');
                                    await loadOverview();
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-[11px] font-semibold"
                                >
                                  <Ban className="w-3 h-3" />
                                  {u.blocked ? 'Unblock' : 'Block'}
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

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
