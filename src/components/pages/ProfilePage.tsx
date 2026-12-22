import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  FileText,
  KeyRound,
  LogOut,
  Radio,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
} from 'lucide-react';
import { BD_CITIES } from '../../lib/catalog';
import { api, type ServerUser, type SocialPostItem } from '../../lib/api';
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
  const [bioInput, setBioInput] = useState(user.bio || '');
  const [saving, setSaving] = useState(false);
  const [savingMedia, setSavingMedia] = useState(false);
  const [myPosts, setMyPosts] = useState<SocialPostItem[]>([]);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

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

  const loadMyPosts = useCallback(async () => {
    try {
      const res = await api.posts({ authorId: user.uid, limit: 20 });
      setMyPosts(res.posts);
    } catch {
      // non-fatal
    }
  }, [user.uid]);

  useEffect(() => {
    void loadAgent();
    void loadMyPosts();
  }, [loadAgent, loadMyPosts]);

  useEffect(() => {
    setNameInput(user.name);
    setPhoneInput(user.mobileLocal);
    setCityInput(user.city || 'ঢাকা');
    setBioInput(user.bio || '');
  }, [user.uid, user.name, user.mobileLocal, user.city, user.bio]);

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      onToast(bn ? 'শুধুমাত্র PNG, JPG, WebP বা GIF ছবি দিন।' : 'Only PNG, JPG, WebP, or GIF images are allowed.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onToast(bn ? 'ছবির সাইজ সর্বোচ্চ ২MB।' : 'Image must be 2MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setSavingMedia(true);
      try {
        const res = await api.updateProfileMedia({
          avatarDataUrl: reader.result,
          avatarMime: file.type,
          avatarName: file.name,
        });
        onUserUpdated(res.user);
        onToast(bn ? 'প্রোফাইল ছবি আপডেট হয়েছে।' : 'Profile photo updated.');
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Unable to upload photo.');
      } finally {
        setSavingMedia(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBio = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMedia(true);
    try {
      const res = await api.updateProfileMedia({ bio: bioInput.trim() });
      onUserUpdated(res.user);
      onToast(bn ? 'বায়ো সংরক্ষিত হয়েছে।' : 'Bio updated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save bio.');
    } finally {
      setSavingMedia(false);
    }
  };

  const handleDeleteOwnPost = async (postId: string) => {
    try {
      await api.deletePost(postId);
      setMyPosts((prev) => prev.filter((p) => p.id !== postId));
      onToast(bn ? 'পোস্ট মুছে ফেলা হয়েছে।' : 'Post deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to delete post.');
    }
  };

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
      <section className="bg-[#171719] rounded-2xl border border-[#26262B] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative shrink-0">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover border border-[#D4AF37]/40"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center text-xl font-bold">
                {initials}
              </div>
            )}
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleUploadAvatar}
              className="hidden"
            />
            <button
              type="button"
              disabled={savingMedia}
              onClick={() => avatarInputRef.current?.click()}
              aria-label={bn ? 'ছবি পরিবর্তন করুন' : 'Change profile photo'}
              className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] flex items-center justify-center shadow border-2 border-[#171719] disabled:opacity-60"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-[#F5F5F5] break-words">{user.name}</h1>
            <p className="text-xs text-[#A1A1AA] font-mono mt-0.5 break-all">{user.mobileDisplay}</p>
            <p className="text-[11px] text-[#D4AF37] font-semibold mt-0.5 capitalize">
              {user.role} · {user.city}
            </p>
            {user.bio && (
              <p className="text-xs text-[#D4D4D8] mt-1 line-clamp-2">{user.bio}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleLang}
            className="h-10 px-3.5 rounded-xl border border-[#26262B] bg-[#111114] text-xs font-semibold text-[#F5F5F5] hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
          >
            {bn ? 'English' : 'বাংলা'}
          </button>
          <button
            type="button"
            onClick={onOpenDownload}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs font-bold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            {bn ? 'অ্যাপ' : 'App'}
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            {bn ? 'লগআউট' : 'Sign out'}
          </button>
        </div>
      </section>

      {/* Public Bio & Own Posts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveBio}
          className="lg:col-span-5 bg-[#171719] rounded-2xl border border-[#26262B] p-6 space-y-3"
        >
          <h2 className="text-base font-bold text-[#F5F5F5]">
            {bn ? 'পাবলিক বায়ো' : 'Public Bio'}
          </h2>
          <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
            {bn
              ? 'অন্যান্য সদস্যরা শুধু আপনার নাম, ছবি, বায়ো ও পোস্ট দেখতে পাবেন। আপনার ব্যালেন্স বা ফোন নম্বর গোপন থাকবে।'
              : 'Other members only see your name, photo, bio, and posts. Your balance and mobile number stay private.'}
          </p>
          <textarea
            rows={3}
            maxLength={240}
            value={bioInput}
            onChange={(e) => setBioInput(e.target.value)}
            placeholder={bn ? 'নিজের সম্পর্কে সংক্ষেপে লিখুন...' : 'Write a short bio...'}
            className="w-full p-3 rounded-xl bg-[#111114] border border-[#26262B] text-xs text-[#F5F5F5] placeholder-[#71717A] focus:outline-none focus:border-[#D4AF37]"
          />
          <button
            type="submit"
            disabled={savingMedia}
            className="w-full h-10 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs font-bold disabled:opacity-60 transition-colors"
          >
            {savingMedia ? (bn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : bn ? 'বায়ো সংরক্ষণ করুন' : 'Save Bio'}
          </button>
        </form>

        <section className="lg:col-span-7 bg-[#171719] rounded-2xl border border-[#26262B] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#F5F5F5]">
              {bn ? `আমার পোস্ট (${myPosts.length})` : `My Posts (${myPosts.length})`}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-xs font-semibold text-[#D4AF37] hover:underline"
            >
              {bn ? 'নতুন পোস্ট' : 'New post'}
            </button>
          </div>
          {myPosts.length === 0 ? (
            <p className="text-xs text-[#A1A1AA] py-4 text-center">
              {bn ? 'আপনি এখনো কোনো পোস্ট করেননি।' : "You haven't posted anything yet."}
            </p>
          ) : (
            <div className="divide-y divide-[#26262B] max-h-72 overflow-y-auto">
              {myPosts.map((p) => (
                <div key={p.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] text-[#A1A1AA]">
                      {formatDateTime(p.createdAt, lang)} · {p.likesCount} likes · {p.commentsCount} comments
                    </p>
                    <p className="text-[#F5F5F5] line-clamp-2 break-words">
                      {p.content || (p.mediaType === 'image' ? 'Image post' : 'Video post')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteOwnPost(p.id)}
                    aria-label="Delete post"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:bg-rose-500/15 hover:text-rose-400 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Agent & Referral Dashboard */}
      <section className="bg-[#171719] rounded-2xl border border-[#26262B] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#F5F5F5] flex items-center gap-2">
              <Users className="w-4.5 h-4.5 text-[#D4AF37]" />
              {bn ? 'এজেন্ট ও রেফারেল ড্যাশবোর্ড' : 'Agent & Referral Dashboard'}
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              {bn
                ? `যাচাইকৃত আয়ের উপর ${agent?.agentSharePct ?? 5}% কমিশন। শুধুমাত্র রেজিস্ট্রেশনে কোনো পেমেন্ট নেই।`
                : `Earn ${agent?.agentSharePct ?? 5}% commission from eligible verified revenue only. No payment for registration alone.`}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
            <div>
              <span className="text-[#A1A1AA] font-sans mr-1.5">{bn ? 'রেফার:' : 'Referrals:'}</span>
              <span className="font-bold text-[#F5F5F5]">{agent?.referralCount ?? 0}</span>
            </div>
            <div>
              <span className="text-[#A1A1AA] font-sans mr-1.5">{bn ? 'কমিশন:' : 'Commission:'}</span>
              <span className="font-bold text-[#D4AF37]">{formatBdt(agent?.totalCommissionBdt ?? 0)}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#111114] border border-[#26262B] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] text-[#A1A1AA]">{bn ? 'রেফারেল কোড' : 'Referral Code'}</p>
              <p className="font-mono font-bold text-sm text-[#D4AF37] break-all">{user.referralCode}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(user.referralCode);
                setCopiedCode(true);
                window.setTimeout(() => setCopiedCode(false), 1600);
              }}
              className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs font-bold shrink-0"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? (bn ? 'কপি' : 'Copied') : (bn ? 'কপি' : 'Copy')}
            </button>
          </div>

          <div className="rounded-xl bg-[#111114] border border-[#26262B] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] text-[#A1A1AA]">{bn ? 'রেফারেল লিংক' : 'Referral Link'}</p>
              <p className="font-mono text-xs text-[#D4D4D8] truncate">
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
              className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-[#1E1E22] border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B0B0D] text-xs font-bold shrink-0 transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? (bn ? 'কপি' : 'Copied') : (bn ? 'লিংক' : 'Copy Link')}
            </button>
          </div>
        </div>

        {agent && agent.commissions.length > 0 ? (
          <div className="divide-y divide-[#26262B] text-xs">
            {agent.commissions.slice(0, 6).map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#F5F5F5] capitalize">
                    {c.sourceType} · {c.commissionPct}%
                  </p>
                  <p className="text-[11px] text-[#A1A1AA]">{formatDateTime(c.createdAt, lang)}</p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="font-bold text-[#D4AF37]">+{formatBdt(c.commissionBdt)}</p>
                  <p className="text-[10px] text-[#A1A1AA] capitalize">{c.status}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#A1A1AA]">
            {bn
              ? 'এখনো কোনো যাচাইকৃত কমিশন নেই। সেলফ-রেফারেল ও ডুপ্লিকেট অ্যাকাউন্ট নিষিদ্ধ।'
              : 'No verified commissions yet. Self-referrals and duplicate accounts are blocked automatically.'}
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Account Details */}
        <section className="lg:col-span-6 bg-[#171719] rounded-2xl border border-[#26262B] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#F5F5F5]">
              {bn ? 'অ্যাকাউন্ট তথ্য' : 'Account Details'}
            </h3>
            <Smartphone className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <form onSubmit={handleSaveProfile} className="space-y-3">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={bn ? 'আপনার নাম' : 'Full name'}
              className="w-full h-11 px-3.5 rounded-xl bg-[#111114] border border-[#26262B] text-sm text-[#F5F5F5] placeholder-[#71717A] focus:outline-none focus:border-[#D4AF37]"
            />
            <input
              type="tel"
              maxLength={11}
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, ''))}
              placeholder="01XXXXXXXXX"
              className="w-full h-11 px-3.5 rounded-xl bg-[#111114] border border-[#26262B] text-[#F5F5F5] placeholder-[#71717A] font-mono text-sm focus:outline-none focus:border-[#D4AF37]"
            />
            <select
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-[#111114] border border-[#26262B] text-sm text-[#F5F5F5] focus:outline-none focus:border-[#D4AF37]"
            >
              {BD_CITIES.map((c) => (
                <option key={c} value={c} className="bg-[#171719] text-[#F5F5F5]">{c}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-sm font-bold disabled:opacity-60 transition-colors"
            >
              {saving ? (bn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : bn ? 'সংরক্ষণ করুন' : 'Save Changes'}
            </button>
          </form>
          <p className="text-[11px] font-mono text-[#A1A1AA] flex items-center gap-1.5 break-all">
            <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            Device: {user.deviceId}
          </p>
        </section>

        {/* Security & Quick Links */}
        <section className="lg:col-span-6 space-y-5">
          <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-6 space-y-4">
            <h3 className="text-base font-bold text-[#F5F5F5] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#D4AF37]" />
              {bn ? 'পাসওয়ার্ড পরিবর্তন' : 'Change Password'}
            </h3>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={bn ? 'বর্তমান পাসওয়ার্ড' : 'Current password'}
                className="w-full h-11 px-3.5 rounded-xl bg-[#111114] border border-[#26262B] text-sm text-[#F5F5F5] placeholder-[#71717A] focus:outline-none focus:border-[#D4AF37]"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={bn ? 'নতুন পাসওয়ার্ড (সর্বনিম্ন ৬ অক্ষর)' : 'New password (min 6 chars)'}
                className="w-full h-11 px-3.5 rounded-xl bg-[#111114] border border-[#26262B] text-sm text-[#F5F5F5] placeholder-[#71717A] focus:outline-none focus:border-[#D4AF37]"
              />
              {passMsg && (
                <p className={`text-xs font-semibold ${passMsg.kind === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {passMsg.text}
                </p>
              )}
              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-[#111114] hover:bg-[#D4AF37] border border-[#D4AF37]/50 text-[#D4AF37] hover:text-[#0B0B0D] text-sm font-bold transition-colors"
              >
                {bn ? 'পাসওয়ার্ড আপডেট করুন' : 'Update Password'}
              </button>
            </form>
          </div>

          <div className="bg-[#171719] rounded-2xl border border-[#26262B] divide-y divide-[#26262B]">
            <button
              type="button"
              onClick={() => onNavigate('adda')}
              className="w-full px-6 py-4 flex items-center justify-between text-sm font-semibold text-[#F5F5F5] hover:bg-[#1E1E22] rounded-t-2xl transition-colors"
            >
              <span className="inline-flex items-center gap-2.5">
                <Radio className="w-4 h-4 text-[#D4AF37]" />
                {bn ? 'পাবলিক আড্ডা রুম' : 'Public Adda Room'}
              </span>
              <span className="text-xs text-[#D4AF37]">→</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className="w-full px-6 py-4 flex items-center justify-between text-sm font-semibold text-[#F5F5F5] hover:bg-[#1E1E22] transition-colors"
            >
              <span className="inline-flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-[#D4AF37]" />
                {bn ? 'শর্তাবলি (Terms of Service)' : 'Terms of Service'}
              </span>
              <span className="text-xs text-[#D4AF37]">→</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="w-full px-6 py-4 flex items-center justify-between text-sm font-semibold text-[#F5F5F5] hover:bg-[#1E1E22] rounded-b-2xl transition-colors"
            >
              <span className="inline-flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                {bn ? 'প্রাইভেসি পলিসি (Privacy Policy)' : 'Privacy Policy'}
              </span>
              <span className="text-xs text-[#D4AF37]">→</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
