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
    <div className="min-h-screen bg-[#0B0B0D] text-[#F5F5F5] flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-[420px] bg-[#171719] rounded-2xl border border-[#26262B] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] px-7 py-9 sm:px-9 sm:py-10">
          <div className="flex justify-center mb-6">
            <div onClick={handleLogoTap} className="cursor-default select-none">
              <EarnKoroLogo size={38} inverted />
            </div>
          </div>

          {step === 'mobile' && (
            <form onSubmit={handleNext} className="space-y-6">
              <div className="text-center space-y-1.5">
                <h1 className="text-[26px] font-bold text-[#F5F5F5] tracking-tight">
                  Sign in
                </h1>
                <p className="text-sm text-[#A1A1AA]">Use your EarnKoro account</p>
              </div>

              <div className="space-y-2">
                <label htmlFor="ek-mobile" className="block text-xs font-medium text-[#D4D4D8]">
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
                  className="w-full h-14 px-4 rounded-xl border border-[#26262B] bg-[#111114] text-base text-[#F5F5F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-colors"
                />
                {error && <p className="text-xs text-rose-400">{error}</p>}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setNewMobile(mobile);
                    setStep('create');
                  }}
                  className="text-sm font-semibold text-[#D4AF37] hover:text-[#E8C158] hover:bg-[#D4AF37]/10 px-3 py-2 -ml-3 rounded-xl transition-colors"
                >
                  Create account
                </button>
                <button
                  type="submit"
                  className="px-6 h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-sm font-bold active:scale-[0.98] transition-all"
                >
                  Next
                </button>
              </div>
            </form>
          )}

          {step === 'password' && (
            <form onSubmit={handleLogin} className="space-y-6">
              <div className="text-center space-y-3">
                <h1 className="text-[26px] font-bold text-[#F5F5F5] tracking-tight">
                  Welcome
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setStep('mobile');
                  }}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#26262B] bg-[#111114] hover:border-[#D4AF37]/50 text-sm text-[#D4D4D8] transition-colors"
                >
                  <UserCircle2 className="w-4 h-4 text-[#D4AF37]" />
                  <span className="font-mono text-xs">{displayMobile}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA]" />
                </button>
              </div>

              {notice && (
                <p className="text-xs text-[#E8C158] bg-[#D4AF37]/10 border border-[#D4AF37]/25 rounded-xl px-3.5 py-2.5 text-center">
                  {notice}
                </p>
              )}

              <div className="space-y-2">
                <label htmlFor="ek-password" className="block text-xs font-medium text-[#D4D4D8]">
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
                    className="w-full h-14 pl-4 pr-12 rounded-xl border border-[#26262B] bg-[#111114] text-base text-[#F5F5F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22] transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <label className="inline-flex items-center gap-2 pt-1 text-xs text-[#A1A1AA] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showPassword}
                    onChange={(e) => setShowPassword(e.target.checked)}
                    className="w-4 h-4 accent-[#D4AF37] rounded"
                  />
                  Show password
                </label>

                {error && <p className="text-xs text-rose-400">{error}</p>}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-sm font-bold disabled:opacity-60 transition-colors"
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
                  className="font-medium text-[#D4AF37] hover:underline"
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
                  className="font-medium text-[#D4AF37] hover:underline"
                >
                  Create account
                </button>
              </div>
            </form>
          )}

          {step === 'create' && (
            <form onSubmit={handleCreateAccount} className="space-y-4">
              <div className="text-center space-y-1 mb-2">
                <h1 className="text-[24px] font-bold text-[#F5F5F5] tracking-tight">
                  Create account
                </h1>
                <p className="text-sm text-[#A1A1AA]">One verified account per device</p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ek-new-name" className="block text-xs font-medium text-[#D4D4D8]">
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
                  className="w-full h-12 px-4 rounded-xl border border-[#26262B] bg-[#111114] text-sm text-[#F5F5F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ek-new-mobile" className="block text-xs font-medium text-[#D4D4D8]">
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
                  className="w-full h-12 px-4 rounded-xl border border-[#26262B] bg-[#111114] text-sm text-[#F5F5F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ek-new-pass" className="block text-xs font-medium text-[#D4D4D8]">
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
                    className="w-full h-12 pl-4 pr-11 rounded-xl border border-[#26262B] bg-[#111114] text-sm text-[#F5F5F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#1E1E22]"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ek-new-ref" className="block text-xs font-medium text-[#D4D4D8]">
                  Referral Code (optional)
                </label>
                <input
                  id="ek-new-ref"
                  type="text"
                  value={newReferral}
                  onChange={(e) => setNewReferral(e.target.value.toUpperCase())}
                  placeholder="EKXXXXXX"
                  className="w-full h-11 px-4 rounded-xl border border-[#26262B] bg-[#111114] font-mono text-sm text-[#F5F5F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep('mobile');
                  }}
                  className="text-sm font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/10 px-3 py-2 -ml-3 rounded-xl transition-colors"
                >
                  Sign in instead
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 h-10 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-sm font-bold disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          )}

          {step === 'forgot' && (
            <div className="space-y-5">
              <div className="text-center space-y-1.5">
                <h1 className="text-[22px] font-bold text-[#F5F5F5] tracking-tight">
                  Account recovery
                </h1>
                <p className="text-sm text-[#A1A1AA] leading-relaxed">
                  For account security, password resets require identity verification by EarnKoro support. Once verified, you can set a new password from your account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep('mobile')}
                className="w-full h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-sm font-bold transition-colors"
              >
                Back to sign in
              </button>
            </div>
          )}
        </div>

        {/* Reviewer Demo Buttons (Safe Read-Only Previews) */}
        <div className="w-full max-w-[420px] mt-4 bg-[#171719] rounded-2xl border border-[#26262B] p-4 space-y-2.5">
          <p className="text-[11px] font-semibold text-[#A1A1AA] text-center uppercase tracking-wider">
            For Reviewers (Read-Only Demo)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setDemoMode('admin')}
              className="h-10 px-3 rounded-xl border border-[#26262B] bg-[#111114] hover:border-[#D4AF37]/60 text-[#F5F5F5] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Login as Admin Demo</span>
            </button>
            <button
              type="button"
              onClick={() => setDemoMode('user')}
              className="h-10 px-3 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#E8C158] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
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

      <footer className="border-t border-[#26262B] bg-[#0B0B0D] py-4 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-4 text-xs text-[#A1A1AA] font-semibold">
          <a
            href="/terms"
            onClick={(e) => {
              if (onNavigatePath) {
                e.preventDefault();
                onNavigatePath('/terms');
              }
            }}
            className="hover:text-[#D4AF37] transition-colors whitespace-nowrap"
          >
            Terms of Service
          </a>
          <span aria-hidden="true" className="text-[#3F3F46]">·</span>
          <a
            href="/privacy"
            onClick={(e) => {
              if (onNavigatePath) {
                e.preventDefault();
                onNavigatePath('/privacy');
              }
            }}
            className="hover:text-[#D4AF37] transition-colors whitespace-nowrap"
          >
            Privacy Policy
          </a>
        </div>
      </footer>
    </div>
  );
};
