import React, { useState, useEffect } from 'react';
import { X, Mail, Lock, User, ShieldCheck } from 'lucide-react';
import { useGoshawkAuth } from './GoshawkAuthContext';

export const GoshawkAuthModal: React.FC = () => {
  const { isAuthModalOpen, authModalTab, closeAuthModal, setSession, addToast, hasAdmin } =
    useGoshawkAuth();
  const [tab, setTab] = useState<'login' | 'signup'>(authModalTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verifyMode, setVerifyMode] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openedAt, setOpenedAt] = useState(() => Date.now());

  useEffect(() => {
    if (isAuthModalOpen) {
      setTab(authModalTab);
      setVerifyMode(false);
      setVerifyCode('');
      setError(null);
      setOpenedAt(Date.now());
    }
  }, [isAuthModalOpen, authModalTab]);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (verifyMode) {
        const res = await fetch('/api/goshawk-auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, code: verifyCode }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data?.error || 'Verification failed.');
          return;
        }
        setSession(data.token, data.user);
        addToast('success', 'Account verified', `Welcome to Goshawk OS, ${data.user.name}.`);
        closeAuthModal();
        return;
      }

      const endpoint = tab === 'login' ? '/api/goshawk-auth/login' : '/api/goshawk-auth/register';
      const payload =
        tab === 'login'
          ? { email, password }
          : { name, email, password, formOpenedAt: openedAt };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (data?.requiresVerification) {
        setVerifyMode(true);
        setError(null);
        addToast('info', 'Verification code sent', data.message || `Check ${email} for your code.`);
        return;
      }

      if (!res.ok) {
        setError(data?.error || 'Authentication failed.');
        return;
      }

      setSession(data.token, data.user);
      addToast(
        'success',
        tab === 'login' ? 'Signed in' : 'Account created',
        `Welcome, ${data.user.name}.`
      );
      closeAuthModal();
    } catch {
      setError('Network error — please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={closeAuthModal}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-white/[0.12] bg-[#0F141E] shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-white">
            {verifyMode
              ? 'Verify your email'
              : tab === 'login'
              ? 'Sign in to Goshawk OS'
              : 'Create Goshawk OS account'}
          </h2>
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {!verifyMode && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                }}
                className={`py-2 rounded-lg text-[13px] font-semibold cursor-pointer ${
                  tab === 'login' ? 'bg-[#0A84FF] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setError(null);
                }}
                className={`py-2 rounded-lg text-[13px] font-semibold cursor-pointer ${
                  tab === 'signup' ? 'bg-[#0A84FF] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {!hasAdmin && tab === 'signup' && !verifyMode && (
            <div className="rounded-xl border border-sky-400/25 bg-sky-500/10 px-3.5 py-2.5 text-[12px] text-sky-200 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
              <span>
                The first account created on this Goshawk OS site automatically becomes the site
                Administrator.
              </span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-[13px] text-rose-200">
              {error}
            </div>
          )}

          {verifyMode ? (
            <div className="space-y-3">
              <p className="text-[13px] text-slate-300">
                Enter the 6-digit code sent to <strong className="text-white">{email}</strong>.
              </p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                required
                className="w-full px-4 py-3 rounded-xl bg-white/[0.05] border border-white/[0.12] text-white text-center text-lg tracking-[0.35em] font-mono outline-none focus:border-[#0A84FF]"
              />
            </div>
          ) : (
            <>
              {tab === 'signup' && (
                <div>
                  <label className="block text-[12px] font-medium text-slate-300 mb-1.5">
                    Display Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      minLength={2}
                      maxLength={40}
                      placeholder="Your name or handle"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.12] text-[14px] text-white outline-none focus:border-[#0A84FF]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[12px] font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.12] text-[14px] text-white outline-none focus:border-[#0A84FF]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    placeholder={tab === 'signup' ? '8+ chars with letters & numbers' : '••••••••'}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.12] text-[14px] text-white outline-none focus:border-[#0A84FF]"
                  />
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] disabled:opacity-60 text-white text-[14px] font-semibold transition-colors cursor-pointer"
          >
            {busy
              ? 'Please wait…'
              : verifyMode
              ? 'Verify & Sign In'
              : tab === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
