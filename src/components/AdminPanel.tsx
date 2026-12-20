import React, { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  ClipboardList,
  Coins,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { EarnKoroLogo } from './EarnKoroLogo';
import {
  adjustUserCoins,
  deleteAdminUser,
  listAllAdminUsers,
  listAllWithdrawRequests,
  loadAdminSettings,
  loadAdminSurveys,
  saveAdminSettings,
  saveAdminSurveys,
  setAdminSession,
  toggleBlockUser,
  updateWithdrawStatus,
  type AdminSettings,
  type AdminSurveyItem,
  type AdminUserRow,
  type AdminWithdrawRow,
} from '../lib/adminStore';
import { formatTaka } from '../lib/catalog';

type AdminTab = 'dashboard' | 'users' | 'withdraws' | 'surveys' | 'settings';

interface AdminPanelProps {
  onLogout: () => void;
  onDataChanged: () => void;
}

const SIDEBAR_ITEMS: { id: AdminTab; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'users', label: 'Users List', icon: Users },
  { id: 'withdraws', label: 'Withdraw Requests', icon: CreditCard },
  { id: 'surveys', label: 'Survey Control', icon: ClipboardList },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AdminPanel: React.FC<AdminPanelProps> = ({ onLogout, onDataChanged }) => {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [users, setUsers] = useState<AdminUserRow[]>(() => listAllAdminUsers());
  const [withdraws, setWithdraws] = useState<AdminWithdrawRow[]>(() => listAllWithdrawRequests());
  const [surveys, setSurveys] = useState<AdminSurveyItem[]>(() => loadAdminSurveys());
  const [settings, setSettings] = useState<AdminSettings>(() => loadAdminSettings());

  // Users controls
  const [userSearch, setUserSearch] = useState('');
  const [coinTarget, setCoinTarget] = useState<AdminUserRow | null>(null);
  const [coinAmount, setCoinAmount] = useState('100');
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);

  // Survey CRUD modal
  const [surveyModalOpen, setSurveyModalOpen] = useState(false);
  const [editingSurveyId, setEditingSurveyId] = useState<string | null>(null);
  const [srvTitle, setSrvTitle] = useState('');
  const [srvQuestion, setSrvQuestion] = useState('');
  const [srvOptionsText, setSrvOptionsText] = useState('');
  const [srvReward, setSrvReward] = useState('150');
  const [srvLimit, setSrvLimit] = useState('3');

  // Settings saved indicator
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  const refreshAll = () => {
    setUsers(listAllAdminUsers());
    setWithdraws(listAllWithdrawRequests());
    onDataChanged();
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.account.mobileLocal.includes(q) ||
        u.account.mobileDisplay.toLowerCase().includes(q) ||
        u.data.profile.displayName.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const metrics = useMemo(() => {
    const totalUsers = users.length;
    const totalCoins = users.reduce((sum, u) => sum + (u.data.profile.coinsBalance || 0), 0);
    const totalWithdrawRequests = withdraws.length;
    const totalEarnings = users.reduce(
      (sum, u) =>
        sum +
        (u.data.profile.pendingTaka || 0) +
        (u.data.profile.availableTaka || 0) +
        (u.data.profile.totalWithdrawnTaka || 0),
      0
    );
    const pendingWithdraws = withdraws.filter(
      (w) => w.withdrawal.status === 'pending' || w.withdrawal.status === 'scheduled'
    ).length;
    const paidWithdraws = withdraws.filter((w) => w.withdrawal.status === 'paid').length;
    const activeSurveys = surveys.filter((s) => s.enabled).length;
    return {
      totalUsers,
      totalCoins,
      totalWithdrawRequests,
      totalEarnings,
      pendingWithdraws,
      paidWithdraws,
      activeSurveys,
    };
  }, [users, withdraws, surveys]);

  const handleLogout = () => {
    setAdminSession(false);
    onLogout();
  };

  const openNewSurvey = () => {
    setEditingSurveyId(null);
    setSrvTitle('');
    setSrvQuestion('');
    setSrvOptionsText('অপশন ১, অপশন ২, অপশন ৩, অপশন ৪');
    setSrvReward('150');
    setSrvLimit('3');
    setSurveyModalOpen(true);
  };

  const openEditSurvey = (s: AdminSurveyItem) => {
    setEditingSurveyId(s.id);
    setSrvTitle(s.title);
    setSrvQuestion(s.question);
    setSrvOptionsText(s.options.join(', '));
    setSrvReward(String(s.rewardTaka));
    setSrvLimit(String(s.dailyLimit));
    setSurveyModalOpen(true);
  };

  const handleSaveSurvey = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = srvTitle.trim();
    const cleanQuestion = srvQuestion.trim();
    const options = srvOptionsText
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    if (!cleanTitle || !cleanQuestion || options.length < 2) return;

    const rewardTaka = Math.max(10, Number(srvReward) || 150);
    const dailyLimit = Math.max(1, Number(srvLimit) || 3);

    let next: AdminSurveyItem[];
    if (editingSurveyId) {
      next = surveys.map((s) =>
        s.id === editingSurveyId
          ? { ...s, title: cleanTitle, question: cleanQuestion, options, rewardTaka, dailyLimit }
          : s
      );
      flash('Survey updated');
    } else {
      const created: AdminSurveyItem = {
        id: `srv_${Date.now()}`,
        title: cleanTitle,
        question: cleanQuestion,
        options,
        rewardTaka,
        dailyLimit,
        enabled: true,
      };
      next = [created, ...surveys];
      flash('Survey added');
    }
    setSurveys(saveAdminSurveys(next));
    onDataChanged();
    setSurveyModalOpen(false);
  };

  const statusBadge = (status: AdminWithdrawRow['withdrawal']['status']) => {
    if (status === 'paid') return 'bg-emerald-500/15 text-emerald-700 border-emerald-200';
    if (status === 'rejected') return 'bg-rose-500/12 text-rose-700 border-rose-200';
    if (status === 'pending') return 'bg-amber-500/15 text-amber-800 border-amber-200';
    return 'bg-sky-500/12 text-sky-700 border-sky-200';
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Dark Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-[#0F172A] text-white flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between">
            <EarnKoroLogo size={30} inverted />
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-[#94A3B8] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#64748B] px-2">
            Admin Panel
          </p>

          <nav className="space-y-1">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setTab(item.id);
                    setSidebarOpen(false);
                    refreshAll();
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#10B981]/18 text-[#34D399]'
                      : 'text-[#CBD5E1] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-400 hover:bg-rose-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#334155] hover:bg-[#F1F5F9]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-bold text-[#0F172A] truncate">
              {SIDEBAR_ITEMS.find((i) => i.id === tab)?.label}
            </h1>
          </div>
          <span className="text-xs font-mono text-[#64748B] shrink-0">01970417711</span>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-6">
          {/* DASHBOARD */}
          {tab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2">
                  <div className="flex items-center justify-between text-[#64748B]">
                    <span className="text-xs font-semibold">Total Users</span>
                    <Users className="w-4 h-4 text-[#10B981]" />
                  </div>
                  <p className="text-3xl font-extrabold font-mono text-[#0F172A] tabular-nums">
                    {metrics.totalUsers}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2">
                  <div className="flex items-center justify-between text-[#64748B]">
                    <span className="text-xs font-semibold">Total Coins</span>
                    <Coins className="w-4 h-4 text-[#D97706]" />
                  </div>
                  <p className="text-3xl font-extrabold font-mono text-[#0F172A] tabular-nums">
                    {metrics.totalCoins.toLocaleString()}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2">
                  <div className="flex items-center justify-between text-[#64748B]">
                    <span className="text-xs font-semibold">Withdraw Requests</span>
                    <CreditCard className="w-4 h-4 text-[#0284C7]" />
                  </div>
                  <p className="text-3xl font-extrabold font-mono text-[#0F172A] tabular-nums">
                    {metrics.totalWithdrawRequests}
                  </p>
                </div>

                <div className="bg-[#0F172A] rounded-2xl p-5 text-white space-y-2">
                  <div className="flex items-center justify-between text-[#94A3B8]">
                    <span className="text-xs font-semibold">Total Earnings</span>
                    <Wallet className="w-4 h-4 text-[#34D399]" />
                  </div>
                  <p className="text-3xl font-extrabold font-mono text-[#34D399] tabular-nums">
                    {formatTaka(metrics.totalEarnings)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex items-center justify-between">
                  <span className="text-sm text-[#475569] font-medium">Pending Withdraws</span>
                  <span className="font-mono font-bold text-lg text-amber-600">{metrics.pendingWithdraws}</span>
                </div>
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex items-center justify-between">
                  <span className="text-sm text-[#475569] font-medium">Paid Withdraws</span>
                  <span className="font-mono font-bold text-lg text-emerald-600">{metrics.paidWithdraws}</span>
                </div>
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex items-center justify-between">
                  <span className="text-sm text-[#475569] font-medium">Active Surveys</span>
                  <span className="font-mono font-bold text-lg text-[#0F172A]">{metrics.activeSurveys}/{surveys.length}</span>
                </div>
              </div>
            </div>
          )}

          {/* USERS LIST */}
          {tab === 'users' && (
            <div className="space-y-4">
              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by mobile number or name..."
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#10B981]"
                />
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[680px]">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Mobile</th>
                      <th className="px-4 py-3">Coins</th>
                      <th className="px-4 py-3">Pending</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#64748B]">
                          No users found.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((row) => (
                        <tr key={row.account.uid} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-3 font-semibold text-[#0F172A]">
                            {row.data.profile.displayName}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-[#475569]">
                            {row.account.mobileDisplay}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-[#D97706]">
                            {row.data.profile.coinsBalance.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 font-mono text-[#047857]">
                            {formatTaka(row.data.profile.pendingTaka)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                row.account.blocked
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {row.account.blocked ? 'Blocked' : 'Active'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setCoinTarget(row);
                                  setCoinAmount('100');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold hover:bg-amber-100"
                              >
                                +/- Coins
                              </button>
                              <button
                                onClick={() => {
                                  setUsers(toggleBlockUser(row.account.uid));
                                  onDataChanged();
                                  flash(row.account.blocked ? 'User unblocked' : 'User blocked');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9]"
                              >
                                <Ban className="w-3 h-3" />
                                {row.account.blocked ? 'Unblock' : 'Block'}
                              </button>
                              {confirmDeleteUid === row.account.uid ? (
                                <button
                                  onClick={() => {
                                    setUsers(deleteAdminUser(row.account.uid));
                                    setWithdraws(listAllWithdrawRequests());
                                    setConfirmDeleteUid(null);
                                    onDataChanged();
                                    flash('User deleted');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  onClick={() => setConfirmDeleteUid(row.account.uid)}
                                  aria-label="Delete user"
                                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* WITHDRAW REQUESTS */}
          {tab === 'withdraws' && (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[700px]">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#475569]">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {withdraws.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#64748B]">
                        No withdraw requests yet.
                      </td>
                    </tr>
                  ) : (
                    withdraws.map((row) => (
                      <tr key={row.withdrawal.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#0F172A]">{row.userName}</p>
                          <p className="text-xs font-mono text-[#64748B]">{row.userMobile}</p>
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#0F172A]">
                          {row.withdrawal.method}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#475569]">
                          {row.withdrawal.accountNumber}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-[#0F172A]">
                          {formatTaka(row.withdrawal.amountTaka)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${statusBadge(
                              row.withdrawal.status
                            )}`}
                          >
                            {row.withdrawal.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setWithdraws(updateWithdrawStatus(row.userId, row.withdrawal.id, 'scheduled'));
                                onDataChanged();
                                flash('Request approved');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold hover:bg-sky-100"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => {
                                setWithdraws(updateWithdrawStatus(row.userId, row.withdrawal.id, 'rejected'));
                                setUsers(listAllAdminUsers());
                                onDataChanged();
                                flash('Request rejected');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => {
                                setWithdraws(updateWithdrawStatus(row.userId, row.withdrawal.id, 'paid'));
                                onDataChanged();
                                flash('Marked as Paid');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                            >
                              <Check className="w-3 h-3" />
                              Paid
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* SURVEY CONTROL */}
          {tab === 'surveys' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  onClick={openNewSurvey}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B]"
                >
                  <Plus className="w-4 h-4" />
                  Add Survey
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {surveys.map((srv) => (
                  <div
                    key={srv.id}
                    className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-base font-bold text-[#0F172A]">{srv.title}</h3>
                        <button
                          onClick={() => {
                            const next = surveys.map((s) =>
                              s.id === srv.id ? { ...s, enabled: !s.enabled } : s
                            );
                            setSurveys(saveAdminSurveys(next));
                            onDataChanged();
                            flash(srv.enabled ? 'Survey turned OFF' : 'Survey turned ON');
                          }}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 transition-colors ${
                            srv.enabled
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {srv.enabled ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <p className="text-sm text-[#334155]">{srv.question}</p>
                      <p className="text-xs font-mono text-[#64748B]">
                        Reward: {formatTaka(srv.rewardTaka)} • Daily limit: {srv.dailyLimit}
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#F1F5F9]">
                      <button
                        onClick={() => openEditSurvey(srv)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        onClick={() => {
                          const next = surveys.filter((s) => s.id !== srv.id);
                          setSurveys(saveAdminSurveys(next));
                          onDataChanged();
                          flash('Survey deleted');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {tab === 'settings' && (
            <form
              className="bg-white rounded-2xl border border-[#E2E8F0] p-6 max-w-2xl space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                saveAdminSettings(settings);
                onDataChanged();
                setSettingsSaved(true);
                flash('Settings saved');
                window.setTimeout(() => setSettingsSaved(false), 2000);
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#334155]">
                    Points per ৳100
                  </label>
                  <input
                    type="number"
                    min={100}
                    value={settings.coinRatePer100Taka}
                    onChange={(e) =>
                      setSettings({ ...settings, coinRatePer100Taka: Number(e.target.value) })
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] font-mono text-sm focus:outline-none focus:border-[#10B981]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#334155]">
                    First Min Withdraw (৳)
                  </label>
                  <input
                    type="number"
                    min={100}
                    value={settings.firstWithdrawMinTaka}
                    onChange={(e) =>
                      setSettings({ ...settings, firstWithdrawMinTaka: Number(e.target.value) })
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] font-mono text-sm focus:outline-none focus:border-[#10B981]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#334155]">
                    Next Min Withdraw (৳)
                  </label>
                  <input
                    type="number"
                    min={100}
                    value={settings.nextWithdrawMinTaka}
                    onChange={(e) =>
                      setSettings({ ...settings, nextWithdrawMinTaka: Number(e.target.value) })
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] font-mono text-sm focus:outline-none focus:border-[#10B981]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#334155]">bKash Number</label>
                  <input
                    type="tel"
                    value={settings.bkashNumber}
                    onChange={(e) => setSettings({ ...settings, bkashNumber: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] font-mono text-sm focus:outline-none focus:border-[#10B981]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#334155]">Nagad Number</label>
                  <input
                    type="tel"
                    value={settings.nagadNumber}
                    onChange={(e) => setSettings({ ...settings, nagadNumber: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] font-mono text-sm focus:outline-none focus:border-[#10B981]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#334155]">App Notice</label>
                <textarea
                  rows={3}
                  value={settings.appNotice}
                  onChange={(e) => setSettings({ ...settings, appNotice: e.target.value })}
                  placeholder="Optional notice shown on Home screen..."
                  className="w-full p-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#10B981]"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F172A] text-white text-sm font-semibold hover:bg-[#1E293B]"
              >
                {settingsSaved && <CheckCircle2 className="w-4 h-4 text-[#34D399]" />}
                Save Settings
              </button>
            </form>
          )}
        </main>
      </div>

      {/* Add / Remove Coins Modal */}
      {coinTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setCoinTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#0F172A]">
              Adjust Coins — {coinTarget.data.profile.displayName}
            </h3>
            <p className="text-xs font-mono text-[#64748B]">
              Current: {coinTarget.data.profile.coinsBalance.toLocaleString()} coins
            </p>
            <input
              type="number"
              min={1}
              value={coinAmount}
              onChange={(e) => setCoinAmount(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] font-mono text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => {
                  const amt = Math.max(1, Number(coinAmount) || 0);
                  setUsers(adjustUserCoins(coinTarget.account.uid, amt));
                  onDataChanged();
                  setCoinTarget(null);
                  flash(`Added +${amt} coins`);
                }}
                className="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                + Add Coins
              </button>
              <button
                onClick={() => {
                  const amt = Math.max(1, Number(coinAmount) || 0);
                  setUsers(adjustUserCoins(coinTarget.account.uid, -amt));
                  onDataChanged();
                  setCoinTarget(null);
                  flash(`Removed -${amt} coins`);
                }}
                className="py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
              >
                - Remove Coins
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Survey Add/Edit Modal */}
      {surveyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setSurveyModalOpen(false)}
        >
          <form
            className="w-full max-w-md bg-white rounded-2xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveSurvey}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F172A]">
                {editingSurveyId ? 'Edit Survey' : 'Add Survey'}
              </h3>
              <button type="button" onClick={() => setSurveyModalOpen(false)}>
                <X className="w-4 h-4 text-[#64748B]" />
              </button>
            </div>
            <input
              type="text"
              required
              value={srvTitle}
              onChange={(e) => setSrvTitle(e.target.value)}
              placeholder="Survey Title"
              className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm"
            />
            <textarea
              rows={2}
              required
              value={srvQuestion}
              onChange={(e) => setSrvQuestion(e.target.value)}
              placeholder="Survey Question"
              className="w-full p-3.5 rounded-xl border border-[#CBD5E1] text-sm"
            />
            <input
              type="text"
              required
              value={srvOptionsText}
              onChange={(e) => setSrvOptionsText(e.target.value)}
              placeholder="Options (comma separated)"
              className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={10}
                value={srvReward}
                onChange={(e) => setSrvReward(e.target.value)}
                placeholder="Reward (৳)"
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] font-mono text-sm"
              />
              <input
                type="number"
                min={1}
                value={srvLimit}
                onChange={(e) => setSrvLimit(e.target.value)}
                placeholder="Daily Limit"
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] font-mono text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0F172A] text-white text-sm font-semibold hover:bg-[#1E293B]"
            >
              Save Survey
            </button>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
