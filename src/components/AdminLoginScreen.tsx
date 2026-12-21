import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { EarnKoroLogo } from './EarnKoroLogo';
import { api, setAdminToken } from '../lib/api';

interface AdminLoginScreenProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({ onSuccess, onCancel }) => {
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    api
      .adminStatus()
      .then((status) => {
        if (mounted && status.authenticated) {
          onSuccess();
        }
      })
      .catch(() => {
        // stay on login form
      });
    return () => {
      mounted = false;
    };
  }, [onSuccess]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.adminLogin({ mobile: mobile.trim(), password: password.trim() });
      setAdminToken(res.token);
      onSuccess();
    } catch {
      setError('Wrong Password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] bg-[#111827] border border-[#1F2937] rounded-3xl p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-start">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        </div>

        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <EarnKoroLogo size={36} inverted />
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">Admin Login</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-mobile" className="block text-xs font-medium text-[#CBD5E1]">
              Mobile Number
            </label>
            <input
              id="admin-mobile"
              type="tel"
              autoFocus
              required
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
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter password"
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
            {submitting ? 'Please wait...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
};
