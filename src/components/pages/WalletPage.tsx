import React, { useEffect, useState } from 'react';
import { Coins, Lock, Wallet } from 'lucide-react';
import {
  FIRST_WITHDRAW_MIN_TAKA,
  NEXT_WITHDRAW_MIN_TAKA,
  POINTS_PER_100_TAKA,
  formatTaka,
} from '../../lib/catalog';
import { normalizeBdMobile } from '../../lib/localAuth';
import type { TransactionRecord, UserProfile, WithdrawalRecord } from '../../lib/dataService';
import { isAdminMobile, type AdminSettings } from '../../lib/adminStore';

interface WalletPageProps {
  profile: UserProfile | null;
  transactions: TransactionRecord[];
  withdrawals: WithdrawalRecord[];
  adminSettings?: AdminSettings;
  busy: boolean;
  onRequireAuth: () => void;
  onWithdraw: (method: 'bKash' | 'Nagad', accountNumber: string, amountTaka: number) => Promise<void>;
  onOpenAdda: () => void;
}

export const WalletPage: React.FC<WalletPageProps> = ({
  profile,
  transactions,
  withdrawals,
  adminSettings,
  busy,
  onRequireAuth,
  onWithdraw,
  onOpenAdda,
}) => {
  const getSafeUserPhone = (raw?: string | null): string => {
    if (!raw) return '';
    const trimmed = raw.trim();
    if (!trimmed || isAdminMobile(trimmed)) return '';
    return normalizeBdMobile(trimmed) || '';
  };

  const [method, setMethod] = useState<'bKash' | 'Nagad'>('bKash');
  const [accountNumber, setAccountNumber] = useState(() => getSafeUserPhone(profile?.phone));
  const [amountInput, setAmountInput] = useState('');
  const [formMsg, setFormMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [convertPoints, setConvertPoints] = useState(1000);

  useEffect(() => {
    setAccountNumber(getSafeUserPhone(profile?.phone));
  }, [profile?.uid, profile?.phone]);

  const pendingTaka = profile?.pendingTaka ?? 0;
  const availableTaka = profile?.availableTaka ?? 0;
  const points = profile?.pointsBalance ?? 0;
  const coins = profile?.coinsBalance ?? 0;
  const coinRate = adminSettings?.coinRatePer100Taka || POINTS_PER_100_TAKA;
  const firstMin = adminSettings?.firstWithdrawMinTaka || FIRST_WITHDRAW_MIN_TAKA;
  const nextMin = adminSettings?.nextWithdrawMinTaka || NEXT_WITHDRAW_MIN_TAKA;
  const minWithdraw = (profile?.withdrawCount ?? 0) === 0 ? firstMin : nextMin;
  const bdPhoneRegex = /^01[3-9][0-9]{8}$/;

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    const cleanPhone = accountNumber.trim();
    const numericAmount = Number(amountInput);
    if (!bdPhoneRegex.test(cleanPhone)) {
      setFormMsg({ kind: 'err', text: 'সঠিক নম্বর দিন' });
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount < minWithdraw) {
      setFormMsg({ kind: 'err', text: `সর্বনিম্ন ৳${minWithdraw}` });
      return;
    }
    if (numericAmount > availableTaka) {
      setFormMsg({ kind: 'err', text: 'পর্যাপ্ত ব্যালেন্স নেই' });
      return;
    }
    await onWithdraw(method, cleanPhone, numericAmount);
    setAmountInput('');
    setFormMsg({ kind: 'ok', text: 'আবেদন জমা হয়েছে' });
  };

  return (
    <div className="space-y-8 ek-page-enter">
      {/* Balance Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white rounded-3xl border border-[#E0E8E3] p-7 space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#4A6359]">পেন্ডিং ব্যালেন্স</span>
            <Lock className="w-4 h-4 text-[#B8860B]" />
          </div>
          <p className="text-4xl font-extrabold font-mono tabular-nums text-[#0E241C] tracking-tight">
            {formatTaka(pendingTaka)}
          </p>
          <ul className="space-y-1.5 text-xs text-[#4A6359] pt-2 border-t border-[#F0F4F2]">
            <li>• তোলা যাবে না</li>
            <li className="font-mono tabular-nums">• {points.toLocaleString()} পয়েন্ট</li>
          </ul>
        </div>

        <div className="bg-[#064E3B] rounded-3xl p-7 text-white space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#E8C158]">উত্তোলনযোগ্য ব্যালেন্স</span>
            <Wallet className="w-4 h-4 text-[#E8C158]" />
          </div>
          <p className="text-4xl font-extrabold font-mono tabular-nums tracking-tight">
            {formatTaka(availableTaka)}
          </p>
          <ul className="space-y-1.5 text-xs text-white/85 pt-2 border-t border-white/15">
            <li>• তোলা যাবে</li>
            <li>• bKash / Nagad</li>
          </ul>
        </div>

        <div className="bg-white rounded-3xl border border-[#E0E8E3] p-7 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#4A6359]">গিফট কয়েন</span>
              <Coins className="w-4 h-4 text-[#B8860B]" />
            </div>
            <p className="text-4xl font-extrabold font-mono tabular-nums text-[#0E241C] tracking-tight">
              {coins.toLocaleString()}
            </p>
          </div>
          <div className="space-y-2.5 pt-2 border-t border-[#F0F4F2]">
            <p className="text-xs text-[#4A6359]">• Host 30% / Singer 30% / App 40%</p>
            <button onClick={onOpenAdda} className="text-xs font-bold text-[#E2136E] hover:underline">
              কয়েন কিনুন
            </button>
          </div>
        </div>
      </section>

      {/* Payment Info & Withdraw */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white rounded-3xl border border-[#E0E8E3] p-7 space-y-5">
          <h2 className="text-base font-bold text-[#0E241C]">পেমেন্ট তথ্য</h2>
          <ul className="space-y-3 text-sm text-[#0E241C]">
            <li>• {coinRate} পয়েন্ট = ১০০ টাকা</li>
            <li>• পেমেন্ট: পরের মাসের ১০ তারিখ</li>
            <li>• প্রথমবার: {firstMin} টাকা</li>
            <li>• এরপর: {nextMin} টাকা</li>
            {adminSettings?.bkashNumber && !isAdminMobile(adminSettings.bkashNumber) && (
              <li>• bKash: {adminSettings.bkashNumber}</li>
            )}
            {adminSettings?.nagadNumber && !isAdminMobile(adminSettings.nagadNumber) && (
              <li>• Nagad: {adminSettings.nagadNumber}</li>
            )}
            {(!adminSettings?.bkashNumber || isAdminMobile(adminSettings.bkashNumber)) &&
              (!adminSettings?.nagadNumber || isAdminMobile(adminSettings.nagadNumber)) && (
                <li>• মাধ্যম: bKash / Nagad</li>
              )}
          </ul>

          <div className="pt-4 border-t border-[#F0F4F2] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#4A6359]">হিসাব</span>
              <span className="font-mono font-bold text-[#047857] tabular-nums">
                {convertPoints.toLocaleString()} = {formatTaka((convertPoints / coinRate) * 100)}
              </span>
            </div>
            <input
              type="range"
              min={1000}
              max={50000}
              step={500}
              value={convertPoints}
              onChange={(e) => setConvertPoints(Number(e.target.value))}
              className="w-full accent-[#047857]"
            />
          </div>
        </section>

        <section className="lg:col-span-7 bg-white rounded-3xl border border-[#E0E8E3] p-7 space-y-5">
          <h2 className="text-base font-bold text-[#0E241C]">টাকা উত্তোলন</h2>

          <form onSubmit={handleWithdrawSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {(['bKash', 'Nagad'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`py-3.5 rounded-2xl border text-sm font-bold transition-colors min-h-[48px] ${
                    method === m
                      ? m === 'bKash'
                        ? 'border-[#E2136E] bg-[#E2136E]/8 text-[#C40E5E]'
                        : 'border-[#F04E23] bg-[#F04E23]/8 text-[#D13F18]'
                      : 'border-[#DCE6E0] text-[#4A6359] hover:text-[#0E241C]'
                  }`}
                >
                  • {m}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#4A6359]">
                  আপনার {method} নম্বর
                </label>
                <input
                  type="tel"
                  maxLength={11}
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                  placeholder="01XXXXXXXXX"
                  autoComplete="tel"
                  className="w-full px-4 py-3 rounded-2xl border border-[#DCE6E0] font-mono text-sm focus:outline-none focus:border-[#047857]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#4A6359]">
                  পরিমাণ (৳)
                </label>
                <input
                  type="number"
                  min={minWithdraw}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder={`৳${minWithdraw}`}
                  className="w-full px-4 py-3 rounded-2xl border border-[#DCE6E0] font-mono text-sm focus:outline-none focus:border-[#047857]"
                />
              </div>
            </div>

            {formMsg && (
              <p className={`text-xs font-semibold ${formMsg.kind === 'ok' ? 'text-[#047857]' : 'text-rose-700'}`}>
                {formMsg.text}
              </p>
            )}

            <button
              disabled={busy}
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] disabled:opacity-50 min-h-[48px]"
            >
              {profile ? `${method}-এ তুলুন` : 'লগইন করুন'}
            </button>
          </form>
        </section>
      </div>

      {/* History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-3xl border border-[#E0E8E3] p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#0E241C]">উত্তোলনের ইতিহাস</h3>
          {withdrawals.length === 0 ? (
            <p className="text-xs text-[#4A6359]">কোনো আবেদন নেই</p>
          ) : (
            <div className="divide-y divide-[#F0F4F2]">
              {withdrawals.map((w) => (
                <div key={w.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-[#0E241C]">{w.method}</p>
                    <p className="text-xs text-[#4A6359] font-mono">{w.accountNumber}</p>
                  </div>
                  <span className="font-mono font-bold tabular-nums text-[#064E3B]">
                    {formatTaka(w.amountTaka)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white rounded-3xl border border-[#E0E8E3] p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#0E241C]">সাম্প্রতিক হিসাব</h3>
          {transactions.length === 0 ? (
            <p className="text-xs text-[#4A6359]">কোনো লেনদেন নেই</p>
          ) : (
            <div className="divide-y divide-[#F0F4F2]">
              {transactions.slice(0, 8).map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <p className="font-medium text-[#0E241C] truncate">{tx.title}</p>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    {tx.takaDelta !== 0 && (
                      <span className={`font-bold ${tx.takaDelta >= 0 ? 'text-[#047857]' : 'text-rose-700'}`}>
                        {tx.takaDelta >= 0 ? '+' : ''}৳{Math.abs(tx.takaDelta)}
                      </span>
                    )}
                    {tx.takaDelta === 0 && tx.pointsDelta !== 0 && (
                      <span className="font-bold text-[#B8860B]">
                        {tx.pointsDelta > 0 ? '+' : ''}{tx.pointsDelta}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
