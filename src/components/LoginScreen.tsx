import React, { useRef, useState } from 'react';
import { ChevronDown, Eye, EyeOff, UserCircle2 } from 'lucide-react';
import { EarnKoroLogo } from './EarnKoroLogo';
import {
  createLocalAccount,
  formatBdMobileDisplay,
  loginWithLocalAccount,
  normalizeBdMobile,
  resetLocalPassword,
  type LocalUserData,
  type StoredAccount,
} from '../lib/localAuth';

type AuthStep = 'mobile' | 'password' | 'create' | 'forgot';

interface LoginScreenProps {
  onSuccess: (account: StoredAccount, data: LocalUserData) => void;
  onSecretAdminTrigger?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onSuccess,
  onSecretAdminTrigger,
}) => {
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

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
  const [step, setStep] = useState<AuthStep>('mobile');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Create account fields
  const [newName, setNewName] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Forgot password fields
  const [resetMobile, setResetMobile] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
    if (!password) {
      setError('Enter your password');
      return;
    }
    setSubmitting(true);
    try {
      const result = await loginWithLocalAccount(mobile, password);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSuccess(result.account, result.data);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const result = await createLocalAccount({
        name: newName,
        mobile: newMobile,
        password: newPassword,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSuccess(result.account, result.data);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const result = await resetLocalPassword(resetMobile, resetPassword);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMobile(resetMobile);
      setPassword('');
      setResetPassword('');
      setNotice('Password updated. You can login now.');
      setStep('password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F0F4F9] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] bg-white rounded-[28px] border border-[#DADCE0] shadow-sm px-8 py-10 sm:px-10 sm:py-11">
        {/* Centered Logo */}
        <div className="flex justify-center mb-5">
          <div onClick={handleLogoTap} className="cursor-default select-none">
            <EarnKoroLogo size={38} />
          </div>
        </div>

        {/* Screen 1: Mobile Number */}
        {step === 'mobile' && (
          <form onSubmit={handleNext} className="space-y-6">
            <div className="text-center space-y-1.5">
              <h1 className="text-[26px] font-normal text-[#202124] tracking-tight">
                Sign in
              </h1>
              <p className="text-sm text-[#5F6368]">Use your EarnKoro account</p>
            </div>

            <div className="space-y-2">
              <label htmlFor="ek-mobile" className="block text-xs font-medium text-[#5F6368]">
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
                className="w-full h-14 px-4 rounded-md border border-[#DADCE0] bg-white text-base text-[#202124] placeholder:text-[#80868B] focus:outline-none focus:border-[#1A73E8] focus:ring-1 focus:ring-[#1A73E8] transition-colors"
              />
              {error && <p className="text-xs text-[#D93025] pt-0.5">{error}</p>}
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
                className="text-sm font-medium text-[#1A73E8] hover:text-[#1558B0] hover:bg-[#F6F9FE] px-2.5 py-2 -ml-2.5 rounded-md transition-colors"
              >
                Create account
              </button>
              <button
                type="submit"
                className="px-6 h-10 rounded-md bg-[#1A73E8] text-white text-sm font-medium hover:bg-[#1765CC] active:bg-[#1558B0] transition-colors shadow-xs"
              >
                Next
              </button>
            </div>
          </form>
        )}

        {/* Screen 2: Password */}
        {step === 'password' && (
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="text-center space-y-3">
              <h1 className="text-[26px] font-normal text-[#202124] tracking-tight">
                Welcome
              </h1>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setStep('mobile');
                }}
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#DADCE0] hover:bg-[#F8F9FA] text-sm text-[#3C4043] transition-colors"
              >
                <UserCircle2 className="w-4 h-4 text-[#5F6368]" />
                <span className="font-mono text-xs">{displayMobile}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#5F6368]" />
              </button>
            </div>

            {notice && (
              <p className="text-xs text-[#137333] bg-[#E6F4EA] rounded-md px-3 py-2 text-center">
                {notice}
              </p>
            )}

            <div className="space-y-2">
              <label htmlFor="ek-password" className="block text-xs font-medium text-[#5F6368]">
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
                  className="w-full h-14 pl-4 pr-12 rounded-md border border-[#DADCE0] bg-white text-base text-[#202124] placeholder:text-[#80868B] focus:outline-none focus:border-[#1A73E8] focus:ring-1 focus:ring-[#1A73E8] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F1F3F4] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>

              <label className="inline-flex items-center gap-2 pt-1 text-xs text-[#3C4043] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className="w-4 h-4 accent-[#1A73E8] rounded"
                />
                Show password
              </label>

              {error && <p className="text-xs text-[#D93025] pt-0.5">{error}</p>}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-md bg-[#1A73E8] text-white text-sm font-medium hover:bg-[#1765CC] active:bg-[#1558B0] disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Logging in...' : 'Login'}
            </button>

            <div className="flex items-center justify-between pt-1 text-sm">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setResetMobile(mobile);
                  setStep('forgot');
                }}
                className="font-medium text-[#1A73E8] hover:text-[#1558B0] hover:underline"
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
                className="font-medium text-[#1A73E8] hover:text-[#1558B0] hover:underline"
              >
                Create account
              </button>
            </div>
          </form>
        )}

        {/* Create Account Screen */}
        {step === 'create' && (
          <form onSubmit={handleCreateAccount} className="space-y-4">
            <div className="text-center space-y-1 mb-2">
              <h1 className="text-[24px] font-normal text-[#202124] tracking-tight">
                Create account
              </h1>
              <p className="text-sm text-[#5F6368]">Enter your details to join EarnKoro</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ek-new-name" className="block text-xs font-medium text-[#5F6368]">
                Name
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
                className="w-full h-12 px-4 rounded-md border border-[#DADCE0] text-sm text-[#202124] placeholder:text-[#80868B] focus:outline-none focus:border-[#1A73E8] focus:ring-1 focus:ring-[#1A73E8]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ek-new-mobile" className="block text-xs font-medium text-[#5F6368]">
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
                className="w-full h-12 px-4 rounded-md border border-[#DADCE0] text-sm text-[#202124] placeholder:text-[#80868B] focus:outline-none focus:border-[#1A73E8] focus:ring-1 focus:ring-[#1A73E8]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ek-new-pass" className="block text-xs font-medium text-[#5F6368]">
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
                  placeholder="Minimum 4 characters"
                  className="w-full h-12 pl-4 pr-11 rounded-md border border-[#DADCE0] text-sm text-[#202124] placeholder:text-[#80868B] focus:outline-none focus:border-[#1A73E8] focus:ring-1 focus:ring-[#1A73E8]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F1F3F4]"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && <p className="text-xs text-[#D93025]">{error}</p>}

            <div className="flex items-center justify-between pt-3">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('mobile');
                }}
                className="text-sm font-medium text-[#1A73E8] hover:text-[#1558B0] hover:bg-[#F6F9FE] px-2.5 py-2 -ml-2.5 rounded-md transition-colors"
              >
                Sign in instead
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 h-10 rounded-md bg-[#1A73E8] text-white text-sm font-medium hover:bg-[#1765CC] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Creating...' : 'Create'}
              </button>
            </div>
          </form>
        )}

        {/* Forgot Password Screen */}
        {step === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div className="text-center space-y-1 mb-2">
              <h1 className="text-[24px] font-normal text-[#202124] tracking-tight">
                Reset password
              </h1>
              <p className="text-sm text-[#5F6368]">Enter your mobile number and a new password</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ek-reset-mobile" className="block text-xs font-medium text-[#5F6368]">
                Mobile Number
              </label>
              <input
                id="ek-reset-mobile"
                type="tel"
                autoFocus
                value={resetMobile}
                onChange={(e) => {
                  setResetMobile(e.target.value);
                  if (error) setError('');
                }}
                placeholder="+880 1XXXXXXXXX"
                className="w-full h-12 px-4 rounded-md border border-[#DADCE0] text-sm text-[#202124] placeholder:text-[#80868B] focus:outline-none focus:border-[#1A73E8] focus:ring-1 focus:ring-[#1A73E8]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ek-reset-pass" className="block text-xs font-medium text-[#5F6368]">
                New Password
              </label>
              <div className="relative">
                <input
                  id="ek-reset-pass"
                  type={showResetPassword ? 'text' : 'password'}
                  value={resetPassword}
                  onChange={(e) => {
                    setResetPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Minimum 4 characters"
                  className="w-full h-12 pl-4 pr-11 rounded-md border border-[#DADCE0] text-sm text-[#202124] placeholder:text-[#80868B] focus:outline-none focus:border-[#1A73E8] focus:ring-1 focus:ring-[#1A73E8]"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword((v) => !v)}
                  aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F1F3F4]"
                >
                  {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && <p className="text-xs text-[#D93025]">{error}</p>}

            <div className="flex items-center justify-between pt-3">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('mobile');
                }}
                className="text-sm font-medium text-[#1A73E8] hover:text-[#1558B0] hover:bg-[#F6F9FE] px-2.5 py-2 -ml-2.5 rounded-md transition-colors"
              >
                Back to sign in
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 h-10 rounded-md bg-[#1A73E8] text-white text-sm font-medium hover:bg-[#1765CC] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
