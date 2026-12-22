import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRightLeft, CheckCircle2, Clock } from 'lucide-react';
import { api, type ConversionItem, type PublicSettings, type ServerUser } from '../../lib/api';
import { formatBdt, formatDateTime, formatPts, type Lang } from '../../lib/i18n';
import type { AppPage } from './HomePage';

interface ConvertPointsPageProps {
  user: ServerUser;
  lang: Lang;
  onUserUpdated: (user: ServerUser) => void;
  onNavigate: (page: AppPage) => void;
  onToast: (msg: string) => void;
}

export const ConvertPointsPage: React.FC<ConvertPointsPageProps> = ({
  user,
  lang,
  onUserUpdated,
  onNavigate,
  onToast,
}) => {
  const bn = lang === 'bn';
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [conversions, setConversions] = useState<ConversionItem[]>([]);
  const [pointsInput, setPointsInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState('');
  const [pendingKey, setPendingKey] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.wallet('conversion');
      setSettings(res.settings);
      setConversions(res.conversions);
      onUserUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversion details.');
    } finally {
      setLoading(false);
    }
  }, [onUserUpdated]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const rate = Math.max(1, settings?.conversionPointsPer10Bdt || 100);
  const pointsNum = Math.floor(Number(pointsInput) || 0);
  const bdtReceive = Number(((pointsNum / rate) * 10).toFixed(2));

  const openConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (pointsNum < 10) {
      setError(bn ? 'সর্বনিম্ন ১০ পয়েন্ট লিখুন।' : 'Enter at least 10 points.');
      return;
    }
    if (pointsNum > user.availablePoints) {
      setError(
        bn
          ? 'পর্যাপ্ত উপলব্ধ পয়েন্ট নেই। পেন্ডিং পয়েন্ট কনভার্ট করা যাবে না।'
          : 'Insufficient available points. Pending points cannot be converted.'
      );
      return;
    }
    setPendingKey(`cnv_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
    setConfirmOpen(true);
  };

  const confirmConvert = async () => {
    setConverting(true);
    setError('');
    try {
      const res = await api.convertPoints(pointsNum, pendingKey);
      onUserUpdated(res.user);
      setConfirmOpen(false);
      setPointsInput('');
      onToast(
        bn
          ? `${res.conversion.pointsDeducted} পয়েন্ট = ${formatBdt(res.conversion.bdtCredited)} সফলভাবে ওয়ালেটে যোগ হয়েছে।`
          : `${res.conversion.pointsDeducted} points converted to ${formatBdt(res.conversion.bdtCredited)}.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed.');
      setConfirmOpen(false);
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="space-y-6 ek-page-enter">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('wallet')}
          aria-label="Back to wallet"
          className="w-10 h-10 rounded-xl border border-[#26262B] bg-[#171719] flex items-center justify-center text-[#F5F5F5] hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors shrink-0"
        >
          <ArrowLeft className="w-4.5 h-4.5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold text-[#F5F5F5] tracking-tight">
            {bn ? 'পয়েন্ট কনভার্ট করুন' : 'Convert Points'}
          </h1>
          <p className="text-xs text-[#A1A1AA]">
            {bn
              ? 'কনভার্ট করলে টাকা ওয়ালেটে যোগ হবে; এটি স্বয়ংক্রিয়ভাবে উত্তোলন করে না।'
              : 'Converting moves approved points into your BDT wallet and does not automatically withdraw money.'}
          </p>
        </div>
      </div>

      {/* Balances & Rate Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 space-y-4">
          <div className="bg-[#171719] rounded-2xl border border-[#D4AF37]/30 p-6 space-y-4">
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
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#A1A1AA]">{bn ? 'বর্তমান BDT ওয়ালেট' : 'Current BDT Wallet'}</span>
              <span className="font-mono font-bold tabular-nums text-[#F5F5F5]">
                {formatBdt(user.availableBdt)}
              </span>
            </div>
          </div>

          <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-6 space-y-3">
            <h2 className="text-sm font-bold text-[#F5F5F5]">
              {bn ? 'কনভার্সন রেট' : 'Conversion Rate'}
            </h2>
            <div className="divide-y divide-[#26262B] text-xs font-mono tabular-nums">
              {[
                { pts: 1, bdt: 10 / rate },
                { pts: rate, bdt: 10 },
                { pts: rate * 10, bdt: 100 },
                { pts: rate * 50, bdt: 500 },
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
        </section>

        {/* Conversion Form */}
        <section className="lg:col-span-7 bg-[#171719] rounded-2xl border border-[#26262B] p-6 sm:p-7 space-y-5">
          <h2 className="text-base font-bold text-[#F5F5F5]">
            {bn ? 'পয়েন্ট থেকে BDT' : 'Points to BDT'}
          </h2>

          <form onSubmit={openConfirm} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="convert-pts" className="block text-xs font-semibold text-[#D4D4D8]">
                {bn ? 'কত পয়েন্ট কনভার্ট করবেন?' : 'Points to convert'}
              </label>
              <input
                id="convert-pts"
                type="number"
                min={10}
                max={Math.max(10, user.availablePoints)}
                value={pointsInput}
                onChange={(e) => {
                  setPointsInput(e.target.value);
                  if (error) setError('');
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
                    className="px-3 py-1.5 rounded-lg bg-[#111114] border border-[#26262B] text-xs font-mono font-semibold text-[#D4D4D8] hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
                  >
                    {preset.toLocaleString()}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPointsInput(String(user.availablePoints))}
                  className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/12 border border-[#D4AF37]/40 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B0B0D] transition-colors"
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

            {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={converting || user.availablePoints < 10}
              className="w-full h-12 rounded-xl bg-[#D4AF37] text-[#0B0B0D] text-sm font-bold hover:bg-[#E8C158] disabled:bg-[#26262B] disabled:text-[#71717A] transition-colors inline-flex items-center justify-center gap-2"
            >
              <ArrowRightLeft className="w-4 h-4" />
              {bn ? 'পয়েন্ট কনভার্ট করুন' : 'Convert Points'}
            </button>
          </form>
        </section>
      </div>

      {/* Conversion History */}
      <section className="bg-[#171719] rounded-2xl border border-[#26262B] p-6 space-y-4">
        <h2 className="text-base font-bold text-[#F5F5F5]">
          {bn ? 'কনভার্সনের ইতিহাস' : 'Conversion History'}
        </h2>
        {loading ? (
          <p className="text-xs text-[#A1A1AA] py-4">{bn ? 'লোড হচ্ছে...' : 'Loading...'}</p>
        ) : conversions.length === 0 ? (
          <p className="text-xs text-[#A1A1AA] py-6 text-center">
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
      </section>

      {/* Confirmation Dialog */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmOpen(false)}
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
                onClick={() => setConfirmOpen(false)}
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
