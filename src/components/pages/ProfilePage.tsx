import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  KeyRound,
  LogOut,
  Radio,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import { BD_CITIES } from '../../lib/catalog';
import { api, type ServerUser } from '../../lib/api';
import { formatBdt, formatDateTime, type Lang } from '../../lib/i18n';
import type { AppPage } from './HomePage';

interface ProfilePageProps {
  user: ServerUser;
  lang: Lang;
  onToggleLang: () => void;
  onUserUpdated: (user: ServerUser) => void;
  onNavigate: (page: AppPage) => void;
  onSignOut: () => Promise<void>;
  onOpenDownload: () => void;
  onToast: (msg: string) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  user,
  lang,
  onToggleLang,
  onUserUpdated,
  onNavigate,
  onSignOut,
  onOpenDownload,
  onToast,
}) => {
  const bn = lang === 'bn';
  const [nameInput, setNameInput] = useState(user.name);
  const [phoneInput, setPhoneInput] = useState(user.mobileLocal);
  const [cityInput, setCityInput] = useState(user.city || 'ঢাকা');
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passMsg, setPassMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [agent, setAgent] = useState<{
    referralCode: string;
    referralLink: string;
    role: string;
    agentSharePct: number;
    referralCount: number;
    totalCommissionBdt: number;
    referrals: { uid: string; name: string; joinedAt: string; blocked: boolean }[];
    commissions: {
      id: string;
      sourceType: string;
      grossRevenueBdt: number;
      commissionPct: number;
      commissionBdt: number;
      status: string;
      createdAt: string;
    }[];
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const loadAgent = useCallback(async () => {
    try {
      const res = await api.agent();
      setAgent(res);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    void loadAgent();
  }, [loadAgent]);

  useEffect(() => {
    setNameInput(user.name);
    setPhoneInput(user.mobileLocal);
    setCityInput(user.city || 'ঢাকা');
  }, [user.uid, user.name, user.mobileLocal, user.city]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateProfile({
        name: nameInput,
        phone: phoneInput,
        city: cityInput,
      });
      onUserUpdated(res.user);
      onToast(bn ? 'প্রোফাইল সংরক্ষিত হয়েছে।' : 'Profile updated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPassMsg({ kind: 'ok', text: bn ? 'পাসওয়ার্ড পরিবর্তন হয়েছে।' : 'Password updated.' });
    } catch (err) {
      setPassMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to change password.' });
    }
  };

  const initials = (user.name || 'EK')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6 ek-page-enter">
      {/* Header Card */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-[#1D4ED8] text-white flex items-center justify-center text-xl font-bold shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-[#0F172A] truncate">{user.name}</h1>
            <p className="text-xs text-[#64748B] font-mono mt-0.5 truncate">{user.mobileDisplay}</p>
            <p className="text-[11px] text-[#059669] font-semibold mt-0.5 capitalize">
              {user.role} · {user.city}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleLang}
            className="h-10 px-3.5 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:border-[#1D4ED8]"
          >
            {bn ? 'English' : 'বাংলা'}
          </button>
          <button
            type="button"
            onClick={onOpenDownload}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857]"
          >
            <Download className="w-3.5 h-3.5" />
            {bn ? 'অ্যাপ' : 'App'}
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            {bn ? 'লগআউট' : 'Sign out'}
          </button>
        </div>
      </section>

      {/* Agent & Referral Dashboard */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
              <Users className="w-4.5 h-4.5 text-[#1D4ED8]" />
              {bn ? 'এজেন্ট ও রেফারেল ড্যাশবোর্ড' : 'Agent & Referral Dashboard'}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {bn
                ? `যাচাইকৃত আয়ের উপর ${agent?.agentSharePct ?? 5}% কমিশন। শুধুমাত্র রেজিস্ট্রেশনে কোনো পেমেন্ট নেই।`
                : `Earn ${agent?.agentSharePct ?? 5}% commission from eligible verified revenue only. No payment for registration alone.`}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
            <div>
              <span className="text-[#64748B] font-sans mr-1.5">{bn ? 'রেফার:' : 'Referrals:'}</span>
              <span className="font-bold text-[#0F172A]">{agent?.referralCount ?? 0}</span>
            </div>
            <div>
              <span className="text-[#64748B] font-sans mr-1.5">{bn ? 'কমিশন:' : 'Commission:'}</span>
              <span className="font-bold text-[#059669]">{formatBdt(agent?.totalCommissionBdt ?? 0)}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] text-[#64748B]">{bn ? 'রেফারেল কোড' : 'Referral Code'}</p>
              <p className="font-mono font-bold text-sm text-[#1D4ED8]">{user.referralCode}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(user.referralCode);
                setCopiedCode(true);
                window.setTimeout(() => setCopiedCode(false), 1600);
              }}
              className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold shrink-0"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? (bn ? 'কপি' : 'Copied') : (bn ? 'কপি' : 'Copy')}
            </button>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] text-[#64748B]">{bn ? 'রেফারেল লিংক' : 'Referral Link'}</p>
              <p className="font-mono text-xs text-[#334155] truncate">
                {agent?.referralLink || `${window.location.origin}/?ref=${user.referralCode}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const link = agent?.referralLink || `${window.location.origin}/?ref=${user.referralCode}`;
                void navigator.clipboard?.writeText(link);
                setCopiedLink(true);
                window.setTimeout(() => setCopiedLink(false), 1600);
              }}
              className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-[#059669] text-white text-xs font-semibold shrink-0"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? (bn ? 'কপি' : 'Copied') : (bn ? 'লিংক' : 'Copy Link')}
            </button>
          </div>
        </div>

        {agent && agent.commissions.length > 0 ? (
          <div className="divide-y divide-[#F1F5F9] text-xs">
            {agent.commissions.slice(0, 6).map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#0F172A] capitalize">
                    {c.sourceType} · {c.commissionPct}%
                  </p>
                  <p className="text-[11px] text-[#64748B]">{formatDateTime(c.createdAt, lang)}</p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="font-bold text-[#059669]">+{formatBdt(c.commissionBdt)}</p>
                  <p className="text-[10px] text-[#64748B] capitalize">{c.status}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#64748B]">
            {bn
              ? 'এখনো কোনো যাচাইকৃত কমিশন নেই। সেলফ-রেফারেল ও ডুপ্লিকেট অ্যাকাউন্ট নিষিদ্ধ।'
              : 'No verified commissions yet. Self-referrals and duplicate accounts are blocked automatically.'}
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Account Details */}
        <section className="lg:col-span-6 bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0F172A]">
              {bn ? 'অ্যাকাউন্ট তথ্য' : 'Account Details'}
            </h3>
            <Smartphone className="w-4 h-4 text-[#1D4ED8]" />
          </div>
          <form onSubmit={handleSaveProfile} className="space-y-3">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={bn ? 'আপনার নাম' : 'Full name'}
              className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
            <input
              type="tel"
              maxLength={11}
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, ''))}
              placeholder="01XXXXXXXXX"
              className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] font-mono text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
            <select
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#1D4ED8]"
            >
              {BD_CITIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] disabled:opacity-60"
            >
              {saving ? (bn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : bn ? 'সংরক্ষণ করুন' : 'Save Changes'}
            </button>
          </form>
          <p className="text-[11px] font-mono text-[#64748B] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
            Device: {user.deviceId}
          </p>
        </section>

        {/* Security & Quick Links */}
        <section className="lg:col-span-6 space-y-5">
          <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#059669]" />
              {bn ? 'পাসওয়ার্ড পরিবর্তন' : 'Change Password'}
            </h3>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={bn ? 'বর্তমান পাসওয়ার্ড' : 'Current password'}
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={bn ? 'নতুন পাসওয়ার্ড (সর্বনিম্ন ৬ অক্ষর)' : 'New password (min 6 chars)'}
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
              {passMsg && (
                <p className={`text-xs font-semibold ${passMsg.kind === 'ok' ? 'text-[#059669]' : 'text-rose-600'}`}>
                  {passMsg.text}
                </p>
              )}
              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-[#059669] text-white text-sm font-semibold hover:bg-[#047857]"
              >
                {bn ? 'পাসওয়ার্ড আপডেট করুন' : 'Update Password'}
              </button>
            </form>
          </div>

          <div className="bg-white rounded-3xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
            <button
              type="button"
              onClick={() => onNavigate('adda')}
              className="w-full px-6 py-4 flex items-center justify-between text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC] rounded-t-3xl"
            >
              <span className="inline-flex items-center gap-2.5">
                <Radio className="w-4 h-4 text-[#059669]" />
                {bn ? 'পাবলিক আড্ডা রুম' : 'Public Adda Room'}
              </span>
              <span className="text-xs text-[#64748B]">→</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('legal')}
              className="w-full px-6 py-4 flex items-center justify-between text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC] rounded-b-3xl"
            >
              <span className="inline-flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-[#1D4ED8]" />
                {bn ? 'প্রাইভেসি পলিসি ও শর্তাবলি' : 'Privacy Policy & Terms'}
              </span>
              <span className="text-xs text-[#64748B]">→</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
