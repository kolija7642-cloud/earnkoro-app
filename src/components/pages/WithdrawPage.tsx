import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft, CalendarClock, CheckCircle2, Clock, Lock, ShieldCheck, Wallet } from 'lucide-react';
import {
  api,
  type ConversionItem,
  type PublicSettings,
  type ServerUser,
  type WithdrawalItem,
  type WithdrawalWindowInfo,
} from '../../lib/api';
import { normalizeBdMobile } from '../../lib/localAuth';
import { WITHDRAWAL_STATUS_LABEL, formatBdt, formatDateTime, formatPts, type Lang } from '../../lib/i18n';

interface WithdrawPageProps {
  user: ServerUser;
  lang: Lang;
  onUserUpdated: (user: ServerUser) => void;
  onToast: (msg: string) => void;
}

function formatCountdown(targetIso: string): string {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

export const WithdrawPage: React.FC<WithdrawPageProps> = ({
  user,
  lang,
  onUserUpdated,
  onToast,
}) => {
  const bn = lang === 'bn';
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [windowInfo, setWindowInfo] = useState<WithdrawalWindowInfo | null>(null);
  const [hasThisMonthRequest, setHasThisMonthRequest] = useState(false);
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [method, setMethod] = useState<'bKash' | 'Nagad'>('bKash');
  const [accountNumber, setAccountNumber] = useState(() => normalizeBdMobile(user.mobileLocal || '') || '');
  const [amountInput, setAmountInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [countdownText, setCountdownText] = useState('');

  const [conversions, setConversions] = useState<ConversionItem[]>([]);
  const [pointsInput, setPointsInput] = useState('');
  const [convertConfirmOpen, setConvertConfirmOpen] = useState(false);
  const [converting, setConverting] = useState(false);
  const [convertError, setConvertError] = useState('');
  const [pendingKey, setPendingKey] = useState('');

  useEffect(() => {
    setAccountNumber(normalizeBdMobile(user.mobileLocal || '') || '');
  }, [user.uid, user.mobileLocal]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, walletRes] = await Promise.all([
        api.withdrawals(),
        api.wallet('conversion'),
      ]);
      setSettings(res.settings);
      setWindowInfo(res.withdrawalWindow);
      setHasThisMonthRequest(res.hasThisMonthRequest);
      setWithdrawals(res.withdrawals);
      setConversions(walletRes.conversions);
      onUserUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load withdrawals.');
    } finally {
      setLoading(false);
    }
  }, [onUserUpdated]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!windowInfo) return;
    const targetIso =
      windowInfo.isOpen && windowInfo.currentCloseIso
        ? windowInfo.currentCloseIso
        : windowInfo.nextOpenIso;
    const tick = () => setCountdownText(formatCountdown(targetIso));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [windowInfo]);

  const minWithdraw = settings?.minWithdrawBdt ?? 100;
  const feeFixed = settings?.withdrawFeeBdt ?? 0;
  const feePct = settings?.withdrawFeePct ?? 0;
  const amountNum = Number(amountInput) || 0;
  const estimatedFee = amountNum > 0 ? Number((feeFixed + (amountNum * feePct) / 100).toFixed(2)) : 0;
  const netReceive = Math.max(0, Number((amountNum - estimatedFee).toFixed(2)));

  const canWithdraw = Boolean(
    windowInfo?.isOpen && !hasThisMonthRequest && user.availableBdt >= minWithdraw
  );

  const convertRate = Math.max(1, settings?.conversionPointsPer10Bdt || 100);
  const pointsNum = Math.floor(Number(pointsInput) || 0);
  const bdtReceive = Number(((pointsNum / convertRate) * 10).toFixed(2));

  const openConvertConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setConvertError('');
    if (pointsNum < 10) {
      setConvertError(bn ? 'সর্বনিম্ন ১০ পয়েন্ট লিখুন।' : 'Enter at least 10 points.');
      return;
    }
    if (pointsNum > user.availablePoints) {
      setConvertError(
        bn
          ? 'পর্যাপ্ত উপলব্ধ পয়েন্ট নেই। পেন্ডিং পয়েন্ট কনভার্ট করা যাবে না।'
          : 'Insufficient available points. Pending points cannot be converted.'
      );
      return;
    }
    setPendingKey(`cnv_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
    setConvertConfirmOpen(true);
  };

  const confirmConvert = async () => {
    setConverting(true);
    setConvertError('');
    try {
      const res = await api.convertPoints(pointsNum, pendingKey);
      onUserUpdated(res.user);
      setConvertConfirmOpen(false);
      setPointsInput('');
      onToast(
        bn
          ? `${res.conversion.pointsDeducted} পয়েন্ট = ${formatBdt(res.conversion.bdtCredited)} সফলভাবে ওয়ালেটে যোগ হয়েছে।`
          : `${res.conversion.pointsDeducted} points converted to ${formatBdt(res.conversion.bdtCredited)}.`
      );
      await loadData();
    } catch (err) {
      setConvertError(err instanceof Error ? err.message : 'Conversion failed.');
      setConvertConfirmOpen(false);
    } finally {
      setConverting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);
    const cleanPhone = normalizeBdMobile(accountNumber);
    if (!cleanPhone) {
      setFormMsg({
        kind: 'err',
        text: bn
          ? 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)।'
          : 'Enter a valid 11-digit mobile number (01XXXXXXXXX).',
      });
      return;
    }
    if (amountNum < minWithdraw) {
      setFormMsg({
        kind: 'err',
        text: bn ? `সর্বনিম্ন উত্তোলন ${formatBdt(minWithdraw)}।` : `Minimum withdrawal is ${formatBdt(minWithdraw)}.`,
      });
      return;
    }
    if (amountNum > user.availableBdt) {
      setFormMsg({
        kind: 'err',
        text: bn ? 'পর্যাপ্ত উপলব্ধ BDT ব্যালেন্স নেই।' : 'Insufficient available BDT balance.',
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.requestWithdrawal({
        method,
        accountNumber: cleanPhone,
        amountBdt: amountNum,
      });
      onUserUpdated(res.user);
      setAmountInput('');
      setFormMsg({
        kind: 'ok',
        text: bn
          ? 'উত্তোলন আবেদন জমা হয়েছে ও ব্যালেন্স রিজার্ভ করা হয়েছে।'
          : 'Withdrawal request submitted and balance reserved.',
      });
      onToast(bn ? 'উত্তোলন আবেদন জমা হয়েছে' : 'Withdrawal request submitted');
      await loadData();
    } catch (err) {
      setFormMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Withdrawal request failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-32 bg-[#171719] rounded-2xl border border-[#26262B]" />
        <div className="h-64 bg-[#171719] rounded-2xl border border-[#26262B]" />
      </div>
    );
  }

  if (error || !windowInfo) {
    return (
      <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-400">{error || 'Unable to load withdrawal status.'}</p>
        <button
          type="button"
          onClick={loadData}
          className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-sm font-bold"
        >
          {bn ? 'আবার চেষ্টা করুন' : 'Retry'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 ek-page-enter">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F5F5F5] tracking-tight">
          {bn ? 'মাসিক উত্তোলন' : 'Monthly Withdrawal'}
        </h1>
        <p className="text-xs sm:text-sm text-[#A1A1AA] mt-0.5">
          {bn
            ? `প্রতি মাসে একবার • প্রতি মাসের ${windowInfo.startDay} তারিখ রাত ১২:০০ থেকে ${windowInfo.endDay} তারিখ রাত ১১:৫৯ (Asia/Dhaka)`
            : `Once per calendar month · ${windowInfo.startDay}th 12:00 AM – ${windowInfo.endDay}th 11:59 PM (Asia/Dhaka)`}
        </p>
      </div>

      {/* Window Countdown Banner */}
      <section
        className={`rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border ${
          windowInfo.isOpen
            ? 'bg-[#171719] border-[#D4AF37]/50 text-[#F5F5F5]'
            : 'bg-[#171719] border-[#26262B] text-[#F5F5F5]'
        }`}
      >
        <div className="flex items-start gap-3">
          {windowInfo.isOpen ? (
            <CheckCircle2 className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
          ) : (
            <CalendarClock className="w-5 h-5 text-[#A1A1AA] shrink-0 mt-0.5" />
          )}
          <div>
            <p className="text-sm font-bold text-[#F5F5F5]">
              {windowInfo.isOpen
                ? bn
                  ? 'উত্তোলন উইন্ডো এখন খোলা আছে'
                  : 'Withdrawal window is open'
                : bn
                  ? 'উত্তোলন উইন্ডো বর্তমানে বন্ধ'
                  : 'Withdrawal window is currently closed'}
            </p>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              {windowInfo.isOpen
                ? bn
                  ? `বন্ধ হবে ${windowInfo.endDay} তারিখ রাত ১১:৫৯ (BST)`
                  : `Closes on the ${windowInfo.endDay}th at 11:59 PM BST`
                : bn
                  ? windowInfo.nextOpenLabelBn
                  : `Opens ${windowInfo.nextOpenLabelEn}`}
            </p>
          </div>
        </div>

        {countdownText && (
          <div className="font-mono font-extrabold text-lg tabular-nums text-[#D4AF37] shrink-0">
            {countdownText}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Eligibility & Balances */}
        <section className="lg:col-span-5 space-y-4">
          <div className="bg-[#171719] rounded-2xl border border-[#D4AF37]/40 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#A1A1AA]">
                {bn ? 'উপলব্ধ BDT ব্যালেন্স' : 'Available BDT Balance'}
              </span>
              <span className="w-8 h-8 rounded-lg bg-[#D4AF37] text-[#0B0B0D] flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </span>
            </div>
            <p className="text-4xl font-extrabold font-mono tabular-nums text-[#F5F5F5]">
              {formatBdt(user.availableBdt)}
            </p>
            <div className="pt-3 border-t border-[#26262B] flex items-center justify-between text-xs">
              <span className="text-[#A1A1AA] inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
                {bn ? 'রিজার্ভড ব্যালেন্স' : 'Reserved Balance'}
              </span>
              <span className="font-mono font-bold tabular-nums text-[#D4D4D8]">
                {formatBdt(user.reservedBdt)}
              </span>
            </div>
          </div>

          <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-6 space-y-3">
            <h2 className="text-sm font-bold text-[#F5F5F5] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
              {bn ? 'উত্তোলন যোগ্যতা ও ফি' : 'Eligibility & Fees'}
            </h2>
            <ul className="space-y-2.5 text-xs text-[#D4D4D8]">
              <li className="flex items-center justify-between gap-2">
                <span className="text-[#A1A1AA]">{bn ? 'সর্বনিম্ন উত্তোলন' : 'Minimum withdrawal'}</span>
                <span className="font-mono font-bold text-[#F5F5F5]">{formatBdt(minWithdraw)}</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-[#A1A1AA]">{bn ? 'প্রযোজ্য ফি' : 'Withdrawal fee'}</span>
                <span className="font-mono font-bold text-[#F5F5F5]">
                  {feeFixed === 0 && feePct === 0
                    ? bn ? 'ফ্রি' : 'Free'
                    : `${formatBdt(feeFixed)}${feePct > 0 ? ` + ${feePct}%` : ''}`}
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-[#A1A1AA]">{bn ? 'এই মাসে আবেদন' : 'Used this month'}</span>
                <span className={`font-semibold ${hasThisMonthRequest ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {hasThisMonthRequest ? (bn ? 'হ্যাঁ (১/১)' : 'Yes (1/1)') : (bn ? 'না (০/১)' : 'No (0/1)')}
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-[#A1A1AA]">{bn ? 'উইন্ডো স্ট্যাটাস' : 'Window status'}</span>
                <span className={`font-semibold ${windowInfo.isOpen ? 'text-[#D4AF37]' : 'text-[#A1A1AA]'}`}>
                  {windowInfo.isOpen ? (bn ? 'খোলা' : 'Open') : (bn ? 'বন্ধ' : 'Closed')}
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* Withdrawal Form */}
        <section className="lg:col-span-7 bg-[#171719] rounded-2xl border border-[#26262B] p-6 sm:p-7 space-y-5">
          <h2 className="text-base font-bold text-[#F5F5F5]">
            {bn ? 'উত্তোলনের আবেদন করুন' : 'Request Withdrawal'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {(['bKash', 'Nagad'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`h-12 rounded-xl border text-sm font-bold transition-colors ${
                    method === m
                      ? m === 'bKash'
                        ? 'border-[#E2136E] bg-[#E2136E]/15 text-pink-300'
                        : 'border-[#F04E23] bg-[#F04E23]/15 text-orange-300'
                      : 'border-[#26262B] bg-[#111114] text-[#A1A1AA] hover:text-[#F5F5F5]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="wd-phone" className="block text-xs font-semibold text-[#D4D4D8]">
                  {bn ? `আপনার ${method} নম্বর` : `Recipient ${method} Number`}
                </label>
                <input
                  id="wd-phone"
                  type="tel"
                  maxLength={11}
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                  placeholder="01XXXXXXXXX"
                  autoComplete="tel"
                  className="w-full h-12 px-4 rounded-xl bg-[#111114] border border-[#26262B] text-[#F5F5F5] placeholder-[#71717A] font-mono text-sm focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="wd-amount" className="block text-xs font-semibold text-[#D4D4D8]">
                  {bn ? 'পরিমাণ (BDT)' : 'Withdrawal Amount (BDT)'}
                </label>
                <input
                  id="wd-amount"
                  type="number"
                  min={minWithdraw}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder={`৳${minWithdraw}`}
                  className="w-full h-12 px-4 rounded-xl bg-[#111114] border border-[#26262B] text-[#F5F5F5] placeholder-[#71717A] font-mono text-sm focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            {amountNum > 0 && (
              <div className="rounded-xl bg-[#111114] border border-[#26262B] p-3.5 text-xs flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums">
                <span className="text-[#A1A1AA]">
                  {bn ? `ফি: ${formatBdt(estimatedFee)}` : `Fee: ${formatBdt(estimatedFee)}`}
                </span>
                <span className="font-bold text-[#D4AF37]">
                  {bn ? `প্রাপ্ত: ${formatBdt(netReceive)}` : `You receive: ${formatBdt(netReceive)}`}
                </span>
              </div>
            )}

            {formMsg && (
              <p className={`text-xs font-semibold ${formMsg.kind === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
                {formMsg.text}
              </p>
            )}

            <button
              type="submit"
              disabled={!canWithdraw || submitting}
              className="w-full h-12 rounded-xl bg-[#D4AF37] text-[#0B0B0D] text-sm font-bold hover:bg-[#E8C158] disabled:bg-[#26262B] disabled:text-[#71717A] transition-colors"
            >
              {submitting
                ? bn ? 'জমা হচ্ছে...' : 'Submitting...'
                : !windowInfo.isOpen
                  ? bn ? `উইন্ডো বন্ধ (${windowInfo.startDay} তারিখ খুলবে)` : `Opens ${windowInfo.nextOpenLabelEn}`
                  : hasThisMonthRequest
                    ? bn ? 'এই মাসের আবেদন সম্পন্ন' : 'Monthly limit reached (1/1)'
                    : bn ? 'উত্তোলনের আবেদন করুন' : 'Request Withdrawal'}
            </button>
          </form>
        </section>
      </div>

      {/* Withdrawal History */}
      <section className="bg-[#171719] rounded-2xl border border-[#26262B] p-6 space-y-4">
        <h2 className="text-base font-bold text-[#F5F5F5]">
          {bn ? 'উত্তোলনের ইতিহাস' : 'Withdrawal History'}
        </h2>
        {withdrawals.length === 0 ? (
          <p className="text-xs text-[#A1A1AA] py-6 text-center">
            {bn ? 'এখনো কোনো উত্তোলনের আবেদন নেই।' : 'No withdrawal requests yet.'}
          </p>
        ) : (
          <div className="divide-y divide-[#26262B]">
            {withdrawals.map((w) => {
              const meta = WITHDRAWAL_STATUS_LABEL[w.status] || WITHDRAWAL_STATUS_LABEL.pending;
              return (
                <div key={w.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#F5F5F5] text-sm">
                      {w.method} · <span className="font-mono">{w.accountNumber}</span>
                    </p>
                    <p className="text-[#A1A1AA] mt-0.5 break-words">
                      {w.id} · {formatDateTime(w.createdAt, lang)}
                      {w.paymentRef ? ` · Ref: ${w.paymentRef}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono font-bold text-sm tabular-nums text-[#F5F5F5]">
                      {formatBdt(w.netBdt)}
                    </span>
                    <span className={`font-semibold ${meta.tone}`}>
                      {bn ? meta.bn : meta.en}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Convert Points to BDT (Embedded inside Withdraw page) */}
      <section className="space-y-4 pt-4 border-t border-[#26262B]">
        <div>
          <h2 className="text-xl font-extrabold text-[#F5F5F5] tracking-tight">
            {bn ? 'পয়েন্ট কনভার্ট করুন' : 'Convert Points'}
          </h2>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            {bn
              ? 'কনভার্ট করলে টাকা ওয়ালেটে যোগ হবে; এটি স্বয়ংক্রিয়ভাবে উত্তোলন করে না।'
              : 'Converting moves approved points into your BDT wallet and does not automatically withdraw money.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#171719] rounded-2xl border border-[#D4AF37]/25 p-6 space-y-4">
              <div>
                <p className="text-xs font-medium text-[#A1A1AA]">
                  {bn ? 'কনভার্টযোগ্য উপলব্ধ পয়েন্ট' : 'Eligible Available Points'}
                </p>
                <p className="text-4xl font-extrabold font-mono tabular-nums text-[#D4AF37] mt-1">
                  {user.availablePoints.toLocaleString('en-US')}
                </p>
              </div>
              <div className="pt-4 border-t border-[#26262B] flex items-center justify-between text-xs">
                <span className="text-[#A1A1AA] inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  {bn ? 'পেন্ডিং পয়েন্ট (আলাদা)' : 'Pending Points (separate)'}
                </span>
                <span className="font-mono font-bold tabular-nums text-amber-300">
                  {formatPts(user.pendingPoints)}
                </span>
              </div>
            </div>

            <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-6 space-y-3">
              <h3 className="text-sm font-bold text-[#F5F5F5]">
                {bn ? 'কনভার্সন রেট' : 'Conversion Rate'}
              </h3>
              <div className="divide-y divide-[#26262B] text-xs font-mono tabular-nums">
                {[
                  { pts: 1, bdt: 10 / convertRate },
                  { pts: convertRate, bdt: 10 },
                  { pts: convertRate * 10, bdt: 100 },
                  { pts: convertRate * 50, bdt: 500 },
                ].map((row) => (
                  <div key={row.pts} className="py-2.5 flex items-center justify-between">
                    <span className="text-[#D4D4D8]">{row.pts.toLocaleString('en-US')} points</span>
                    <span className="font-bold text-[#D4AF37]">
                      ৳{row.bdt.toFixed(row.bdt < 1 ? 2 : 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#171719] rounded-2xl border border-[#26262B] p-6 sm:p-7 space-y-5">
            <h3 className="text-base font-bold text-[#F5F5F5]">
              {bn ? 'পয়েন্ট থেকে BDT' : 'Points to BDT'}
            </h3>

            <form onSubmit={openConvertConfirm} className="space-y-5">
              <div className="space-y-2">
                <label htmlFor="wd-convert-pts" className="block text-xs font-semibold text-[#D4D4D8]">
                  {bn ? 'কত পয়েন্ট কনভার্ট করবেন?' : 'Points to convert'}
                </label>
                <input
                  id="wd-convert-pts"
                  type="number"
                  min={10}
                  max={Math.max(10, user.availablePoints)}
                  value={pointsInput}
                  onChange={(e) => {
                    setPointsInput(e.target.value);
                    if (convertError) setConvertError('');
                  }}
                  placeholder="100"
                  className="w-full h-14 px-4 rounded-xl bg-[#111114] border border-[#26262B] font-mono text-lg font-bold text-[#F5F5F5] placeholder-[#71717A] focus:outline-none focus:border-[#D4AF37]"
                />
                <div className="flex flex-wrap gap-2 pt-1">
                  {[100, 1000, 5000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPointsInput(String(preset))}
                      className="px-3 py-1.5 rounded-lg bg-[#111114] border border-[#26262B] text-xs font-mono font-semibold text-[#D4D4D8] hover:border-[#D4AF37] hover:text-[#D4AF37]"
                    >
                      {preset.toLocaleString()}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPointsInput(String(user.availablePoints))}
                    className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/12 border border-[#D4AF37]/40 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B0B0D]"
                  >
                    {bn ? 'সর্বোচ্চ' : 'Max'}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[#111114] border border-[#D4AF37]/30 p-4 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#D4D4D8]">
                  {bn ? 'প্রাপ্ত BDT পরিমাণ' : 'BDT Amount to Receive'}
                </span>
                <span className="text-2xl font-extrabold font-mono tabular-nums text-[#D4AF37]">
                  {formatBdt(bdtReceive)}
                </span>
              </div>

              {convertError && <p className="text-xs font-semibold text-rose-400">{convertError}</p>}

              <button
                type="submit"
                disabled={converting || user.availablePoints < 10}
                className="w-full h-12 rounded-xl bg-[#D4AF37] text-[#0B0B0D] text-sm font-bold hover:bg-[#E8C158] disabled:bg-[#26262B] disabled:text-[#71717A] transition-colors inline-flex items-center justify-center gap-2"
              >
                <ArrowRightLeft className="w-4 h-4" />
                {bn ? 'পয়েন্ট কনভার্ট করুন' : 'Convert Points'}
              </button>
            </form>
          </div>
        </div>

        <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-6 space-y-4">
          <h3 className="text-base font-bold text-[#F5F5F5]">
            {bn ? 'কনভার্সনের ইতিহাস' : 'Conversion History'}
          </h3>
          {conversions.length === 0 ? (
            <p className="text-xs text-[#A1A1AA] py-4 text-center">
              {bn ? 'এখনো কোনো পয়েন্ট কনভার্ট করা হয়নি।' : 'No conversions yet.'}
            </p>
          ) : (
            <div className="divide-y divide-[#26262B]">
              {conversions.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-3 text-sm flex-wrap">
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#F5F5F5]">{c.id}</p>
                    <p className="text-[11px] text-[#A1A1AA]">{formatDateTime(c.createdAt, lang)}</p>
                  </div>
                  <div className="text-right font-mono tabular-nums text-xs">
                    <span className="text-[#A1A1AA]">-{c.pointsDeducted.toLocaleString()} pts</span>
                    <span className="mx-2 text-[#52525B]">→</span>
                    <span className="font-bold text-[#D4AF37]">+{formatBdt(c.bdtCredited)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Conversion Confirmation Dialog */}
      {convertConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConvertConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-[#171719] rounded-2xl p-6 shadow-2xl border border-[#D4AF37]/30 space-y-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-[#F5F5F5]">
                {bn ? 'কনভার্সন নিশ্চিত করুন' : 'Confirm Conversion'}
              </h3>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                {bn
                  ? `${pointsNum.toLocaleString()} পয়েন্ট কেটে ${formatBdt(bdtReceive)} আপনার BDT ওয়ালেটে যোগ করা হবে।`
                  : `Deduct ${pointsNum.toLocaleString()} points and credit ${formatBdt(bdtReceive)} to your BDT wallet.`}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConvertConfirmOpen(false)}
                className="h-11 rounded-xl border border-[#26262B] bg-[#111114] text-xs font-semibold text-[#D4D4D8] hover:text-[#F5F5F5]"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={converting}
                onClick={confirmConvert}
                className="h-11 rounded-xl bg-[#D4AF37] text-[#0B0B0D] text-xs font-bold hover:bg-[#E8C158] disabled:opacity-50"
              >
                {converting ? (bn ? 'হচ্ছে...' : 'Processing...') : bn ? 'নিশ্চিত করুন' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
