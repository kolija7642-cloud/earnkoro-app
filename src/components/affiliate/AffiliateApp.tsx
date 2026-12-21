import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeft,
  Check,
  Copy,
  Headphones,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageCircle,
  Phone,
  Search,
  Send,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  UserX,
  Wallet,
} from 'lucide-react';
import { EarnKoroLogo } from '../EarnKoroLogo';
import {
  api,
  setAffiliateToken,
  type AffiliateCommissionItem,
  type AffiliateMemberItem,
  type AffiliateMessageItem,
  type AffiliatePartner,
  type AffiliateWithdrawalItem,
} from '../../lib/api';
import { formatBdt, formatDateTime, loadSavedLang, saveLang, type Lang } from '../../lib/i18n';

type AffiliateTab = 'dashboard' | 'members' | 'withdraw' | 'support';

interface AffiliateAppProps {
  onBackToMainApp: () => void;
}

export const AffiliateApp: React.FC<AffiliateAppProps> = ({ onBackToMainApp }) => {
  const [lang, setLang] = useState<Lang>(() => loadSavedLang());
  const bn = lang === 'bn';

  const [checkingSession, setCheckingSession] = useState(true);
  const [affiliate, setAffiliate] = useState<AffiliatePartner | null>(null);
  const [tab, setTab] = useState<AffiliateTab>('dashboard');
  const [toast, setToast] = useState<string | null>(null);

  // Login form (NO public signup)
  const [loginMobile, setLoginMobile] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Dashboard state
  const [referralLink, setReferralLink] = useState('');
  const [stats, setStats] = useState({
    totalMembers: 0,
    activeMembers: 0,
    inactiveMembers: 0,
    totalCommissionBdt: 0,
    availableBalanceBdt: 0,
    reservedBalanceBdt: 0,
    totalWithdrawnBdt: 0,
    commissionPct: 10,
  });
  const [recentCommissions, setRecentCommissions] = useState<AffiliateCommissionItem[]>([]);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [minWithdrawBdt, setMinWithdrawBdt] = useState(100);
  const [unreadReplies, setUnreadReplies] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Members state
  const [members, setMembers] = useState<AffiliateMemberItem[]>([]);
  const [memberCounts, setMemberCounts] = useState({ total: 0, active: 0, inactive: 0 });
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [membersLoading, setMembersLoading] = useState(false);

  // Withdraw state
  const [withdrawals, setWithdrawals] = useState<AffiliateWithdrawalItem[]>([]);
  const [wdMethod, setWdMethod] = useState<'bKash' | 'Nagad' | 'Rocket'>('bKash');
  const [wdNumber, setWdNumber] = useState('');
  const [wdAmount, setWdAmount] = useState('');
  const [wdBusy, setWdBusy] = useState(false);
  const [wdError, setWdError] = useState('');

  // Support state
  const [messages, setMessages] = useState<AffiliateMessageItem[]>([]);
  const [msgText, setMsgText] = useState('');
  const [msgBusy, setMsgBusy] = useState(false);
  const [msgError, setMsgError] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const toggleLang = () => {
    setLang((prev) => {
      const next: Lang = prev === 'bn' ? 'en' : 'bn';
      saveLang(next);
      return next;
    });
  };

  const loadDashboard = useCallback(async () => {
    try {
      const data = await api.affiliateDashboard();
      setAffiliate(data.affiliate);
      setReferralLink(data.referralLink);
      setStats(data.stats);
      setRecentCommissions(data.recentCommissions);
      setWhatsappNumber(data.whatsappNumber);
      setMinWithdrawBdt(data.minWithdrawBdt);
      setUnreadReplies(data.unreadAdminReplies);
    } catch {
      // handled by caller
    }
  }, []);

  const loadMembers = useCallback(async (q = memberSearch, status = memberFilter) => {
    setMembersLoading(true);
    try {
      const data = await api.affiliateMembers({ q, status });
      setMembers(data.members);
      setMemberCounts(data.counts);
    } catch {
      // ignore
    } finally {
      setMembersLoading(false);
    }
  }, [memberSearch, memberFilter]);

  const loadWithdrawals = useCallback(async () => {
    try {
      const data = await api.affiliateWithdrawals();
      setAffiliate(data.affiliate);
      setMinWithdrawBdt(data.minWithdrawBdt);
      setWithdrawals(data.withdrawals);
    } catch {
      // ignore
    }
  }, []);

  const loadSupport = useCallback(async () => {
    try {
      const data = await api.affiliateSupport();
      setWhatsappNumber(data.whatsappNumber);
      setMessages(data.messages);
      setUnreadReplies(0);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const res = await api.affiliateMe();
        if (!mounted) return;
        setAffiliate(res.affiliate);
        setWhatsappNumber(res.whatsappNumber);
        setMinWithdrawBdt(res.minWithdrawBdt);
        await loadDashboard();
      } catch {
        if (mounted) setAffiliate(null);
      } finally {
        if (mounted) setCheckingSession(false);
      }
    };
    void init();
    return () => {
      mounted = false;
    };
  }, [loadDashboard]);

  useEffect(() => {
    if (!affiliate) return;
    if (tab === 'dashboard') void loadDashboard();
    if (tab === 'members') void loadMembers(memberSearch, memberFilter);
    if (tab === 'withdraw') void loadWithdrawals();
    if (tab === 'support') void loadSupport();
  }, [affiliate, tab, loadDashboard, loadMembers, loadWithdrawals, loadSupport, memberSearch, memberFilter]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginBusy(true);
    try {
      const res = await api.affiliateLogin({
        mobile: loginMobile.trim(),
        password: loginPassword.trim(),
      });
      setAffiliateToken(res.token);
      setAffiliate(res.affiliate);
      setLoginPassword('');
      setWdNumber(res.affiliate.mobileLocal);
      setTab('dashboard');
      await loadDashboard();
      showToast(bn ? 'লগইন সফল হয়েছে!' : 'Signed in successfully!');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.affiliateLogout();
    } catch {
      // ignore
    }
    setAffiliateToken(null);
    setAffiliate(null);
    setLoginMobile('');
    setLoginPassword('');
    showToast(bn ? 'লগআউট সম্পন্ন' : 'Signed out');
  };

  const handleCopy = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'code') {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1800);
      }
      showToast(kind === 'code' ? (bn ? 'কোড কপি হয়েছে' : 'Code copied') : (bn ? 'লিংক কপি হয়েছে' : 'Link copied'));
    } catch {
      showToast(bn ? 'কপি করা যায়নি' : 'Copy failed');
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWdError('');
    const amountNum = Number(wdAmount);
    if (!Number.isFinite(amountNum) || amountNum < minWithdrawBdt) {
      setWdError(bn ? `সর্বনিম্ন উত্তোলন ৳${minWithdrawBdt}` : `Minimum withdrawal is ৳${minWithdrawBdt}`);
      return;
    }
    setWdBusy(true);
    try {
      const res = await api.affiliateRequestWithdrawal({
        method: wdMethod,
        accountNumber: wdNumber.trim(),
        amountBdt: amountNum,
      });
      setAffiliate(res.affiliate);
      setWdAmount('');
      await Promise.all([loadWithdrawals(), loadDashboard()]);
      showToast(bn ? 'উইথড্র রিকোয়েস্ট পাঠানো হয়েছে!' : 'Withdrawal request submitted!');
    } catch (err) {
      setWdError(err instanceof Error ? err.message : 'Unable to request withdrawal.');
    } finally {
      setWdBusy(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgText.trim()) return;
    setMsgError('');
    setMsgBusy(true);
    try {
      await api.affiliateSendSupportMessage(msgText.trim());
      setMsgText('');
      await loadSupport();
      showToast(bn ? 'মেসেজ অ্যাডমিনের কাছে পাঠানো হয়েছে' : 'Message sent to Admin');
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setMsgBusy(false);
    }
  };

  const fullReferralLink = referralLink.startsWith('http')
    ? referralLink
    : `${typeof window !== 'undefined' ? window.location.origin : ''}${referralLink || `/?ref=${affiliate?.code || ''}`}`;

  const safeWhatsappHref = whatsappNumber ? `https://wa.me/${whatsappNumber.replace(/\D/g, '')}` : '';

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <EarnKoroLogo size={40} />
      </div>
    );
  }

  // ===========================================================================
  // Affiliate Partner Login Screen (NO Public Signup)
  // ===========================================================================
  if (!affiliate) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
        <header className="h-14 md:h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <EarnKoroLogo size={30} />
            <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-bold uppercase tracking-wider">
              Partner
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="px-2.5 h-8 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#334155] hover:border-[#1D4ED8]"
            >
              {bn ? 'EN' : 'বাংলা'}
            </button>
            <button
              type="button"
              onClick={onBackToMainApp}
              className="px-3 h-8 rounded-lg text-xs font-semibold text-[#475569] hover:text-[#0F172A] inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>EarnKoro</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-[#E2E8F0] shadow-xl shadow-slate-900/5 p-6 sm:p-8 space-y-6">
            <div className="space-y-2 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8] text-white mx-auto flex items-center justify-center shadow-lg shadow-blue-600/20">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-[#0F172A]">
                {bn ? 'EarnKoro অ্যাফিলিয়েট পার্টনার লগইন' : 'EarnKoro Affiliate Partner Login'}
              </h1>
              <p className="text-xs text-[#64748B] leading-relaxed">
                {bn
                  ? 'শুধুমাত্র অ্যাডমিন অনুমোদিত ১০ জন বিশেষ পার্টনারের জন্য। নতুন সাইনআপ বন্ধ।'
                  : 'Exclusive portal for 10 admin-approved Affiliate Partners. No public signup.'}
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  {bn ? 'মোবাইল নম্বর (Mobile Number)' : 'Mobile Number'}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={loginMobile}
                    onChange={(e) => setLoginMobile(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#CBD5E1] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  {bn ? 'পাসওয়ার্ড (Password)' : 'Password'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              {loginError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loginBusy}
                className="w-full h-11 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {loginBusy
                  ? bn ? 'লগইন হচ্ছে...' : 'Signing in...'
                  : bn ? 'পার্টনার লগইন করুন' : 'Sign In as Partner'}
              </button>
            </form>

            <div className="pt-2 border-t border-[#F1F5F9] text-center text-[11px] text-[#64748B]">
              {bn
                ? 'অ্যাকাউন্ট পেতে বা পাসওয়ার্ড রিসেট করতে অ্যাডমিনের সাথে যোগাযোগ করুন।'
                : 'Partner accounts are created manually by the EarnKoro Admin.'}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ===========================================================================
  // Authenticated Affiliate Partner App
  // ===========================================================================
  const navItems: { id: AffiliateTab; en: string; bnLabel: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'dashboard', en: 'Dashboard', bnLabel: 'ড্যাশবোর্ড', icon: LayoutDashboard },
    { id: 'members', en: 'Members', bnLabel: 'মেম্বার লিস্ট', icon: Users },
    { id: 'withdraw', en: 'Withdraw', bnLabel: 'উত্তোলন', icon: ArrowDownToLine },
    { id: 'support', en: 'Support', bnLabel: 'সাপোর্ট', icon: Headphones, badge: unreadReplies },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <EarnKoroLogo size={28} />
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#059669] text-[10px] font-bold uppercase tracking-wider shrink-0">
              Affiliate Partner
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#475569]">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative py-1 whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
                  tab === item.id ? 'text-[#1D4ED8]' : 'hover:text-[#0F172A]'
                }`}
              >
                <span>{bn ? item.bnLabel : item.en}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                ) : null}
                {tab === item.id && <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-[#1D4ED8]" />}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="px-2.5 h-9 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#334155] hover:border-[#1D4ED8]"
            >
              {bn ? 'EN' : 'বাংলা'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{bn ? 'লগআউট' : 'Logout'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12 space-y-5">
        {/* =================================================================== */}
        {/* DASHBOARD TAB                                                       */}
        {/* =================================================================== */}
        {tab === 'dashboard' && (
          <div className="space-y-5">
            {/* Greeting + Balance & Withdraw Hero Card */}
            <section className="rounded-3xl bg-gradient-to-br from-[#1D4ED8] via-[#1E40AF] to-[#059669] text-white p-6 shadow-xl shadow-blue-900/15 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-blue-100">
                    {bn ? 'স্বাগতম, অ্যাফিলিয়েট পার্টনার' : 'Welcome back, Affiliate Partner'}
                  </p>
                  <h1 className="text-2xl font-bold mt-0.5">{affiliate.name}</h1>
                  <p className="text-xs text-blue-100 font-mono mt-0.5">{affiliate.mobileDisplay}</p>
                </div>

                {/* 1. My Affiliate Code */}
                <div className="rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20 px-4 py-2.5 flex items-center gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-100">
                      {bn ? 'আমার অ্যাফিলিয়েট কোড' : 'My Affiliate Code'}
                    </p>
                    <p className="text-lg font-extrabold font-mono tracking-wider">{affiliate.code}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(affiliate.code, 'code')}
                    className="w-9 h-9 rounded-xl bg-white text-[#1D4ED8] flex items-center justify-center hover:bg-blue-50 transition-colors"
                    title={bn ? 'কোড কপি করুন' : 'Copy Code'}
                  >
                    {copiedCode ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* 6. My Available Balance */}
                <div className="rounded-2xl bg-white/15 border border-white/20 p-4">
                  <p className="text-xs text-blue-100 font-medium">
                    {bn ? 'আমার বর্তমান ব্যালেন্স (Available Balance)' : 'My Available Balance'}
                  </p>
                  <p className="text-3xl font-extrabold font-mono tabular-nums mt-1">
                    {formatBdt(stats.availableBalanceBdt)}
                  </p>
                  {stats.reservedBalanceBdt > 0 && (
                    <p className="text-[11px] text-emerald-100 mt-1 font-mono">
                      {bn ? 'পেন্ডিং উত্তোলন:' : 'Pending withdrawal:'} {formatBdt(stats.reservedBalanceBdt)}
                    </p>
                  )}
                </div>

                {/* 5. My Total Commission (10%) */}
                <div className="rounded-2xl bg-white/15 border border-white/20 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs text-blue-100 font-medium">
                      {bn
                        ? `মোট কমিশন (${stats.commissionPct}% মেম্বার আয়ের)`
                        : `My Total Commission (${stats.commissionPct}%)`}
                    </p>
                    <p className="text-3xl font-extrabold font-mono tabular-nums mt-1">
                      {formatBdt(stats.totalCommissionBdt)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Row: Copy Referral Link + 7. Withdraw Button */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setTab('withdraw')}
                  className="h-11 px-6 rounded-xl bg-white text-[#059669] hover:bg-emerald-50 text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  <span>{bn ? 'উইথড্র করুন (Withdraw)' : 'Withdraw Balance'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(fullReferralLink, 'link')}
                  className="h-11 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{bn ? 'রেফারেল লিংক কপি' : 'Copy Referral Link'}</span>
                </button>
              </div>
            </section>

            {/* Member Stats Grid (2, 3, 4) */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => {
                  setMemberFilter('all');
                  setTab('members');
                }}
                className="text-left rounded-2xl bg-white border border-[#E2E8F0] p-5 hover:border-[#1D4ED8] transition-colors shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">
                    {bn ? 'মোট মেম্বার (Total Members)' : 'Total Members Joined'}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                    <Users className="w-4.5 h-4.5" />
                  </div>
                </div>
                <p className="text-3xl font-bold font-mono tabular-nums text-[#0F172A] mt-2">
                  {stats.totalMembers}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMemberFilter('active');
                  setTab('members');
                }}
                className="text-left rounded-2xl bg-white border border-[#E2E8F0] p-5 hover:border-[#059669] transition-colors shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">
                    {bn ? 'অ্যাক্টিভ মেম্বার (গত ৭ দিন)' : 'Active Members (7d)'}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
                    <UserCheck className="w-4.5 h-4.5" />
                  </div>
                </div>
                <p className="text-3xl font-bold font-mono tabular-nums text-[#059669] mt-2">
                  {stats.activeMembers}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMemberFilter('inactive');
                  setTab('members');
                }}
                className="text-left rounded-2xl bg-white border border-[#E2E8F0] p-5 hover:border-amber-400 transition-colors shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">
                    {bn ? 'ইনঅ্যাক্টিভ মেম্বার' : 'Inactive Members'}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <UserX className="w-4.5 h-4.5" />
                  </div>
                </div>
                <p className="text-3xl font-bold font-mono tabular-nums text-[#0F172A] mt-2">
                  {stats.inactiveMembers}
                </p>
              </button>
            </section>

            {/* Recent 10% Commission Log */}
            <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4.5 h-4.5 text-[#059669]" />
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    {bn ? 'সাম্প্রতিক ১০% কমিশন (Recent Commissions)' : 'Recent 10% Commissions'}
                  </h2>
                </div>
                <span className="text-xs font-semibold text-[#64748B]">
                  {bn ? `মোট উত্তোলন: ${formatBdt(stats.totalWithdrawnBdt)}` : `Withdrawn: ${formatBdt(stats.totalWithdrawnBdt)}`}
                </span>
              </div>

              {recentCommissions.length === 0 ? (
                <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] py-8 px-4 text-center text-xs text-[#64748B]">
                  {bn
                    ? `আপনার কোড (${affiliate.code}) দিয়ে কেউ EarnKoro-তে জয়েন করে কাজ করে আয় করলে অটোমেটিক ${stats.commissionPct}% কমিশন এখানে যোগ হবে।`
                    : `When members join using ${affiliate.code} and earn from tasks, ${stats.commissionPct}% commission appears here automatically.`}
                </div>
              ) : (
                <div className="divide-y divide-[#F1F5F9]">
                  {recentCommissions.map((c) => (
                    <div key={c.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F172A] truncate">
                          {c.sourceUserName || 'Member'}{' '}
                          <span className="text-[#64748B] font-normal">
                            ({c.sourceType === 'video' ? (bn ? 'ভিডিও' : 'Video') : c.sourceType === 'partner' ? (bn ? 'সার্ভে' : 'Partner') : (bn ? 'টাস্ক' : 'Task')})
                          </span>
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          {bn ? `আয়: ${formatBdt(c.userEarnedBdt)} • ${c.commissionPct}%` : `Earned: ${formatBdt(c.userEarnedBdt)} • ${c.commissionPct}%`} · {formatDateTime(c.createdAt, lang)}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-[#059669] shrink-0">
                        +{formatBdt(c.commissionBdt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* =================================================================== */}
        {/* MEMBERS LIST TAB                                                    */}
        {/* =================================================================== */}
        {tab === 'members' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-[#0F172A]">
                    {bn ? 'মেম্বার লিস্ট (Member List)' : 'Member List'}
                  </h1>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {bn
                      ? 'গত ৭ দিনে কাজ করলে Active, নাহলে Inactive হিসেবে দেখাবে।'
                      : 'Active = completed a task in the last 7 days.'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 bg-[#F1F5F9] p-1 rounded-xl text-xs font-semibold">
                  {([
                    { id: 'all', label: `${bn ? 'সব' : 'All'} (${memberCounts.total})` },
                    { id: 'active', label: `${bn ? 'Active' : 'Active'} (${memberCounts.active})` },
                    { id: 'inactive', label: `${bn ? 'Inactive' : 'Inactive'} (${memberCounts.inactive})` },
                  ] as const).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setMemberFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg transition-colors ${
                        memberFilter === f.id
                          ? 'bg-white text-[#1D4ED8] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder={bn ? 'নাম বা মোবাইল নম্বর দিয়ে খুঁজুন...' : 'Search by name or mobile...'}
                  className="w-full h-10 pl-10 pr-4 rounded-xl border border-[#CBD5E1] text-xs focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              {membersLoading ? (
                <div className="py-10 text-center text-xs text-[#64748B]">
                  {bn ? 'লোড হচ্ছে...' : 'Loading members...'}
                </div>
              ) : members.length === 0 ? (
                <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] py-10 text-center text-xs text-[#64748B]">
                  {bn ? 'কোনো মেম্বার পাওয়া যায়নি।' : 'No members found.'}
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                          <th className="py-2.5 pr-4 font-semibold">{bn ? 'নাম' : 'Name'}</th>
                          <th className="py-2.5 pr-4 font-semibold">{bn ? 'মোবাইল' : 'Mobile'}</th>
                          <th className="py-2.5 pr-4 font-semibold">{bn ? 'জয়েন ডেট' : 'Join Date'}</th>
                          <th className="py-2.5 pr-4 font-semibold text-right">{bn ? 'মোট আয়' : 'Total Earning'}</th>
                          <th className="py-2.5 font-semibold text-right">{bn ? 'স্ট্যাটাস' : 'Status'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {members.map((m) => (
                          <tr key={m.uid}>
                            <td className="py-3 pr-4 font-semibold text-[#0F172A]">{m.name}</td>
                            <td className="py-3 pr-4 font-mono text-[#475569]">{m.mobile}</td>
                            <td className="py-3 pr-4 text-[#64748B]">{formatDateTime(m.joinedAt, lang)}</td>
                            <td className="py-3 pr-4 text-right font-mono font-bold text-[#0F172A]">
                              {formatBdt(m.totalEarnedBdt)}
                            </td>
                            <td className="py-3 text-right">
                              <span
                                className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  m.status === 'active'
                                    ? 'bg-[#ECFDF5] text-[#059669]'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {m.status === 'active' ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden space-y-3">
                    {members.map((m) => (
                      <div key={m.uid} className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#0F172A]">{m.name}</p>
                            <p className="font-mono text-[#64748B] text-[11px]">{m.mobile}</p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              m.status === 'active'
                                ? 'bg-[#ECFDF5] text-[#059669]'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {m.status === 'active' ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#64748B] pt-1 border-t border-[#F1F5F9]">
                          <span>{bn ? 'জয়েন:' : 'Joined:'} {formatDateTime(m.joinedAt, lang)}</span>
                          <span className="font-mono font-bold text-[#0F172A]">{formatBdt(m.totalEarnedBdt)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* WITHDRAW TAB                                                        */}
        {/* =================================================================== */}
        {tab === 'withdraw' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-[#059669]" />
                <h1 className="text-lg font-bold text-[#0F172A]">
                  {bn ? 'কমিশন উত্তোলন (Withdraw)' : 'Withdraw Commission'}
                </h1>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#ECFDF5] border border-emerald-200 p-3">
                  <p className="text-[#047857] font-medium">{bn ? 'উত্তোলনযোগ্য ব্যালেন্স' : 'Available'}</p>
                  <p className="text-xl font-extrabold font-mono text-[#059669] mt-0.5">
                    {formatBdt(affiliate.availableBalanceBdt)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                  <p className="text-[#64748B] font-medium">{bn ? 'পেন্ডিং রিকোয়েস্ট' : 'Reserved'}</p>
                  <p className="text-xl font-extrabold font-mono text-[#0F172A] mt-0.5">
                    {formatBdt(affiliate.reservedBalanceBdt)}
                  </p>
                </div>
              </div>

              <form onSubmit={handleWithdrawSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#334155] mb-1.5">
                    {bn ? 'পেমেন্ট মেথড' : 'Payment Method'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['bKash', 'Nagad', 'Rocket'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setWdMethod(m)}
                        className={`h-10 rounded-xl border font-bold transition-colors ${
                          wdMethod === m
                            ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                            : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#1D4ED8]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1.5">
                    {bn ? `${wdMethod} নম্বর` : `${wdMethod} Number`}
                  </label>
                  <input
                    type="tel"
                    required
                    value={wdNumber}
                    onChange={(e) => setWdNumber(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full h-10 px-3.5 rounded-xl border border-[#CBD5E1] font-mono focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1.5">
                    {bn ? `টাকার পরিমাণ (সর্বনিম্ন ৳${minWithdrawBdt})` : `Amount BDT (Min ৳${minWithdrawBdt})`}
                  </label>
                  <input
                    type="number"
                    min={minWithdrawBdt}
                    step="1"
                    required
                    value={wdAmount}
                    onChange={(e) => setWdAmount(e.target.value)}
                    placeholder={String(minWithdrawBdt)}
                    className="w-full h-10 px-3.5 rounded-xl border border-[#CBD5E1] font-mono focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                {wdError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-rose-700 font-medium">
                    {wdError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={wdBusy}
                  className="w-full h-11 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold disabled:opacity-60 transition-colors"
                >
                  {wdBusy
                    ? bn ? 'পাঠানো হচ্ছে...' : 'Submitting...'
                    : bn ? 'উইথড্র রিকোয়েস্ট পাঠান' : 'Submit Withdrawal'}
                </button>
              </form>
            </div>

            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-xs space-y-4">
              <h2 className="text-sm font-bold text-[#0F172A]">
                {bn ? 'উত্তোলন হিস্ট্রি (History)' : 'Withdrawal History'}
              </h2>
              {withdrawals.length === 0 ? (
                <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] py-10 text-center text-xs text-[#64748B]">
                  {bn ? 'এখনো কোনো উত্তোলন রিকোয়েস্ট নেই।' : 'No withdrawals yet.'}
                </div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {withdrawals.map((w) => (
                    <div key={w.id} className="rounded-xl border border-[#E2E8F0] p-3 flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#0F172A]">
                          {w.method} · <span className="font-mono">{w.accountNumber}</span>
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">{formatDateTime(w.createdAt, lang)}</p>
                        {w.paymentRef && (
                          <p className="text-[11px] text-[#059669] font-mono mt-0.5">Ref: {w.paymentRef}</p>
                        )}
                        {w.adminNote && (
                          <p className="text-[11px] text-[#475569] mt-0.5">{w.adminNote}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono font-bold text-[#0F172A]">{formatBdt(w.amountBdt)}</p>
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            w.status === 'paid'
                              ? 'bg-[#ECFDF5] text-[#059669]'
                              : w.status === 'rejected'
                                ? 'bg-rose-50 text-rose-600'
                                : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {w.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* SUPPORT TAB (WhatsApp Button + Message Box to Admin)                */}
        {/* =================================================================== */}
        {tab === 'support' && (
          <div className="space-y-5">
            {/* WhatsApp Direct Support Card */}
            <div className="rounded-2xl bg-gradient-to-r from-[#059669] to-[#047857] text-white p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-lg font-bold">
                  {bn ? 'অ্যাডমিন সাপোর্ট (Support)' : 'Admin Support'}
                </h1>
                <p className="text-xs text-emerald-100">
                  {bn
                    ? 'জরুরি সহায়তার জন্য সরাসরি WhatsApp-এ মেসেজ করুন অথবা নিচের বক্সে লিখুন।'
                    : 'Reach the EarnKoro Admin directly on WhatsApp or send a message below.'}
                </p>
              </div>
              {safeWhatsappHref ? (
                <a
                  href={safeWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-11 px-5 rounded-xl bg-white text-[#059669] hover:bg-emerald-50 text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors shrink-0"
                >
                  <MessageCircle className="w-4.5 h-4.5" />
                  <span>{bn ? 'WhatsApp-এ যোগাযোগ' : 'Chat on WhatsApp'}</span>
                </a>
              ) : (
                <span className="px-3.5 py-2 rounded-xl bg-white/15 border border-white/25 text-xs font-semibold">
                  {bn ? 'অ্যাডমিন WhatsApp নম্বর এখনো সেট করেননি' : 'WhatsApp number not set by Admin yet'}
                </span>
              )}
            </div>

            {/* Direct Message Box to Admin */}
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-xs space-y-4">
              <h2 className="text-sm font-bold text-[#0F172A]">
                {bn ? 'অ্যাডমিনকে মেসেজ পাঠান (Message Box)' : 'Send a Message to Admin'}
              </h2>

              <div className="max-h-80 overflow-y-auto space-y-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                {messages.length === 0 ? (
                  <p className="text-xs text-[#64748B] text-center py-6">
                    {bn ? 'এখনো কোনো মেসেজ নেই। আপনার প্রশ্ন বা সমস্যা লিখুন।' : 'No messages yet. Write your question or request below.'}
                  </p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex ${m.sender === 'affiliate' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          m.sender === 'affiliate'
                            ? 'bg-[#1D4ED8] text-white rounded-br-sm'
                            : 'bg-white border border-[#E2E8F0] text-[#0F172A] rounded-bl-sm'
                        }`}
                      >
                        <p className="text-[10px] font-bold opacity-75 mb-0.5">
                          {m.sender === 'affiliate' ? (bn ? 'আপনি' : 'You') : (bn ? 'অ্যাডমিন' : 'Admin')}
                        </p>
                        <p className="whitespace-pre-wrap">{m.text}</p>
                        <p className="text-[10px] opacity-70 mt-1">{formatDateTime(m.createdAt, lang)}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendMessage} className="space-y-2.5">
                <textarea
                  rows={3}
                  required
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder={bn ? 'এখানে আপনার মেসেজ লিখুন...' : 'Write your message to Admin...'}
                  className="w-full p-3.5 rounded-xl border border-[#CBD5E1] text-xs focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
                {msgError && (
                  <p className="text-xs text-rose-600 font-medium">{msgError}</p>
                )}
                <button
                  type="submit"
                  disabled={msgBusy || !msgText.trim()}
                  className="h-10 px-5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{msgBusy ? (bn ? 'পাঠানো হচ্ছে...' : 'Sending...') : bn ? 'মেসেজ পাঠান' : 'Send to Admin'}</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0]">
        <div className="grid grid-cols-4 h-full items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center h-full gap-0.5 transition-colors ${
                  active ? 'text-[#1D4ED8]' : 'text-[#64748B]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-semibold truncate">{bn ? item.bnLabel : item.en}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute top-1.5 right-4 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold shadow-xl whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
};
