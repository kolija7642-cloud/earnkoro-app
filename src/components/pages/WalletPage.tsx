import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft, ArrowUpRight, Clock, Coins, Lock, Wallet } from 'lucide-react';
import { api, type PublicSettings, type ServerUser, type TransactionItem } from '../../lib/api';
import { formatBdt, formatDateTime, formatPts, type Lang } from '../../lib/i18n';
import type { AppPage } from './HomePage';

interface WalletPageProps {
  user: ServerUser;
  lang: Lang;
  onUserUpdated: (user: ServerUser) => void;
  onNavigate: (page: AppPage) => void;
}

const TX_FILTERS = [
  { id: 'all', en: 'All', bn: 'সব' },
  { id: 'task_reward', en: 'Tasks', bn: 'টাস্ক' },
  { id: 'partner_credit', en: 'Partners', bn: 'পার্টনার' },
  { id: 'conversion', en: 'Conversions', bn: 'কনভার্সন' },
  { id: 'commission', en: 'Commissions', bn: 'কমিশন' },
  { id: 'partner_reversal', en: 'Reversals', bn: 'রিভার্সাল' },
  { id: 'withdrawal_request', en: 'Withdrawals', bn: 'উত্তোলন' },
];

export const WalletPage: React.FC<WalletPageProps> = ({
  user,
  lang,
  onUserUpdated,
  onNavigate,
}) => {
  const bn = lang === 'bn';
  const [filter, setFilter] = useState('all');
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWallet = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.wallet(filter);
      setTransactions(res.transactions);
      setSettings(res.settings);
      onUserUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load wallet.');
    } finally {
      setLoading(false);
    }
  }, [filter, onUserUpdated]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  const rate = Math.max(1, settings?.conversionPointsPer10Bdt || 100);
  const estimatedBdt = (user.availablePoints / rate) * 10;

  return (
    <div className="space-y-6 ek-page-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F5F5F5] tracking-tight">
            {bn ? 'ওয়ালেট ও হিসাব' : 'Wallet & Ledger'}
          </h1>
          <p className="text-xs sm:text-sm text-[#A1A1AA] mt-0.5">
            {bn
              ? 'পয়েন্ট ও টাকা আলাদাভাবে সংরক্ষিত ও যাচাইযোগ্য।'
              : 'Separate audited balances for points, BDT, and reserved withdrawals.'}
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('convert')}
            className="inline-flex items-center justify-center gap-2 px-4 h-11 rounded-xl bg-[#171719] hover:bg-[#1E1E22] border border-[#D4AF37]/50 text-[#D4AF37] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
          >
            <ArrowRightLeft className="w-4 h-4 shrink-0" />
            <span>{bn ? 'পয়েন্ট কনভার্ট' : 'Convert Points'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('withdraw')}
            className="inline-flex items-center justify-center gap-1.5 px-4 h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
          >
            <span>{bn ? 'উত্তোলন' : 'Withdraw'}</span>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>

      {/* 4 Clearly Distinguishable Balance Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Available Points */}
        <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#A1A1AA]">
            <span>{bn ? 'উপলব্ধ পয়েন্ট' : 'Available Points'}</span>
            <span className="w-8 h-8 rounded-lg bg-[#D4AF37]/12 text-[#D4AF37] flex items-center justify-center shrink-0">
              <Coins className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-[#F5F5F5]">
            {user.availablePoints.toLocaleString('en-US')}
          </p>
          <p className="text-xs text-[#D4AF37] font-mono tabular-nums">
            ≈ {formatBdt(estimatedBdt)}
          </p>
        </div>

        {/* Pending Points */}
        <div className="bg-[#171719] rounded-2xl border border-amber-500/25 p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#A1A1AA]">
            <span>{bn ? 'পেন্ডিং পয়েন্ট' : 'Pending Points'}</span>
            <span className="w-8 h-8 rounded-lg bg-amber-500/12 text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-amber-300">
            {user.pendingPoints.toLocaleString('en-US')}
          </p>
          <p className="text-xs text-[#A1A1AA]">
            {bn ? 'কনভার্টযোগ্য নয়' : 'Not convertible yet'}
          </p>
        </div>

        {/* Available BDT (Featured Gold-Bordered Card) */}
        <div className="bg-gradient-to-br from-[#1B1810] via-[#171719] to-[#171719] rounded-2xl border border-[#D4AF37]/55 p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#E8C158]">
            <span>{bn ? 'উপলব্ধ টাকা' : 'Available BDT'}</span>
            <span className="w-8 h-8 rounded-lg bg-[#D4AF37] text-[#0B0B0D] flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-[#F5F5F5]">
            {formatBdt(user.availableBdt)}
          </p>
          <p className="text-xs text-[#D4D4D8]">
            {bn ? 'মাসিক উইন্ডোতে তোলা যাবে' : 'Eligible during 10th–15th'}
          </p>
        </div>

        {/* Reserved Withdrawal */}
        <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#A1A1AA]">
            <span>{bn ? 'রিজার্ভড উত্তোলন' : 'Reserved Withdrawal'}</span>
            <span className="w-8 h-8 rounded-lg bg-[#26262B] text-[#D4D4D8] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-[#D4D4D8]">
            {formatBdt(user.reservedBdt)}
          </p>
          <p className="text-xs text-[#A1A1AA]">
            {bn ? 'প্রত্যাখ্যাত হলে ফেরত যাবে' : 'Returned if rejected'}
          </p>
        </div>
      </section>

      {/* Conversion Rate Shortcut Strip */}
      <section className="rounded-2xl bg-[#171719] border border-[#D4AF37]/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <p className="text-sm font-bold text-[#F5F5F5]">
            {bn ? 'পয়েন্ট কনভার্সন রেট' : 'Point Conversion Rate'}
          </p>
          <p className="text-xs text-[#D4AF37] font-mono tabular-nums break-words">
            {rate} pts = ৳10 · 1 pt = ৳{(10 / rate).toFixed(2)} · {(rate * 10).toLocaleString()} pts = ৳100 · {(rate * 50).toLocaleString()} pts = ৳500
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('convert')}
          className="px-4 h-10 rounded-xl bg-[#111114] border border-[#D4AF37]/40 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B0B0D] transition-colors whitespace-nowrap self-start sm:self-center"
        >
          {bn ? 'আলাদা কনভার্ট পেজ খুলুন' : 'Open Convert Points'}
        </button>
      </section>

      {/* Auditable Transaction Ledger */}
      <section className="bg-[#171719] rounded-2xl border border-[#26262B] overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#26262B] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#F5F5F5]">
            {bn ? 'লেনদেন খতিয়ান' : 'Transaction Ledger'}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {TX_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  filter === f.id
                    ? 'bg-[#D4AF37] text-[#0B0B0D]'
                    : 'bg-[#111114] border border-[#26262B] text-[#A1A1AA] hover:text-[#F5F5F5]'
                }`}
              >
                {bn ? f.bn : f.en}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="p-8 text-center text-xs text-[#A1A1AA]">
            {bn ? 'লোড হচ্ছে...' : 'Loading transactions...'}
          </p>
        ) : error ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-xs font-semibold text-rose-400">{error}</p>
            <button
              type="button"
              onClick={loadWallet}
              className="text-xs font-semibold text-[#D4AF37] underline"
            >
              {bn ? 'পুনরায় চেষ্টা করুন' : 'Retry'}
            </button>
          </div>
        ) : transactions.length === 0 ? (
          <p className="p-10 text-center text-xs text-[#A1A1AA]">
            {bn ? 'এই ফিল্টারে কোনো লেনদেন পাওয়া যায়নি।' : 'No transactions found for this filter.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#26262B] text-[11px] font-semibold text-[#A1A1AA] bg-[#111114]">
                  <th className="py-3 px-6">{bn ? 'আইডি' : 'Transaction ID'}</th>
                  <th className="py-3 px-4">{bn ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{bn ? 'ধরন' : 'Type'}</th>
                  <th className="py-3 px-4 text-right">{bn ? 'পরিমাণ' : 'Amount'}</th>
                  <th className="py-3 px-6 text-right">{bn ? 'স্ট্যাটাস' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26262B] text-xs">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#1E1E22]/70 transition-colors">
                    <td className="py-3.5 px-6 font-mono text-[#D4D4D8] whitespace-nowrap">{tx.id}</td>
                    <td className="py-3.5 px-4 text-[#A1A1AA] whitespace-nowrap">
                      {formatDateTime(tx.createdAt, lang)}
                    </td>
                    <td className="py-3.5 px-4 text-[#F5F5F5]">
                      <p className="font-semibold capitalize">{tx.type.replace(/_/g, ' ')}</p>
                      <p className="text-[11px] text-[#A1A1AA] max-w-[260px] break-words">{tx.note}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                      {tx.bdtDelta !== 0 && (
                        <div className={tx.bdtDelta > 0 ? 'text-[#D4AF37]' : 'text-rose-400'}>
                          {tx.bdtDelta > 0 ? '+' : ''}
                          {formatBdt(tx.bdtDelta)}
                        </div>
                      )}
                      {tx.pointsDelta !== 0 && (
                        <div className={tx.pointsDelta > 0 ? 'text-[#E8C158]' : 'text-[#A1A1AA]'}>
                          {tx.pointsDelta > 0 ? '+' : ''}
                          {formatPts(tx.pointsDelta)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-right capitalize font-semibold whitespace-nowrap text-[#D4D4D8]">
                      {tx.status.replace(/_/g, ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
