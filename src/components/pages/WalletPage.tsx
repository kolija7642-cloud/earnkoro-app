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
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            {bn ? 'ওয়ালেট ও হিসাব' : 'Wallet & Ledger'}
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            {bn
              ? 'পয়েন্ট ও টাকা আলাদাভাবে সংরক্ষিত ও যাচাইযোগ্য।'
              : 'Separate audited balances for points, BDT, and reserved withdrawals.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('convert')}
            className="inline-flex items-center gap-2 px-4 h-11 rounded-xl bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
          >
            <ArrowRightLeft className="w-4 h-4" />
            {bn ? 'পয়েন্ট কনভার্ট' : 'Convert Points'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('withdraw')}
            className="inline-flex items-center gap-1.5 px-4 h-11 rounded-xl bg-[#059669] text-white text-xs sm:text-sm font-semibold hover:bg-[#047857] transition-colors whitespace-nowrap"
          >
            {bn ? 'উত্তোলন' : 'Withdraw'}
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4 Separate Balances */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl border border-[#E2E8F0] p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>{bn ? 'উপলব্ধ পয়েন্ট' : 'Available Points'}</span>
            <Coins className="w-4 h-4 text-[#1D4ED8]" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-[#0F172A]">
            {user.availablePoints.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-[#059669] font-mono tabular-nums">
            ≈ {formatBdt(estimatedBdt)}
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-[#E2E8F0] p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>{bn ? 'পেন্ডিং পয়েন্ট' : 'Pending Points'}</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-[#0F172A]">
            {user.pendingPoints.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-[#64748B]">
            {bn ? 'কনভার্টযোগ্য নয়' : 'Not convertible yet'}
          </p>
        </div>

        <div className="bg-[#065F46] rounded-3xl p-5 text-white space-y-2.5">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-100">
            <span>{bn ? 'উপলব্ধ টাকা' : 'Available BDT'}</span>
            <Wallet className="w-4 h-4 text-emerald-200" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums">
            {formatBdt(user.availableBdt)}
          </p>
          <p className="text-[11px] text-emerald-100/90">
            {bn ? 'মাসিক উইন্ডোতে তোলা যাবে' : 'Eligible during 10th–15th'}
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-[#E2E8F0] p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>{bn ? 'রিজার্ভড উত্তোলন' : 'Reserved Withdrawal'}</span>
            <Lock className="w-4 h-4 text-[#1D4ED8]" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-[#0F172A]">
            {formatBdt(user.reservedBdt)}
          </p>
          <p className="text-[11px] text-[#64748B]">
            {bn ? 'প্রত্যাখ্যাত হলে ফেরত যাবে' : 'Returned if rejected'}
          </p>
        </div>
      </section>

      {/* Conversion Rate Shortcut Strip */}
      <section className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-[#1E3A8A]">
            {bn ? 'পয়েন্ট কনভার্সন রেট' : 'Point Conversion Rate'}
          </p>
          <p className="text-xs text-[#1E40AF] font-mono tabular-nums">
            {rate} pts = ৳10 · 1 pt = ৳{(10 / rate).toFixed(2)} · {(rate * 10).toLocaleString()} pts = ৳100 · {(rate * 50).toLocaleString()} pts = ৳500
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('convert')}
          className="px-4 h-10 rounded-xl bg-white border border-[#93C5FD] text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 whitespace-nowrap self-start sm:self-center"
        >
          {bn ? 'আলাদা কনভার্ট পেজ খুলুন' : 'Open Convert Points'}
        </button>
      </section>

      {/* Auditable Transaction Ledger */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#F1F5F9] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0F172A]">
            {bn ? 'লেনদেন খতিয়ান' : 'Transaction Ledger'}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {TX_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filter === f.id
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {bn ? f.bn : f.en}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="p-8 text-center text-xs text-[#64748B]">
            {bn ? 'লোড হচ্ছে...' : 'Loading transactions...'}
          </p>
        ) : error ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-xs font-semibold text-rose-600">{error}</p>
            <button
              type="button"
              onClick={loadWallet}
              className="text-xs font-semibold text-[#1D4ED8] underline"
            >
              {bn ? 'পুনরায় চেষ্টা করুন' : 'Retry'}
            </button>
          </div>
        ) : transactions.length === 0 ? (
          <p className="p-10 text-center text-xs text-[#64748B]">
            {bn ? 'এই ফিল্টারে কোনো লেনদেন পাওয়া যায়নি।' : 'No transactions found for this filter.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1F5F9] text-[11px] font-semibold text-[#64748B] bg-[#F8FAFC]">
                  <th className="py-3 px-6">{bn ? 'আইডি' : 'Transaction ID'}</th>
                  <th className="py-3 px-4">{bn ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{bn ? 'ধরন' : 'Type'}</th>
                  <th className="py-3 px-4 text-right">{bn ? 'পরিমাণ' : 'Amount'}</th>
                  <th className="py-3 px-6 text-right">{bn ? 'স্ট্যাটাস' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-xs">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#F8FAFC]/80">
                    <td className="py-3.5 px-6 font-mono text-[#334155] whitespace-nowrap">{tx.id}</td>
                    <td className="py-3.5 px-4 text-[#64748B] whitespace-nowrap">
                      {formatDateTime(tx.createdAt, lang)}
                    </td>
                    <td className="py-3.5 px-4 text-[#0F172A]">
                      <p className="font-semibold capitalize">{tx.type.replace(/_/g, ' ')}</p>
                      <p className="text-[11px] text-[#64748B] truncate max-w-[260px]">{tx.note}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                      {tx.bdtDelta !== 0 && (
                        <div className={tx.bdtDelta > 0 ? 'text-[#059669]' : 'text-rose-600'}>
                          {tx.bdtDelta > 0 ? '+' : ''}
                          {formatBdt(tx.bdtDelta)}
                        </div>
                      )}
                      {tx.pointsDelta !== 0 && (
                        <div className={tx.pointsDelta > 0 ? 'text-[#1D4ED8]' : 'text-[#64748B]'}>
                          {tx.pointsDelta > 0 ? '+' : ''}
                          {formatPts(tx.pointsDelta)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-right capitalize font-semibold whitespace-nowrap text-[#334155]">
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
