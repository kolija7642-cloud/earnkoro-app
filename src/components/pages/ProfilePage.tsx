import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  LogOut,
  ShieldCheck,
  Smartphone,
  User as UserIcon,
} from 'lucide-react';
import { BD_CITIES, EARN_METHODS } from '../../lib/catalog';
import type { UserProfile } from '../../lib/dataService';

interface ProfilePageProps {
  profile: UserProfile | null;
  busy: boolean;
  onSaveAccount: (details: { displayName: string; phone: string; city: string }) => Promise<void>;
  onRequireAuth: () => void;
  onSignOut: () => Promise<void>;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  busy,
  onSaveAccount,
  onRequireAuth,
  onSignOut,
}) => {
  const [nameInput, setNameInput] = useState(profile?.displayName || '');
  const [phoneInput, setPhoneInput] = useState(profile?.phone || '');
  const [cityInput, setCityInput] = useState(profile?.city || 'ঢাকা');
  const [saved, setSaved] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  const initials = (profile?.displayName || 'EK')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6 ek-page-enter">
      {/* Profile Hero */}
      <section className="bg-white rounded-3xl border border-[#E0E8E3] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-[#064E3B] text-[#F3D174] flex items-center justify-center text-xl font-extrabold shrink-0">
            {profile ? initials : <UserIcon className="w-7 h-7" />}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0E241C] truncate">
              {profile ? profile.displayName : 'গেস্ট অ্যাকাউন্ট'}
            </h1>
            <p className="text-xs text-[#4A6359] mt-0.5 truncate">
              {profile ? profile.phone || 'নম্বর যোগ করুন' : '১ মোবাইল = ১ অ্যাকাউন্ট'}
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {profile ? (
            <button
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#DCE6E0] text-xs font-semibold text-rose-700 hover:bg-rose-50 min-h-[40px]"
            >
              <LogOut className="w-3.5 h-3.5" />
              লগআউট
            </button>
          ) : (
            <button
              onClick={onRequireAuth}
              className="px-5 py-2.5 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#047857] min-h-[40px]"
            >
              লগইন করুন
            </button>
          )}
        </div>
      </section>

      {/* Rules Card */}
      <section className="bg-[#064E3B] rounded-3xl p-6 sm:p-7 text-white space-y-4">
        <h2 className="text-base font-bold text-[#E8C158]">নিয়মাবলি</h2>
        <ul className="space-y-2.5 text-sm sm:text-base font-semibold">
          <li>• ১ মোবাইল = ১ অ্যাকাউন্ট</li>
          <li>• VPN নিষেধ</li>
          <li>• প্রাইভেট পেইড কল নিষেধ</li>
        </ul>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Account Settings */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-[#E0E8E3] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0E241C]">অ্যাকাউন্ট তথ্য</h3>
            <Smartphone className="w-4 h-4 text-[#047857]" />
          </div>

          {profile ? (
            <>
              <div className="rounded-xl bg-[#F5F8F6] px-3.5 py-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] text-[#4A6359]">রেফার কোড</p>
                  <p className="text-sm font-mono font-extrabold text-[#064E3B]">{profile.referralCode}</p>
                </div>
                <button
                  onClick={() => {
                    void navigator.clipboard?.writeText(profile.referralCode);
                    setCopiedRef(true);
                    window.setTimeout(() => setCopiedRef(false), 1600);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#064E3B] text-white text-xs font-semibold"
                >
                  {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedRef ? 'কপি হয়েছে' : 'কপি'}
                </button>
              </div>

              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onSaveAccount({
                    displayName: nameInput || profile.displayName,
                    phone: phoneInput,
                    city: cityInput,
                  });
                  setSaved(true);
                  window.setTimeout(() => setSaved(false), 1800);
                }}
              >
                <input
                  type="text"
                  maxLength={80}
                  value={nameInput || profile.displayName}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="আপনার নাম"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6E0] text-sm focus:outline-none focus:border-[#047857]"
                />
                <input
                  type="tel"
                  maxLength={11}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="bKash / Nagad নম্বর"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6E0] font-mono text-sm focus:outline-none focus:border-[#047857]"
                />
                <select
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE6E0] text-sm bg-white focus:outline-none focus:border-[#047857]"
                >
                  {BD_CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <button
                  disabled={busy}
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857]"
                >
                  {saved && <CheckCircle2 className="w-4 h-4" />}
                  {saved ? 'সংরক্ষিত' : 'সংরক্ষণ করুন'}
                </button>
              </form>
              <p className="text-[11px] font-mono text-[#4A6359] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#047857]" />
                {profile.deviceId}
              </p>
            </>
          ) : (
            <button
              onClick={onRequireAuth}
              className="w-full py-3 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857]"
            >
              লগইন করুন
            </button>
          )}
        </section>

        {/* 4 Earn Rates */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-[#E0E8E3] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E9F0EC] flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0E241C]">আয়ের তালিকা</h3>
            <span className="text-xs text-[#4A6359]">১০০০ পয়েন্ট = ১০০ টাকা</span>
          </div>
          <div className="divide-y divide-[#F0F4F2]">
            {EARN_METHODS.map((m) => (
              <div key={m.id} className="px-6 py-3.5 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <span className="font-mono text-xs text-[#61786F] mr-2">{m.order}.</span>
                  <span className="font-bold text-[#0E241C]">{m.titleBn}</span>
                  <span className="text-xs text-[#4A6359] ml-2">{m.limitBn}</span>
                </div>
                <span className="font-mono tabular-nums font-bold text-[#064E3B] text-xs whitespace-nowrap shrink-0">
                  {m.rewardBn}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
