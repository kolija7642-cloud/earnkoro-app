import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock } from 'lucide-react';
import { EarnKoroLogo } from './EarnKoroLogo';
import { api, setAdminToken } from '../lib/api';

interface AdminLoginScreenProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({ onSuccess, onCancel }) => {
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    api
      .adminStatus()
      .then((status) => {
        if (!mounted) return;
        if (status.authenticated) {
          onSuccess();
          return;
        }
        setNeedsSetup(status.needsSetup);
      })
      .catch(() => {
        if (mounted) setError('Unable to verify admin status.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [onSuccess]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (needsSetup) {
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.adminSetup({ mobile, password });
        setAdminToken(res.token);
        onSuccess();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Setup failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.adminLogin({ mobile, password });
      setAdminToken(res.token);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wrong admin login');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] bg-[#111827] border border-[#1F2937] rounded-3xl p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E8C158]">
            <Lock className="w-3.5 h-3.5" />
            Restricted
          </span>
        </div>

        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <EarnKoroLogo size={36} inverted />
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            {needsSetup ? 'Initial Admin Setup' : 'Admin Login'}
          </h1>
          <p className="text-xs text-[#94A3B8]">
            {needsSetup
              ? 'Claim administrator access with your mobile number and a strong password.'
              : 'Authorized server-verified access only'}
          </p>
        </div>

        {loading ? (
          <p className="text-center text-xs text-[#94A3B8] py-6">Checking configuration...</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-mobile" className="block text-xs font-medium text-[#CBD5E1]">
                Admin Mobile Number
              </label>
              <input
                id="admin-mobile"
                type="tel"
                autoFocus
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  if (error) setError('');
                }}
                placeholder="01XXXXXXXXX"
                className="w-full h-12 px-4 rounded-xl bg-[#0F172A] border border-[#334155] text-sm text-white placeholder:text-[#64748B] font-mono focus:outline-none focus:border-[#10B981]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="block text-xs font-medium text-[#CBD5E1]">
                {needsSetup ? 'Create Admin Password' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={needsSetup ? 'Minimum 8 characters' : 'Enter password'}
                  className="w-full h-12 pl-4 pr-11 rounded-xl bg-[#0F172A] border border-[#334155] text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#10B981]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {needsSetup && (
              <div className="space-y-1.5">
                <label htmlFor="admin-confirm" className="block text-xs font-medium text-[#CBD5E1]">
                  Confirm Password
                </label>
                <input
                  id="admin-confirm"
                  type={showPass ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Re-enter password"
                  className="w-full h-12 px-4 rounded-xl bg-[#0F172A] border border-[#334155] text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#10B981]"
                />
              </div>
            )}

            {error && (
              <p className="text-xs font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3.5 py-2.5 text-center">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-xl bg-[#10B981] text-[#041F17] text-sm font-bold hover:bg-[#34D399] disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Please wait...' : needsSetup ? 'Complete Setup' : 'Login'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
