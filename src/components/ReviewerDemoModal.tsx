import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Coins,
  Eye,
  FileCheck2,
  LayoutDashboard,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { EarnKoroLogo } from './EarnKoroLogo';

export type ReviewerDemoMode = 'user' | 'admin';

interface ReviewerDemoModalProps {
  mode: ReviewerDemoMode;
  onClose: () => void;
  onGoToRealLogin?: () => void;
  onGoToAdminLogin?: () => void;
}

export const ReviewerDemoModal: React.FC<ReviewerDemoModalProps> = ({
  mode,
  onClose,
  onGoToRealLogin,
  onGoToAdminLogin,
}) => {
  const [userTab, setUserTab] = useState<'home' | 'surveys' | 'wallet'>('home');
  const [adminTab, setAdminTab] = useState<'overview' | 'withdrawals' | 'affiliates'>('overview');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#171719] rounded-2xl border border-[#D4AF37]/25 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col text-[#F5F5F5]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#0B0B0D] border-b border-[#26262B] px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <EarnKoroLogo size={26} inverted />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-[#F5F5F5]">
                  {mode === 'admin' ? 'Admin Demo Preview' : 'User Demo Preview'}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#D4AF37]/15 text-[#E8C158] border border-[#D4AF37]/30 text-[10px] font-bold">
                  <Eye className="w-3 h-3" />
                  Read-Only
                </span>
              </div>
              <p className="text-[11px] text-[#A1A1AA] truncate">
                {mode === 'admin'
                  ? 'Sample admin dashboard for reviewers. Real admin actions require password login.'
                  : 'Sample member workspace for reviewers. No real balances are modified.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close demo preview"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-[#111114] border-b border-[#26262B] px-5 py-2 flex items-center gap-2 overflow-x-auto">
          {mode === 'user' ? (
            <>
              {(
                [
                  { id: 'home', label: 'Home' },
                  { id: 'surveys', label: 'Surveys' },
                  { id: 'wallet', label: 'Wallet & Withdraw' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setUserTab(t.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    userTab === t.id
                      ? 'bg-[#D4AF37] text-[#0B0B0D]'
                      : 'text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </>
          ) : (
            <>
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  { id: 'withdrawals', label: 'Payouts' },
                  { id: 'affiliates', label: 'Affiliates (10)' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdminTab(t.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    adminTab === t.id
                      ? 'bg-[#D4AF37] text-[#0B0B0D]'
                      : 'text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </>
          )}
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {mode === 'user' && userTab === 'home' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-gradient-to-br from-[#1E1E22] via-[#171719] to-[#261E0A] border border-[#D4AF37]/30 text-[#F5F5F5] p-5 space-y-3">
                <p className="text-xs text-[#E8C158]">Hello, Reviewer Demo</p>
                <div className="flex items-end justify-between gap-4 flex-wrap">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">Available Balance</p>
                    <p className="text-2xl font-extrabold font-mono tabular-nums text-[#F5F5F5]">৳125.00</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-[#A1A1AA]">Coins</p>
                    <p className="text-lg font-bold font-mono tabular-nums text-[#E8C158]">1,200 pts</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#111114] border border-[#26262B] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#D4AF37] font-bold text-xs">
                    <ClipboardList className="w-4 h-4" />
                    <span>My Tasks</span>
                  </div>
                  <p className="text-xs text-[#A1A1AA]">Track submitted tasks and verified approvals.</p>
                </div>
                <div className="rounded-2xl bg-[#111114] border border-[#26262B] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#E8C158] font-bold text-xs">
                    <FileCheck2 className="w-4 h-4" />
                    <span>TheoremReach Surveys</span>
                  </div>
                  <p className="text-xs text-[#A1A1AA]">Server-verified survey rewards with duplicate protection.</p>
                </div>
              </div>
            </div>
          )}

          {mode === 'user' && userTab === 'surveys' && (
            <div className="rounded-2xl bg-[#111114] border border-[#26262B] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#F5F5F5]">TheoremReach</h3>
                  <p className="text-xs text-[#A1A1AA]">Official third-party survey partner</p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 text-[#E8C158] border border-[#D4AF37]/30 text-[11px] font-bold">
                  100 Coins = ৳1
                </span>
              </div>
              <p className="text-xs text-[#D4D4D8] leading-relaxed">
                Signed-in users launch TheoremReach directly from Tasks → Surveys &amp; Offers. Completed surveys credit points automatically after server-side callback verification.
              </p>
              <div className="rounded-xl bg-[#171719] border border-[#26262B] p-3 text-[11px] text-[#A1A1AA] space-y-1">
                <p>• Sample payout rule: Server-verified callback only</p>
                <p>• Duplicate transaction IDs are rejected automatically</p>
              </div>
            </div>
          )}

          {mode === 'user' && userTab === 'wallet' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#111114] border border-[#26262B] p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/12 text-[#D4AF37] flex items-center justify-center">
                    <Coins className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#F5F5F5]">Convert Coins to BDT</p>
                    <p className="text-[11px] text-[#A1A1AA]">100 Coins = ৳1 · Instant preview</p>
                  </div>
                </div>
                <span className="text-sm font-mono font-bold tabular-nums text-[#E8C158]">1,200 → ৳12.00</span>
              </div>
              <div className="rounded-2xl bg-[#111114] border border-[#26262B] p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/12 text-[#D4AF37] flex items-center justify-center">
                    <Wallet className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#F5F5F5]">Monthly Withdrawal</p>
                    <p className="text-[11px] text-[#A1A1AA]">bKash / Nagad / Rocket · Min ৳100</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#E8C158]">10–15 Monthly</span>
              </div>
            </div>
          )}

          {mode === 'admin' && adminTab === 'overview' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Total Users', value: '128', icon: Users },
                  { label: 'Pending Payouts', value: '4', icon: Wallet },
                  { label: 'Affiliate Slots', value: '3 / 10', icon: ShieldCheck },
                  { label: 'Survey Partner', value: 'TheoremReach', icon: LayoutDashboard },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="rounded-2xl bg-[#111114] border border-[#26262B] p-3.5 space-y-1">
                      <Icon className="w-4 h-4 text-[#D4AF37]" />
                      <p className="text-[10px] text-[#A1A1AA] font-semibold uppercase tracking-wide">
                        {item.label}
                      </p>
                      <p className="text-sm font-extrabold text-[#F5F5F5] truncate">{item.value}</p>
                    </div>
                  );
                })}
              </div>
              <div className="rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/25 p-4 text-xs text-[#E8C158] leading-relaxed">
                This is a safe read-only preview of the EarnKoro Admin Panel. Approving withdrawals, managing users, editing Affiliate Partners, and changing settings require signing in with the locked Admin credentials.
              </div>
            </div>
          )}

          {mode === 'admin' && adminTab === 'withdrawals' && (
            <div className="rounded-2xl bg-[#111114] border border-[#26262B] divide-y divide-[#26262B]">
              {[
                { name: 'Sample Member A', method: 'bKash', amount: '৳200', status: 'Pending review' },
                { name: 'Sample Member B', method: 'Nagad', amount: '৳150', status: 'Paid' },
              ].map((row) => (
                <div key={row.name} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#F5F5F5]">{row.name}</p>
                    <p className="text-[11px] text-[#A1A1AA]">{row.method}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-mono font-bold tabular-nums text-[#F5F5F5]">{row.amount}</p>
                    <p className="text-[10px] text-emerald-400 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {row.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {mode === 'admin' && adminTab === 'affiliates' && (
            <div className="rounded-2xl bg-[#111114] border border-[#26262B] p-4 space-y-2 text-xs text-[#D4D4D8]">
              <p className="font-bold text-[#F5F5F5]">Affiliate Partner Controls (Max 10 Accounts)</p>
              <p>• Admin creates and activates Affiliate Partner accounts manually.</p>
              <p>• Automatic 10% commission accrues on approved member task &amp; survey earnings.</p>
              <p>• Support inbox routes partner messages and WhatsApp escalation directly to Admin.</p>
            </div>
          )}
        </div>

        <div className="bg-[#0B0B0D] border-t border-[#26262B] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-[#A1A1AA]">
            Sample preview data only · No live account modified
          </p>
          <div className="flex items-center gap-2">
            {mode === 'admin' && onGoToAdminLogin && (
              <button
                type="button"
                onClick={onGoToAdminLogin}
                className="h-9 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs font-bold transition-colors"
              >
                Open Real Admin Login
              </button>
            )}
            {mode === 'user' && onGoToRealLogin && (
              <button
                type="button"
                onClick={onGoToRealLogin}
                className="h-9 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs font-bold transition-colors"
              >
                Sign In With Account
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-[#26262B] text-[#D4D4D8] hover:text-[#F5F5F5] hover:bg-[#1E1E22] text-xs font-semibold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
