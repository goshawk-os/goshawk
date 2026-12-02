import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  X,
  Lock,
  Mail,
  User,
  ShieldCheck,
  Eye,
  EyeOff,
  Loader2,
  Check,
  Sparkles,
  Monitor,
  Layers,
  Heart,
  KeyRound,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react';

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    authModalTab,
    setAuthModalTab,
    login,
    signup,
    verifyEmailCode,
    resendVerificationCode,
    theme,
  } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Layer 1 anti-bot traps (honeypot + form open timestamp)
  const [honeypotUrl, setHoneypotUrl] = useState('');
  const [formOpenedAt, setFormOpenedAt] = useState<number>(() => Date.now());

  // Layer 2 email verification step
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    if (isAuthModalOpen) {
      setFormOpenedAt(Date.now());
      setHoneypotUrl('');
    } else {
      setPendingVerificationEmail(null);
      setVerificationCode('');
      setErrorMsg('');
    }
  }, [isAuthModalOpen, authModalTab]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (authModalTab === 'login') {
      if (!email.trim() || !password.trim()) {
        setErrorMsg('Please enter both your email address and password.');
        return;
      }
      setIsSubmitting(true);
      try {
        const res = await login(email, password);
        if (res.requiresVerification && res.email) {
          setPendingVerificationEmail(res.email);
          setVerificationCode('');
          setResendCooldown(45);
          return;
        }
        if (!res.success) {
          setErrorMsg(res.error || 'Login failed. Please check your email and password, or join the club.');
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Login failed. Please check your credentials.');
      } finally {
        setIsSubmitting(false);
      }
    } else {
      // Sign-up validations
      if (!name.trim()) {
        setErrorMsg('Please enter your name to join.');
        return;
      }
      if (!email.trim() || !email.includes('@')) {
        setErrorMsg('Please enter a valid email address.');
        return;
      }
      if (password.length < 8) {
        setErrorMsg('Password must be at least 8 characters long.');
        return;
      }
      if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
        setErrorMsg('Password must include both letters and numbers.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match. Please re-enter your password.');
        return;
      }
      if (!termsAgreed) {
        setErrorMsg('You must agree to the Community Guidelines & Terms of Service to join.');
        return;
      }

      setIsSubmitting(true);
      try {
        const res = await signup(name, email, password, false, undefined, {
          website_url: honeypotUrl,
          formOpenedAt,
        });
        if (res.requiresVerification && res.email) {
          setPendingVerificationEmail(res.email);
          setVerificationCode('');
          setResendCooldown(45);
          return;
        }
        if (!res.success) {
          setErrorMsg(res.error || 'Sign-up failed — please check your details and try again.');
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Sign-up failed. Please check your details and try again.');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleVerifyCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingVerificationEmail) return;
    setErrorMsg('');

    const cleanCode = verificationCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setErrorMsg('Please enter the full 6-digit code sent to your inbox.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await verifyEmailCode(pendingVerificationEmail, cleanCode);
      if (!res.success) {
        setErrorMsg(res.error || 'Invalid or expired verification code.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not verify code. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    if (!pendingVerificationEmail || resendCooldown > 0 || isResending) return;
    setErrorMsg('');
    setIsResending(true);
    try {
      const res = await resendVerificationCode(pendingVerificationEmail);
      if (!res.success) {
        setErrorMsg(res.error || 'Could not resend verification code.');
        if (res.retryAfterSec) setResendCooldown(res.retryAfterSec);
      } else {
        setResendCooldown(45);
      }
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[160] overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="fixed inset-0 -z-10" onClick={() => setIsAuthModalOpen(false)} />

      <div
        className={`relative w-full ${
          authModalTab === 'signup' && !pendingVerificationEmail ? 'max-w-2xl' : 'max-w-md'
        } vault-panel rounded-[12px] p-6 sm:p-7 shadow-2xl transition-all ${
          (theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900 border border-slate-200' : 'text-[#F5F5F7]'
        }`}
      >
        {/* Close Button */}
        <button
          onClick={() => setIsAuthModalOpen(false)}
          className="vault-btn !h-8 !w-8 !p-0 absolute top-4 right-4"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Tab switch: Log in vs Join the club */}
        {!pendingVerificationEmail && (
        <div className={`flex items-center gap-1 p-1 rounded-[10px] mb-6 border ${
          (theme === 'light' || theme === 'passive') ? 'bg-slate-100 border-slate-200' : 'vault-card border-white/10'
        }`}>
          <button
            type="button"
            onClick={() => {
              setAuthModalTab('login');
              setErrorMsg('');
            }}
            className={`flex-1 py-1.5 rounded-[8px] text-xs font-bold transition-all cursor-pointer ${
              authModalTab === 'login'
                ? (theme === 'light' || theme === 'passive')
                  ? 'bg-white text-[#1D4ED8] shadow-xs'
                  : 'vault-btn-active bg-[#0A84FF]/30 text-white'
                : (theme === 'light' || theme === 'passive')
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-slate-300 hover:text-white'
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthModalTab('signup');
              setErrorMsg('');
            }}
            className={`flex-1 py-1.5 rounded-[8px] text-xs font-bold transition-all cursor-pointer ${
              authModalTab === 'signup'
                ? (theme === 'light' || theme === 'passive')
                  ? 'bg-white text-[#1D4ED8] shadow-xs'
                  : 'vault-btn-active bg-[#0A84FF]/30 text-white'
                : (theme === 'light' || theme === 'passive')
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-slate-300 hover:text-white'
            }`}
          >
            Join the club (Free)
          </button>
        </div>
        )}

        <div className={authModalTab === 'signup' && !pendingVerificationEmail ? 'grid grid-cols-1 md:grid-cols-12 gap-6 items-start' : ''}>
          {authModalTab === 'signup' && !pendingVerificationEmail && (
            <div className={`md:col-span-5 rounded-[10px] p-4 border space-y-3.5 ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-slate-50 border-slate-200 text-slate-800'
                : 'bg-[#070D1B]/80 border-white/10 text-slate-200'
            }`}>
              <div>
                <p className={`text-[11px] font-bold uppercase tracking-wider ${
                  (theme === 'light' || theme === 'passive') ? 'text-[#1D4ED8]' : 'text-[#409CFF]'
                }`}>
                  Free Club Membership
                </p>
                <h3 className={`text-base font-bold mt-0.5 leading-snug ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                }`}>
                  Everything included at zero cost
                </h3>
              </div>

              <ul className="space-y-2.5 text-xs">
                <li className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-md bg-[#0A84FF]/15 text-[#0A84FF] flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className={`font-semibold block ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                      5 Free Daily AI Creations
                    </span>
                    <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}>
                      Plus custom AI characters, prompt amendments &amp; 4K polish.
                    </span>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-md bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Monitor className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className={`font-semibold block ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                      Uncompressed 4K &amp; 8K Masters
                    </span>
                    <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}>
                      WebGL2 upscaler, multi-monitor splitter &amp; live desktop test.
                    </span>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-md bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Heart className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className={`font-semibold block ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                      Favourites &amp; Custom Collections
                    </span>
                    <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}>
                      Save personal moodboards and publish your own art.
                    </span>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-md bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Layers className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className={`font-semibold block ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                      Clubhouse Forums
                    </span>
                    <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}>
                      Browse discussion channels, post setups, and connect with creators.
                    </span>
                  </div>
                </li>
              </ul>

              <div className={`pt-2 border-t text-[11px] flex items-center gap-1.5 ${
                (theme === 'light' || theme === 'passive') ? 'border-slate-200 text-slate-600' : 'border-white/10 text-slate-400'
              }`}>
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>No credit card required · Ready in 10 seconds</span>
              </div>
            </div>
          )}

          <div className={authModalTab === 'signup' && !pendingVerificationEmail ? 'md:col-span-7' : ''}>
            {pendingVerificationEmail ? (
              <div className="space-y-4 py-1">
                <div className="text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#0A84FF]/15 border border-[#0A84FF]/30 text-[#0A84FF] flex items-center justify-center mx-auto mb-3">
                    <KeyRound className="w-6 h-6" />
                  </div>
                  <h2 className={`text-xl font-bold tracking-tight ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                    Verify your email address
                  </h2>
                  <p className={`text-xs mt-1.5 leading-relaxed ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`}>
                    We sent a 6-digit verification code to{' '}
                    <span className={`font-semibold ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                      {pendingVerificationEmail}
                    </span>
                    . Enter it below to confirm you own this inbox.
                  </p>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-[10px] bg-rose-500/15 border border-rose-500/30 text-xs text-rose-500 dark:text-rose-300 flex items-start gap-2">
                    <span className="text-rose-500 font-bold shrink-0">✕</span>
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleVerifyCodeSubmit} className="space-y-3.5">
                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wider mb-1.5 text-center ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                    }`}>
                      6-Digit Verification Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      autoFocus
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="vault-input w-full py-3 px-4 text-center font-mono text-2xl font-bold tracking-[0.45em]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || verificationCode.length !== 6}
                    className="vault-btn-primary w-full !h-10 text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                        <span>Verifying code...</span>
                      </>
                    ) : (
                      <span>Verify &amp; Activate Account</span>
                    )}
                  </button>
                </form>

                <div className={`flex items-center justify-between pt-2 border-t text-xs ${
                  (theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'
                }`}>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingVerificationEmail(null);
                      setVerificationCode('');
                      setErrorMsg('');
                    }}
                    className={`flex items-center gap-1 font-medium cursor-pointer ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Change email</span>
                  </button>

                  <button
                    type="button"
                    disabled={resendCooldown > 0 || isResending}
                    onClick={handleResendCode}
                    className={`flex items-center gap-1.5 font-semibold cursor-pointer disabled:opacity-50 ${
                      (theme === 'light' || theme === 'passive') ? 'text-[#1D4ED8] hover:text-blue-800' : 'text-[#409CFF] hover:text-cyan-300'
                    }`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
                    <span>
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <>
            <div className={`${authModalTab === 'signup' ? 'text-left' : 'text-center'} mb-4`}>
              <h2 className={`text-xl font-bold tracking-tight ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                {authModalTab === 'login' ? 'Log in to mydesktop.club' : 'Join the Desktop Club'}
              </h2>
              <p className={`text-xs mt-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`}>
                {authModalTab === 'login'
                  ? 'Enter your verified account email and password to access your profile.'
                  : 'Create your free profile to unlock AI Studio credits, collections, and Clubhouse forums.'}
              </p>
            </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-[10px] bg-rose-500/15 border border-rose-500/30 text-xs text-rose-500 dark:text-rose-300 flex items-start gap-2">
            <span className="text-rose-500 font-bold shrink-0">✕</span>
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Silent honeypot field (invisible to real people, catches spam bots) */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="signup-website-url">Website</label>
            <input
              id="signup-website-url"
              type="text"
              name="website_url"
              tabIndex={-1}
              autoComplete="off"
              value={honeypotUrl}
              onChange={(e) => setHoneypotUrl(e.target.value)}
            />
          </div>
          {authModalTab === 'signup' && (
            <div>
              <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
                Your name / nickname
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alex"
                  className="vault-input w-full pl-10 pr-3.5 py-2 text-xs"
                />
              </div>
            </div>
          )}

          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
              {authModalTab === 'login' ? 'Email or Display Name' : 'Email Address'}
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type={authModalTab === 'login' ? 'text' : 'email'}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={authModalTab === 'login' ? 'you@example.com or Bricktop' : 'you@example.com'}
                className="vault-input w-full pl-10 pr-3.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className={`block text-xs font-bold uppercase tracking-wider ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
                Password
              </label>
              {authModalTab === 'signup' && (
                <span className={`text-[10px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>Min 8 chars (letters + numbers)</span>
              )}
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="vault-input w-full pl-10 pr-10 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-500 hover:text-slate-800' : 'text-slate-400 hover:text-white'
                }`}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {authModalTab === 'signup' && (
            <>
              <div>
                <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="vault-input w-full pl-10 pr-3.5 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Terms & Community Guidelines Agreement Checkbox */}
              <div className={`p-3 rounded-[8px] border ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'vault-card border-white/10 bg-white/5'
              }`}>
                <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    required
                    checked={termsAgreed}
                    onChange={(e) => setTermsAgreed(e.target.checked)}
                    className="mt-0.5 rounded border-slate-400 text-[#0A84FF] focus:ring-0 cursor-pointer"
                  />
                  <div className={`text-[11px] leading-tight select-none ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'
                  }`}>
                    <span className={`font-bold block mb-0.5 flex items-center gap-1 ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                    }`}>
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0A84FF] inline" />
                      Community Guidelines &amp; Terms
                    </span>
                    I agree to the Community Guidelines &amp; Terms of Service. Note: Accessing adult (NSFW) wallpapers requires confirming you are 18+ when enabling NSFW mode.
                  </div>
                </label>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="vault-btn-primary w-full !h-10 text-xs font-bold flex items-center justify-center gap-2 mt-4 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>{authModalTab === 'login' ? 'Signing in...' : 'Creating account...'}</span>
              </>
            ) : (
              <span>{authModalTab === 'login' ? 'Log in' : 'Create Free Account'}</span>
            )}
          </button>
        </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

