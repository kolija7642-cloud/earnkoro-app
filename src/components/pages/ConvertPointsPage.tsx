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
          className="w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-center text-[#334155] hover:border-[#1D4ED8]"
        >
          <ArrowLeft className="w-4.5 h-4.5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            {bn ? 'পয়েন্ট কনভার্ট করুন' : 'Convert Points'}
          </h1>
          <p className="text-xs text-[#64748B]">
            {bn
              ? 'কনভার্ট করলে টাকা ওয়ালেটে যোগ হবে; এটি স্বয়ংক্রিয়ভাবে উত্তোলন করে না।'
              : 'Converting moves approved points into your BDT wallet and does not automatically withdraw money.'}
          </p>
        </div>
      </div>

      {/* Balances & Rate Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-4">
            <div>
              <p className="text-xs font-medium text-[#64748B]">
                {bn ? 'কনভার্টযোগ্য উপলব্ধ পয়েন্ট' : 'Eligible Available Points'}
              </p>
              <p className="text-4xl font-extrabold font-mono tabular-nums text-[#1D4ED8] mt-1">
                {user.availablePoints.toLocaleString('en-US')}
              </p>
            </div>
            <div className="pt-4 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
              <span className="text-[#64748B] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                {bn ? 'পেন্ডিং পয়েন্ট (আলাদা)' : 'Pending Points (separate)'}
              </span>
              <span className="font-mono font-bold tabular-nums text-[#334155]">
                {formatPts(user.pendingPoints)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#64748B]">{bn ? 'বর্তমান BDT ওয়ালেট' : 'Current BDT Wallet'}</span>
              <span className="font-mono font-bold tabular-nums text-[#059669]">
                {formatBdt(user.availableBdt)}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-3">
            <h2 className="text-sm font-bold text-[#0F172A]">
              {bn ? 'কনভার্সন রেট' : 'Conversion Rate'}
            </h2>
            <div className="divide-y divide-[#F1F5F9] text-xs font-mono tabular-nums">
              {[
                { pts: 1, bdt: 10 / rate },
                { pts: rate, bdt: 10 },
                { pts: rate * 10, bdt: 100 },
                { pts: rate * 50, bdt: 500 },
              ].map((row) => (
                <div key={row.pts} className="py-2.5 flex items-center justify-between">
                  <span className="text-[#334155]">{row.pts.toLocaleString('en-US')} points</span>
                  <span className="font-bold text-[#059669]">
                    ৳{row.bdt.toFixed(row.bdt < 1 ? 2 : 0)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Conversion Form */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-[#E2E8F0] p-6 sm:p-7 space-y-5">
          <h2 className="text-base font-bold text-[#0F172A]">
            {bn ? 'পয়েন্ট থেকে BDT' : 'Points to BDT'}
          </h2>

          <form onSubmit={openConfirm} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="convert-pts" className="block text-xs font-semibold text-[#334155]">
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
                className="w-full h-14 px-4 rounded-xl border border-[#CBD5E1] font-mono text-lg font-bold text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
              />
              <div className="flex flex-wrap gap-2 pt-1">
                {[100, 1000, 5000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPointsInput(String(preset))}
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-mono font-semibold text-[#334155] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                  >
                    {preset.toLocaleString()}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPointsInput(String(user.availablePoints))}
                  className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                >
                  {bn ? 'সর্বোচ্চ' : 'Max'}
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#065F46]">
                {bn ? 'প্রাপ্ত BDT পরিমাণ' : 'BDT Amount to Receive'}
              </span>
              <span className="text-2xl font-extrabold font-mono tabular-nums text-[#059669]">
                {formatBdt(bdtReceive)}
              </span>
            </div>

            {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

            <button
              type="submit"
              disabled={converting || user.availablePoints < 10}
              className="w-full h-12 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] disabled:bg-[#E2E8F0] disabled:text-[#64748B] transition-colors inline-flex items-center justify-center gap-2"
            >
              <ArrowRightLeft className="w-4 h-4" />
              {bn ? 'পয়েন্ট কনভার্ট করুন' : 'Convert Points'}
            </button>
          </form>
        </section>
      </div>

      {/* Conversion History */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F172A]">
          {bn ? 'কনভার্সনের ইতিহাস' : 'Conversion History'}
        </h2>
        {loading ? (
          <p className="text-xs text-[#64748B] py-4">{bn ? 'লোড হচ্ছে...' : 'Loading...'}</p>
        ) : conversions.length === 0 ? (
          <p className="text-xs text-[#64748B] py-6 text-center">
            {bn ? 'এখনো কোনো পয়েন্ট কনভার্ট করা হয়নি।' : 'No conversions yet.'}
          </p>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {conversions.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-mono text-xs font-semibold text-[#0F172A]">{c.id}</p>
                  <p className="text-[11px] text-[#64748B]">{formatDateTime(c.createdAt, lang)}</p>
                </div>
                <div className="text-right font-mono tabular-nums text-xs">
                  <span className="text-[#64748B]">-{c.pointsDeducted.toLocaleString()} pts</span>
                  <span className="mx-2 text-[#CBD5E1]">→</span>
                  <span className="font-bold text-[#059669]">+{formatBdt(c.bdtCredited)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirmation Dialog */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-[#E2E8F0] space-y-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-[#0F172A]">
                {bn ? 'কনভার্সন নিশ্চিত করুন' : 'Confirm Conversion'}
              </h3>
              <p className="text-xs text-[#475569] leading-relaxed">
                {bn
                  ? `${pointsNum.toLocaleString()} পয়েন্ট কেটে ${formatBdt(bdtReceive)} আপনার BDT ওয়ালেটে যোগ করা হবে।`
                  : `Deduct ${pointsNum.toLocaleString()} points and credit ${formatBdt(bdtReceive)} to your BDT wallet.`}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="h-11 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#334155]"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={converting}
                onClick={confirmConvert}
                className="h-11 rounded-xl bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857] disabled:opacity-50"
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
