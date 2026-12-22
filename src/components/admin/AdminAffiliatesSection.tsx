import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  MessageSquare,
  Plus,
  Send,
  Settings,
  Trash2,
  UserCheck,
  UserX,
  Wallet,
} from 'lucide-react';
import {
  api,
  type AffiliateCommissionItem,
  type AffiliateMessageItem,
  type AffiliatePartner,
  type AffiliateWithdrawalItem,
} from '../../lib/api';
import { formatBdt, formatDateTime } from '../../lib/i18n';

interface AdminAffiliatesSectionProps {
  onToast: (msg: string) => void;
}

type SubTab = 'partners' | 'withdrawals' | 'messages' | 'commissions' | 'settings';

export const AdminAffiliatesSection: React.FC<AdminAffiliatesSectionProps> = ({ onToast }) => {
  const [subTab, setSubTab] = useState<SubTab>('partners');
  const [loading, setLoading] = useState(true);
  const [partners, setPartners] = useState<AffiliatePartner[]>([]);
  const [maxPartners, setMaxPartners] = useState(10);
  const [withdrawals, setWithdrawals] = useState<AffiliateWithdrawalItem[]>([]);
  const [messages, setMessages] = useState<AffiliateMessageItem[]>([]);
  const [commissions, setCommissions] = useState<AffiliateCommissionItem[]>([]);

  const [createForm, setCreateForm] = useState({
    name: '',
    mobile: '',
    code: '',
    password: '',
    commissionPct: 10,
    notes: '',
  });
  const [creating, setCreating] = useState(false);

  const [resetPwdMap, setResetPwdMap] = useState<Record<string, string>>({});
  const [wdRefs, setWdRefs] = useState<Record<string, string>>({});
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});
  const [waNumber, setWaNumber] = useState('');
  const [minWdBdt, setMinWdBdt] = useState(100);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.adminAffiliates();
      setPartners(data.partners);
      setMaxPartners(data.maxPartners);
      setWithdrawals(data.withdrawals);
      setMessages(data.messages);
      setCommissions(data.commissions);
      setWaNumber(data.settings.affiliateWhatsappNumber || '');
      setMinWdBdt(data.settings.affiliateMinWithdrawBdt || 100);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load affiliates');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.adminCreateAffiliate({
        name: createForm.name.trim(),
        mobile: createForm.mobile.trim(),
        code: createForm.code.trim().toUpperCase(),
        password: createForm.password.trim(),
        commissionPct: Number(createForm.commissionPct) || 10,
        notes: createForm.notes.trim(),
      });
      setCreateForm({ name: '', mobile: '', code: '', password: '', commissionPct: 10, notes: '' });
      onToast('Affiliate Partner created');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to create partner');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (p: AffiliatePartner) => {
    try {
      await api.adminUpdateAffiliate(p.id, { active: !p.active });
      onToast(p.active ? 'Partner suspended' : 'Partner reactivated');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update partner');
    }
  };

  const handleResetPassword = async (p: AffiliatePartner) => {
    const newPassword = (resetPwdMap[p.id] || '').trim();
    if (newPassword.length < 6) {
      onToast('New password must be at least 6 characters');
      return;
    }
    try {
      await api.adminUpdateAffiliate(p.id, { newPassword });
      setResetPwdMap((prev) => ({ ...prev, [p.id]: '' }));
      onToast(`Password updated for ${p.code}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to reset password');
    }
  };

  const handleDelete = async (p: AffiliatePartner) => {
    try {
      await api.adminDeleteAffiliate(p.id);
      onToast(`Removed partner ${p.code}`);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete partner');
    }
  };

  const handleWithdrawalAction = async (wid: string, status: 'paid' | 'rejected') => {
    const paymentRef = (wdRefs[wid] || '').trim();
    if (status === 'paid' && !paymentRef) {
      onToast('Enter transaction reference before marking Paid');
      return;
    }
    try {
      await api.adminUpdateAffiliateWithdrawal(wid, { status, paymentRef });
      onToast(status === 'paid' ? 'Withdrawal marked Paid' : 'Withdrawal rejected & refunded');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update withdrawal');
    }
  };

  const handleReply = async (affiliateId: string) => {
    const text = (replyTexts[affiliateId] || '').trim();
    if (!text) return;
    try {
      await api.adminReplyAffiliate(affiliateId, text);
      setReplyTexts((prev) => ({ ...prev, [affiliateId]: '' }));
      onToast('Reply sent to partner');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to send reply');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await api.adminUpdateAffiliateSettings({
        affiliateWhatsappNumber: waNumber.trim(),
        affiliateMinWithdrawBdt: Number(minWdBdt) || 100,
      });
      onToast('Affiliate settings saved');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const pendingWdCount = withdrawals.filter((w) => w.status === 'pending' || w.status === 'under_review').length;
  const unreadMsgCount = messages.filter((m) => m.sender === 'affiliate' && !m.readByAdmin).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#171719] rounded-2xl border border-[#26262B] p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/12 text-[#D4AF37] flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#F5F5F5]">Affiliate Partner Program</h2>
            <p className="text-xs text-[#A1A1AA]">
              {partners.length} / {maxPartners} Partner Accounts Created · Automatic 10% Commission
            </p>
          </div>
        </div>
        <a
          href="/affiliate"
          target="_blank"
          rel="noopener noreferrer"
          className="h-9 px-3.5 rounded-lg bg-[#D4AF37] text-[#0B0B0D] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#E8C158]"
        >
          <span>Open /affiliate</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {([
          { id: 'partners', label: `Partners (${partners.length}/${maxPartners})` },
          { id: 'withdrawals', label: `Withdrawals${pendingWdCount ? ` (${pendingWdCount})` : ''}` },
          { id: 'messages', label: `Support Messages${unreadMsgCount ? ` (${unreadMsgCount})` : ''}` },
          { id: 'commissions', label: 'Commission Log' },
          { id: 'settings', label: 'WhatsApp & Settings' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3.5 h-9 rounded-xl text-xs font-semibold border transition-colors ${
              subTab === t.id
                ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0B0B0D]'
                : 'bg-[#171719] border-[#26262B] text-[#D4D4D8] hover:border-[#D4AF37]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-8 text-center text-xs text-[#A1A1AA]">
          Loading affiliate data...
        </div>
      ) : null}

      {!loading && subTab === 'partners' && (
        <div className="space-y-5">
          {/* Create Affiliate Partner Form */}
          <form onSubmit={handleCreate} className="bg-[#171719] rounded-2xl border border-[#26262B] p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="text-sm font-bold text-[#F5F5F5]">Create Affiliate Partner Account</h3>
              </div>
              {partners.length >= maxPartners && (
                <span className="px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-400 font-bold">
                  Limit reached ({maxPartners}/{maxPartners})
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={createForm.name}
                onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
                className="h-10 px-3 rounded-lg border border-[#26262B]"
              />
              <input
                type="tel"
                required
                placeholder="Mobile (01XXXXXXXXX)"
                value={createForm.mobile}
                onChange={(e) => setCreateForm((f) => ({ ...f, mobile: e.target.value }))}
                className="h-10 px-3 rounded-lg border border-[#26262B] font-mono"
              />
              <input
                type="text"
                required
                placeholder="Code (e.g. RAHIM10)"
                value={createForm.code}
                onChange={(e) => setCreateForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                className="h-10 px-3 rounded-lg border border-[#26262B] font-mono uppercase"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6)"
                value={createForm.password}
                onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))}
                className="h-10 px-3 rounded-lg border border-[#26262B]"
              />
              <input
                type="number"
                min={1}
                max={50}
                step={0.5}
                value={createForm.commissionPct}
                onChange={(e) => setCreateForm((f) => ({ ...f, commissionPct: Number(e.target.value) }))}
                title="Commission %"
                className="h-10 px-3 rounded-lg border border-[#26262B] font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={creating || partners.length >= maxPartners}
              className="h-10 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] font-semibold disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Partner Account'}
            </button>
          </form>

          {/* Existing Partners List */}
          <div className="space-y-3">
            {partners.length === 0 ? (
              <div className="bg-[#171719] rounded-2xl border border-dashed border-[#26262B] p-8 text-center text-xs text-[#A1A1AA]">
                No affiliate partners created yet. Create up to 10 special partner accounts above.
              </div>
            ) : (
              partners.map((p) => (
                <div key={p.id} className="bg-[#171719] rounded-2xl border border-[#26262B] p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-[#F5F5F5]">{p.name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-[#D4AF37]/12 text-[#D4AF37] font-mono font-bold">
                          {p.code}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.active ? 'bg-[#D4AF37]/12 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                          {p.active ? 'ACTIVE' : 'SUSPENDED'}
                        </span>
                        <span className="text-[#A1A1AA] font-mono">{p.commissionPct}% comm</span>
                      </div>
                      <p className="text-[#A1A1AA] font-mono mt-0.5">{p.mobileLocal}</p>
                    </div>
                    <div className="flex flex-wrap gap-3 text-right font-mono">
                      <div>
                        <p className="text-[10px] text-[#A1A1AA] font-sans">Members</p>
                        <p className="font-bold text-[#F5F5F5]">
                          {p.totalMembers ?? 0} <span className="text-emerald-400">({p.activeMembers ?? 0} act)</span>
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#A1A1AA] font-sans">Total Comm</p>
                        <p className="font-bold text-emerald-400">{formatBdt(p.totalCommissionBdt)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#A1A1AA] font-sans">Available</p>
                        <p className="font-bold text-[#F5F5F5]">{formatBdt(p.availableBalanceBdt)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#26262B]">
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        placeholder="Reset password..."
                        value={resetPwdMap[p.id] || ''}
                        onChange={(e) => setResetPwdMap((prev) => ({ ...prev, [p.id]: e.target.value }))}
                        className="h-8 px-2.5 rounded-lg border border-[#26262B] text-[11px] w-36"
                      />
                      <button
                        type="button"
                        onClick={() => handleResetPassword(p)}
                        className="h-8 px-2.5 rounded-lg border border-[#26262B] hover:border-[#D4AF37] text-[#D4D4D8] font-semibold inline-flex items-center gap-1"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Set</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(p)}
                        className={`h-8 px-3 rounded-lg font-semibold inline-flex items-center gap-1 ${
                          p.active
                            ? 'bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                            : 'bg-[#D4AF37]/12 text-emerald-400 hover:bg-[#D4AF37]/20'
                        }`}
                      >
                        {p.active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                        <span>{p.active ? 'Suspend' : 'Reactivate'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="h-8 px-2.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 font-semibold inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {!loading && subTab === 'withdrawals' && (
        <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-[#F5F5F5]">Affiliate Withdrawal Requests</h3>
          </div>
          {withdrawals.length === 0 ? (
            <p className="text-[#A1A1AA] py-6 text-center">No affiliate withdrawal requests yet.</p>
          ) : (
            withdrawals.map((w) => (
              <div key={w.id} className="rounded-xl border border-[#26262B] p-3.5 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#F5F5F5]">
                      {w.affiliateName} <span className="font-mono text-[#D4AF37]">({w.affiliateCode})</span>
                    </p>
                    <p className="text-[#A1A1AA] font-mono">
                      {w.method}: {w.accountNumber} · {formatBdt(w.amountBdt)}
                    </p>
                    <p className="text-[11px] text-[#A1A1AA]">{formatDateTime(w.createdAt, 'en')}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      w.status === 'paid'
                        ? 'bg-[#D4AF37]/12 text-emerald-400'
                        : w.status === 'rejected'
                          ? 'bg-rose-500/10 text-rose-400'
                          : 'bg-amber-500/10 text-amber-300'
                    }`}
                  >
                    {w.status}
                  </span>
                </div>
                {w.status === 'pending' || w.status === 'under_review' ? (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#26262B]">
                    <input
                      type="text"
                      placeholder="Payment TrxID / Reference"
                      value={wdRefs[w.id] || ''}
                      onChange={(e) => setWdRefs((prev) => ({ ...prev, [w.id]: e.target.value }))}
                      className="h-8 px-3 rounded-lg border border-[#26262B] font-mono flex-1 min-w-[180px]"
                    />
                    <button
                      type="button"
                      onClick={() => handleWithdrawalAction(w.id, 'paid')}
                      className="h-8 px-3 rounded-lg bg-[#D4AF37] text-[#0B0B0D] font-semibold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Paid</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleWithdrawalAction(w.id, 'rejected')}
                      className="h-8 px-3 rounded-lg bg-rose-500/10 text-rose-400 font-semibold"
                    >
                      Reject & Refund
                    </button>
                  </div>
                ) : w.paymentRef ? (
                  <p className="text-[11px] font-mono text-emerald-400">Ref: {w.paymentRef}</p>
                ) : null}
              </div>
            ))
          )}
        </div>
      )}

      {!loading && subTab === 'messages' && (
        <div className="space-y-3 text-xs">
          {partners.length === 0 ? (
            <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-8 text-center text-[#A1A1AA]">
              No partners yet.
            </div>
          ) : (
            partners.map((p) => {
              const thread = messages.filter((m) => m.affiliateId === p.id);
              if (thread.length === 0 && !(replyTexts[p.id] || '').length) return null;
              return (
                <div key={p.id} className="bg-[#171719] rounded-2xl border border-[#26262B] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#D4AF37]" />
                      <span className="font-bold text-[#F5F5F5]">{p.name}</span>
                      <span className="font-mono text-[#D4AF37] font-bold">({p.code})</span>
                    </div>
                    {p.unreadMessages ? (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 font-bold text-[10px]">
                        {p.unreadMessages} unread
                      </span>
                    ) : null}
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-2 rounded-xl bg-[#111114] p-3 border border-[#26262B]">
                    {thread.map((m) => (
                      <div key={m.id} className={`flex ${m.sender === 'admin' ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[80%] rounded-xl px-3 py-2 ${
                            m.sender === 'admin'
                              ? 'bg-[#171719] border border-[#26262B] text-[#F5F5F5]'
                              : 'bg-[#171719] border border-[#26262B] text-[#F5F5F5]'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{m.text}</p>
                          <p className="text-[10px] opacity-65 mt-0.5">{formatDateTime(m.createdAt, 'en')}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder={`Reply to ${p.name}...`}
                      value={replyTexts[p.id] || ''}
                      onChange={(e) => setReplyTexts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      className="flex-1 h-9 px-3 rounded-lg border border-[#26262B]"
                    />
                    <button
                      type="button"
                      onClick={() => handleReply(p.id)}
                      className="h-9 px-4 rounded-lg bg-[#D4AF37] text-[#0B0B0D] font-semibold inline-flex items-center gap-1"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Reply</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
          {messages.length === 0 && (
            <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-8 text-center text-[#A1A1AA]">
              No support messages from affiliate partners yet.
            </div>
          )}
        </div>
      )}

      {!loading && subTab === 'commissions' && (
        <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-5 text-xs space-y-3">
          <h3 className="text-sm font-bold text-[#F5F5F5]">Automatic Affiliate Commissions</h3>
          {commissions.length === 0 ? (
            <p className="text-[#A1A1AA] py-6 text-center">No affiliate commissions recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#26262B]">
              {commissions.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#F5F5F5]">
                      {c.affiliateCode} ← {c.sourceUserName} ({c.sourceType})
                    </p>
                    <p className="text-[11px] text-[#A1A1AA]">
                      Member earned {formatBdt(c.userEarnedBdt)} · {c.commissionPct}% · {formatDateTime(c.createdAt, 'en')}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-400">+{formatBdt(c.commissionBdt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!loading && subTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="bg-[#171719] rounded-2xl border border-[#26262B] p-5 space-y-4 max-w-md text-xs">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#D4AF37]" />
            <h3 className="text-sm font-bold text-[#F5F5F5]">Affiliate Support & Withdrawal Settings</h3>
          </div>
          <div>
            <label className="block font-semibold text-[#D4D4D8] mb-1">
              WhatsApp Support Number (e.g. 01XXXXXXXXX or 8801XXXXXXXXX)
            </label>
            <input
              type="tel"
              value={waNumber}
              onChange={(e) => setWaNumber(e.target.value)}
              placeholder="8801XXXXXXXXX"
              className="w-full h-10 px-3 rounded-lg border border-[#26262B] font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#D4D4D8] mb-1">Minimum Affiliate Withdrawal (BDT)</label>
            <input
              type="number"
              min={10}
              value={minWdBdt}
              onChange={(e) => setMinWdBdt(Number(e.target.value))}
              className="w-full h-10 px-3 rounded-lg border border-[#26262B] font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={savingSettings}
            className="h-10 px-5 rounded-lg bg-[#D4AF37] text-[#0B0B0D] font-semibold hover:bg-[#E8C158] disabled:opacity-60"
          >
            {savingSettings ? 'Saving...' : 'Save Settings'}
          </button>
        </form>
      )}
    </div>
  );
};
