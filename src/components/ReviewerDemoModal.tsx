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
      className="fixed inset-0 z-50 bg-[#0F172A]/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#F8FAFC] rounded-3xl border border-[#E2E8F0] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-white border-b border-[#E2E8F0] px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <EarnKoroLogo size={26} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-[#0F172A]">
                  {mode === 'admin' ? 'Admin Demo Preview' : 'User Demo Preview'}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">
                  <Eye className="w-3 h-3" />
                  Read-Only
                </span>
              </div>
              <p className="text-[11px] text-[#64748B] truncate">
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
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-white border-b border-[#E2E8F0] px-5 py-2 flex items-center gap-2 overflow-x-auto">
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
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#475569] hover:bg-[#F1F5F9]'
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
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:bg-[#F1F5F9]'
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
              <div className="rounded-2xl bg-gradient-to-br from-[#1D4ED8] to-[#0F172A] text-white p-5 space-y-3">
                <p className="text-xs text-white/75">Hello, Reviewer Demo</p>
                <div className="flex items-end justify-between gap-4 flex-wrap">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-white/70">Available Balance</p>
                    <p className="text-2xl font-extrabold font-mono">৳125.00</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-white/70">Coins</p>
                    <p className="text-lg font-bold font-mono text-[#34D399]">1,200 pts</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#1D4ED8] font-bold text-xs">
                    <ClipboardList className="w-4 h-4" />
                    <span>My Tasks</span>
                  </div>
                  <p className="text-xs text-[#64748B]">Track submitted tasks and verified approvals.</p>
                </div>
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#059669] font-bold text-xs">
                    <FileCheck2 className="w-4 h-4" />
                    <span>TheoremReach Surveys</span>
                  </div>
                  <p className="text-xs text-[#64748B]">Server-verified survey rewards with duplicate protection.</p>
                </div>
              </div>
            </div>
          )}

          {mode === 'user' && userTab === 'surveys' && (
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">TheoremReach</h3>
                  <p className="text-xs text-[#64748B]">Official third-party survey partner</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#059669] text-[11px] font-bold">
                  100 Coins = ৳1
                </span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                Signed-in users launch TheoremReach directly from Tasks → Surveys &amp; Offers. Completed surveys credit points automatically after server-side callback verification.
              </p>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-[11px] text-[#475569] space-y-1">
                <p>• Sample payout rule: Server-verified callback only</p>
                <p>• Duplicate transaction IDs are rejected automatically</p>
              </div>
            </div>
          )}

          {mode === 'user' && userTab === 'wallet' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
                    <Coins className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">Convert Coins to BDT</p>
                    <p className="text-[11px] text-[#64748B]">100 Coins = ৳1 · Instant preview</p>
                  </div>
                </div>
                <span className="text-sm font-mono font-bold text-[#059669]">1,200 → ৳12.00</span>
              </div>
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                    <Wallet className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">Monthly Withdrawal</p>
                    <p className="text-[11px] text-[#64748B]">bKash / Nagad / Rocket · Min ৳100</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#1D4ED8]">10–15 Monthly</span>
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
                    <div key={item.label} className="rounded-2xl bg-white border border-[#E2E8F0] p-3.5 space-y-1">
                      <Icon className="w-4 h-4 text-[#1D4ED8]" />
                      <p className="text-[10px] text-[#64748B] font-semibold uppercase tracking-wide">
                        {item.label}
                      </p>
                      <p className="text-sm font-extrabold text-[#0F172A] truncate">{item.value}</p>
                    </div>
                  );
                })}
              </div>
              <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 text-xs text-[#1E3A8A] leading-relaxed">
                This is a safe read-only preview of the EarnKoro Admin Panel. Approving withdrawals, managing users, editing Affiliate Partners, and changing settings require signing in with the locked Admin credentials.
              </div>
            </div>
          )}

          {mode === 'admin' && adminTab === 'withdrawals' && (
            <div className="rounded-2xl bg-white border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
              {[
                { name: 'Sample Member A', method: 'bKash', amount: '৳200', status: 'Pending review' },
                { name: 'Sample Member B', method: 'Nagad', amount: '৳150', status: 'Paid' },
              ].map((row) => (
                <div key={row.name} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">{row.name}</p>
                    <p className="text-[11px] text-[#64748B]">{row.method}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-mono font-bold text-[#0F172A]">{row.amount}</p>
                    <p className="text-[10px] text-[#059669] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {row.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {mode === 'admin' && adminTab === 'affiliates' && (
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2 text-xs text-[#475569]">
              <p className="font-bold text-[#0F172A]">Affiliate Partner Controls (Max 10 Accounts)</p>
              <p>• Admin creates and activates Affiliate Partner accounts manually.</p>
              <p>• Automatic 10% commission accrues on approved member task &amp; survey earnings.</p>
              <p>• Support inbox routes partner messages and WhatsApp escalation directly to Admin.</p>
            </div>
          )}
        </div>

        <div className="bg-white border-t border-[#E2E8F0] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-[#64748B]">
            Sample preview data only · No live account modified
          </p>
          <div className="flex items-center gap-2">
            {mode === 'admin' && onGoToAdminLogin && (
              <button
                type="button"
                onClick={onGoToAdminLogin}
                className="h-9 px-4 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B]"
              >
                Open Real Admin Login
              </button>
            )}
            {mode === 'user' && onGoToRealLogin && (
              <button
                type="button"
                onClick={onGoToRealLogin}
                className="h-9 px-4 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF]"
              >
                Sign In With Account
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-[#CBD5E1] text-[#334155] text-xs font-semibold hover:bg-[#F8FAFC]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
