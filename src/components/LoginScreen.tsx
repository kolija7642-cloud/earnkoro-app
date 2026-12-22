import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Eye, EyeOff, ShieldCheck, UserCircle2 } from 'lucide-react';
import { EarnKoroLogo } from './EarnKoroLogo';
import { ReviewerDemoModal, type ReviewerDemoMode } from './ReviewerDemoModal';
import { api, setUserToken, type ServerUser } from '../lib/api';
import { getOrCreateDeviceId } from '../lib/catalog';
import { formatBdMobileDisplay, normalizeBdMobile } from '../lib/localAuth';

type AuthStep = 'mobile' | 'password' | 'create' | 'forgot';

interface LoginScreenProps {
  onSuccess: (user: ServerUser) => void;
  onSecretAdminTrigger?: () => void;
  onNavigatePath?: (path: '/terms' | '/privacy' | '/') => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onSuccess,
  onSecretAdminTrigger,
  onNavigatePath,
}) => {
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const [step, setStep] = useState<AuthStep>('mobile');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Create account fields
  const [newName, setNewName] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newReferral, setNewReferral] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoMode, setDemoMode] = useState<ReviewerDemoMode | null>(null);

  useEffect(() => {
    try {
      const refParam = new URLSearchParams(window.location.search).get('ref');
      if (refParam) {
        setNewReferral(refParam.trim().toUpperCase());
      }
    } catch {
      // ignore
    }
  }, []);

  const handleLogoTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      onSecretAdminTrigger?.();
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 2200);
  };

  const normalizedMobile = normalizeBdMobile(mobile);
  const displayMobile = normalizedMobile ? formatBdMobileDisplay(normalizedMobile) : mobile;

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!normalizeBdMobile(mobile)) {
      setError('Enter a valid Mobile Number (+880 1XXXXXXXXX)');
      return;
    }
    setPassword('');
    setShowPassword(false);
    setStep('password');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanMobile = normalizeBdMobile(mobile);
    const cleanPassword = password.trim();
    if (!cleanMobile) {
      setError('Enter a valid Mobile Number (+880 1XXXXXXXXX)');
      return;
    }
    if (!cleanPassword) {
      setError('Enter your password');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.login({
        mobile: cleanMobile,
        password: cleanPassword,
        deviceId: getOrCreateDeviceId(),
      });
      setUserToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanMobile = normalizeBdMobile(newMobile) || newMobile.trim();
    const cleanPassword = newPassword.trim();
    setSubmitting(true);
    try {
      const res = await api.register({
        name: newName,
        mobile: cleanMobile,
        password: cleanPassword,
        referralCode: newReferral.trim() || undefined,
        deviceId: getOrCreateDeviceId(),
      });
      setUserToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-[420px] bg-white rounded-[28px] border border-[#E2E8F0] shadow-sm px-8 py-10 sm:px-10 sm:py-11">
        <div className="flex justify-center mb-5">
          <div onClick={handleLogoTap} className="cursor-default select-none">
            <EarnKoroLogo size={38} />
          </div>
        </div>

        {step === 'mobile' && (
          <form onSubmit={handleNext} className="space-y-6">
            <div className="text-center space-y-1.5">
              <h1 className="text-[26px] font-semibold text-[#0F172A] tracking-tight">
                Sign in
              </h1>
              <p className="text-sm text-[#475569]">Use your EarnKoro account</p>
            </div>

            <div className="space-y-2">
              <label htmlFor="ek-mobile" className="block text-xs font-medium text-[#475569]">
                Mobile Number
              </label>
              <input
                id="ek-mobile"
                type="tel"
                autoFocus
                autoComplete="tel"
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  if (error) setError('');
                }}
                placeholder="+880 1XXXXXXXXX"
                className="w-full h-14 px-4 rounded-xl border border-[#CBD5E1] bg-white text-base text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] transition-colors"
              />
              {error && <p className="text-xs text-rose-600">{error}</p>}
            </div>

            <div className="flex items-center justify-between pt-4">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setNewMobile(mobile);
                  setStep('create');
                }}
                className="text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] hover:bg-[#EFF6FF] px-3 py-2 -ml-3 rounded-lg transition-colors"
              >
                Create account
              </button>
              <button
                type="submit"
                className="px-6 h-11 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] active:scale-[0.99] transition-all"
              >
                Next
              </button>
            </div>
          </form>
        )}

        {step === 'password' && (
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="text-center space-y-3">
              <h1 className="text-[26px] font-semibold text-[#0F172A] tracking-tight">
                Welcome
              </h1>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setStep('mobile');
                }}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#E2E8F0] hover:bg-[#F8FAFC] text-sm text-[#334155] transition-colors"
              >
                <UserCircle2 className="w-4 h-4 text-[#64748B]" />
                <span className="font-mono text-xs">{displayMobile}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
              </button>
            </div>

            {notice && (
              <p className="text-xs text-[#065F46] bg-[#ECFDF5] rounded-xl px-3.5 py-2.5 text-center">
                {notice}
              </p>
            )}

            <div className="space-y-2">
              <label htmlFor="ek-password" className="block text-xs font-medium text-[#475569]">
                Password
              </label>
              <div className="relative">
                <input
                  id="ek-password"
                  type={showPassword ? 'text' : 'password'}
                  autoFocus
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter your password"
                  className="w-full h-14 pl-4 pr-12 rounded-xl border border-[#CBD5E1] bg-white text-base text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <label className="inline-flex items-center gap-2 pt-1 text-xs text-[#334155] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className="w-4 h-4 accent-[#1D4ED8] rounded"
                />
                Show password
              </label>

              {error && <p className="text-xs text-rose-600">{error}</p>}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Signing in...' : 'Login'}
            </button>

            <div className="flex items-center justify-between pt-1 text-sm">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setStep('forgot');
                }}
                className="font-medium text-[#1D4ED8] hover:underline"
              >
                Forgot password?
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setNewMobile(mobile);
                  setStep('create');
                }}
                className="font-medium text-[#1D4ED8] hover:underline"
              >
                Create account
              </button>
            </div>
          </form>
        )}

        {step === 'create' && (
          <form onSubmit={handleCreateAccount} className="space-y-4">
            <div className="text-center space-y-1 mb-2">
              <h1 className="text-[24px] font-semibold text-[#0F172A] tracking-tight">
                Create account
              </h1>
              <p className="text-sm text-[#475569]">One verified account per device</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ek-new-name" className="block text-xs font-medium text-[#475569]">
                Full Name
              </label>
              <input
                id="ek-new-name"
                type="text"
                autoFocus
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Your full name"
                className="w-full h-12 px-4 rounded-xl border border-[#CBD5E1] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ek-new-mobile" className="block text-xs font-medium text-[#475569]">
                Mobile Number
              </label>
              <input
                id="ek-new-mobile"
                type="tel"
                value={newMobile}
                onChange={(e) => {
                  setNewMobile(e.target.value);
                  if (error) setError('');
                }}
                placeholder="+880 1XXXXXXXXX"
                className="w-full h-12 px-4 rounded-xl border border-[#CBD5E1] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ek-new-pass" className="block text-xs font-medium text-[#475569]">
                Password
              </label>
              <div className="relative">
                <input
                  id="ek-new-pass"
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Minimum 6 characters"
                  className="w-full h-12 pl-4 pr-11 rounded-xl border border-[#CBD5E1] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9]"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ek-new-ref" className="block text-xs font-medium text-[#475569]">
                Referral Code (optional)
              </label>
              <input
                id="ek-new-ref"
                type="text"
                value={newReferral}
                onChange={(e) => setNewReferral(e.target.value.toUpperCase())}
                placeholder="EKXXXXXX"
                className="w-full h-11 px-4 rounded-xl border border-[#CBD5E1] font-mono text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            {error && <p className="text-xs text-rose-600">{error}</p>}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('mobile');
                }}
                className="text-sm font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF] px-3 py-2 -ml-3 rounded-lg transition-colors"
              >
                Sign in instead
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 h-10 rounded-xl bg-[#059669] text-white text-sm font-semibold hover:bg-[#047857] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Creating...' : 'Create'}
              </button>
            </div>
          </form>
        )}

        {step === 'forgot' && (
          <div className="space-y-5">
            <div className="text-center space-y-1.5">
              <h1 className="text-[22px] font-semibold text-[#0F172A] tracking-tight">
                Account recovery
              </h1>
              <p className="text-sm text-[#475569] leading-relaxed">
                For account security, password resets require identity verification by EarnKoro support. Once verified, you can set a new password from your account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep('mobile')}
              className="w-full h-11 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] transition-colors"
            >
              Back to sign in
            </button>
          </div>
        )}
        </div>

        {/* Reviewer Demo Buttons (Safe Read-Only Previews) */}
        <div className="w-full max-w-[420px] mt-4 bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-2.5 shadow-xs">
          <p className="text-[11px] font-semibold text-[#64748B] text-center uppercase tracking-wider">
            For Reviewers (Read-Only Demo)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setDemoMode('admin')}
              className="h-10 px-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#0F172A] hover:bg-white text-[#0F172A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F172A]" />
              <span>Login as Admin Demo</span>
            </button>
            <button
              type="button"
              onClick={() => setDemoMode('user')}
              className="h-10 px-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] hover:border-[#1D4ED8] hover:bg-[#DBEAFE] text-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Login as User Demo</span>
            </button>
          </div>
        </div>
      </div>

      {demoMode && (
        <ReviewerDemoModal
          mode={demoMode}
          onClose={() => setDemoMode(null)}
          onGoToRealLogin={() => {
            setDemoMode(null);
            setStep('mobile');
          }}
          onGoToAdminLogin={() => {
            setDemoMode(null);
            onSecretAdminTrigger?.();
          }}
        />
      )}

      <footer className="border-t border-[#E2E8F0] bg-white py-4 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-4 text-xs text-[#475569] font-semibold">
          <a
            href="/terms"
            onClick={(e) => {
              if (onNavigatePath) {
                e.preventDefault();
                onNavigatePath('/terms');
              }
            }}
            className="hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            Terms of Service
          </a>
          <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
          <a
            href="/privacy"
            onClick={(e) => {
              if (onNavigatePath) {
                e.preventDefault();
                onNavigatePath('/privacy');
              }
            }}
            className="hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            Privacy Policy
          </a>
        </div>
      </footer>
    </div>
  );
};
