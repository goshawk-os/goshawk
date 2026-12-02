import React, { useState, useEffect } from 'react';
import {
  X,
  Zap,
  Sparkles,
  Check,
  CreditCard,
  ShieldCheck,
  Clock,
  History,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AiCreditPack, CreditTransaction } from '../types';

export const AI_CREDIT_PACKS_FALLBACK: AiCreditPack[] = [
  {
    id: 'pack_starter',
    name: 'Starter Spark',
    credits: 25,
    priceCents: 299,
    priceFormatted: '$2.99',
    unitPrice: '$0.12 / image',
    badge: 'Starter',
    popular: false,
    description: 'Perfect for building a multi-monitor panoramic theme or custom mobile lockscreen.',
  },
  {
    id: 'pack_creator',
    name: 'Creator Studio',
    credits: 100,
    priceCents: 799,
    priceFormatted: '$7.99',
    unitPrice: '$0.08 / image',
    badge: 'Most Popular',
    popular: true,
    description: 'Ideal for creative exploration, desktop modders, and regular community uploaders.',
  },
  {
    id: 'pack_pro',
    name: 'Pro Art Director',
    credits: 300,
    priceCents: 1999,
    priceFormatted: '$19.99',
    unitPrice: '$0.06 / image',
    badge: 'Best Value',
    popular: false,
    description: 'Deep artistic freedom, limitless variations, and zero interruptions.',
  },
];

export const CreditPurchaseModal: React.FC = () => {
  const {
    isCreditModalOpen,
    setIsCreditModalOpen,
    currentUser,
    setIsAuthModalOpen,
    setAuthModalTab,
    updateUserCredits,
    showToast,
  } = useApp();

  const [packs, setPacks] = useState<AiCreditPack[]>(AI_CREDIT_PACKS_FALLBACK);
  const [selectedPackId, setSelectedPackId] = useState<string>('pack_creator');
  const [isLoading, setIsLoading] = useState(false);
  const [isStripeConfigured, setIsStripeConfigured] = useState(false);
  const [activeTab, setActiveTab] = useState<'buy' | 'history'>('buy');
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  useEffect(() => {
    if (!isCreditModalOpen) return;

    // Fetch packs
    fetch('/api/payments/packs')
      .then((res) => res.json())
      .then((data) => {
        if (data.packs && Array.isArray(data.packs) && data.packs.length > 0) {
          setPacks(data.packs);
        }
        setIsStripeConfigured(Boolean(data.isStripeConfigured));
      })
      .catch(() => {});

    // Fetch user credit history if logged in
    if (currentUser?.id) {
      const token = localStorage.getItem('mywp_token');
      setIsLoadingHistory(true);
      fetch(`/api/user/credits?userId=${encodeURIComponent(currentUser.id)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.transactions) {
            setTransactions(data.transactions);
          }
          if (data.credits !== undefined) {
            updateUserCredits(data.credits);
          }
        })
        .catch(() => {})
        .finally(() => setIsLoadingHistory(false));
    }
  }, [isCreditModalOpen, currentUser?.id]);

  if (!isCreditModalOpen) return null;

  const selectedPack = packs.find((p) => p.id === selectedPackId) || packs[1] || packs[0] || AI_CREDIT_PACKS_FALLBACK[1];

  const handleCheckout = async (isDemo = false) => {
    if (!currentUser) {
      setIsCreditModalOpen(false);
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Sign in required',
        message: 'Please sign in or create a free club account to hold purchased credits.',
      });
      return;
    }

    const currentPack = selectedPack || packs[0] || AI_CREDIT_PACKS_FALLBACK[1];
    if (!currentPack) {
      showToast({
        type: 'error',
        title: 'Pack Selection',
        message: 'Please select a credit pack to continue.',
      });
      return;
    }

    setIsLoading(true);

    try {
      // 1. Require existing authenticated JWT token
      const token = localStorage.getItem('mywp_token');
      if (!token) {
        setIsLoading(false);
        setIsCreditModalOpen(false);
        setAuthModalTab('login');
        setIsAuthModalOpen(true);
        showToast({
          type: 'info',
          title: 'Session Expired',
          message: 'Please sign in again to purchase AI credits.',
        });
        return;
      }

      const authHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      };

      if (isDemo) {
        // Run sandbox/demo checkout ONLY when the user explicitly clicks the Instant Test Checkout button
        const resp = await fetch('/api/payments/demo-checkout', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            packId: currentPack.id,
            userId: currentUser.id,
            userEmail: currentUser.email,
          }),
        });
        const data = await resp.json();
        if (data.success) {
          updateUserCredits(data.newBalance);
          showToast({
            type: 'success',
            title: 'Test Credits Added! ⚡',
            message: `Successfully added ${data.creditsAdded} credits to your account (Demo Mode)!`,
          });
          // Refresh transactions
          setTransactions((prev) => [
            {
              id: `demo-${Date.now()}`,
              user_id: currentUser.id,
              amount: data.creditsAdded,
              type: 'purchase',
              description: `Purchased ${data.packName} (+${data.creditsAdded} Credits - Instant Demo)`,
              created_at: new Date().toISOString(),
            },
            ...prev,
          ]);
        } else {
          showToast({
            type: 'error',
            title: 'Test Checkout error',
            message: data.error || 'Could not process test purchase.',
          });
        }
      } else {
        // Main Purchase Button: ALWAYS call Stripe Checkout and redirect to Stripe
        const resp = await fetch('/api/payments/create-checkout-session', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            packId: currentPack.id,
            userId: currentUser.id,
            userEmail: currentUser.email,
          }),
        });
        const data = await resp.json();
        if (data.url) {
          // Direct browser navigation to official Stripe Checkout page
          window.location.href = data.url;
          return;
        }

        // Show actual error from Stripe API without silent fallback
        showToast({
          type: 'error',
          title: 'Checkout Error',
          message: data.error || data.message || 'Stripe did not return a checkout session. Please check your Stripe keys in server settings.',
        });
      }
    } catch (err: any) {
      console.error('Checkout error:', err);
      showToast({
        type: 'error',
        title: 'Checkout error',
        message: err.message || 'Payment service is unavailable.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-[#0B132B]/95 border border-white/15 shadow-2xl overflow-hidden text-white font-sans">
        
        {/* Glow Header Accent */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0A84FF] via-[#5E5CE6] to-[#BF5AF2]" />

        {/* Top Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0A84FF]/20 to-[#5E5CE6]/20 border border-[#0A84FF]/30 flex items-center justify-center text-[#409CFF] shadow-inner">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-white">AI Wallpaper Credits</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                  Pay-As-You-Go
                </span>
              </div>
              <p className="text-xs text-white/60">
                Never run out of inspiration. No subscriptions, credits never expire.
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsCreditModalOpen(false)}
            className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Balance Strip */}
        <div className="px-5 py-3 bg-[#070D1B]/80 border-b border-white/5 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-2 text-white/70">
            <span>Account Balance:</span>
            <span className="font-mono font-bold text-sm text-[#0A84FF] flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 fill-[#0A84FF]" />
              {currentUser?.ai_credits ?? 0} Credits
            </span>
            {currentUser ? (
              <span className="text-white/40">(@{currentUser.name})</span>
            ) : (
              <span className="text-amber-400/80">(Not signed in)</span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setActiveTab('buy')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'buy'
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-white/50 hover:text-white hover:bg-white/5'
              }`}
            >
              Credit Packs
            </button>
            {currentUser && (
              <button
                onClick={() => setActiveTab('history')}
                className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                  activeTab === 'history'
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-white/50 hover:text-white hover:bg-white/5'
                }`}
              >
                <History className="w-3 h-3" />
                <span>History</span>
              </button>
            )}
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {activeTab === 'buy' ? (
            <>
              {/* Not Signed In Banner */}
              {!currentUser && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-1">
                    <p className="font-semibold text-amber-300">Sign in to attach credits to your account</p>
                    <p className="text-amber-200/80">
                      Credits are tied permanently to your free club profile. You can register in under 30 seconds.
                    </p>
                    <button
                      onClick={() => {
                        setIsCreditModalOpen(false);
                        setAuthModalTab('signup');
                        setIsAuthModalOpen(true);
                      }}
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500 text-black font-semibold text-xs hover:bg-amber-400 transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Join Club (Free)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Credit Packs Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {packs.map((pack) => {
                  const isSelected = selectedPack?.id === pack.id;
                  return (
                    <div
                      key={pack.id}
                      onClick={() => setSelectedPackId(pack.id)}
                      className={`relative cursor-pointer rounded-xl p-4 transition-all duration-200 flex flex-col justify-between ${
                        isSelected
                          ? 'bg-gradient-to-b from-[#0A84FF]/20 to-[#5E5CE6]/10 border-2 border-[#0A84FF] shadow-lg shadow-[#0A84FF]/10'
                          : 'bg-white/[0.03] border border-white/10 hover:border-white/20 hover:bg-white/[0.05]'
                      }`}
                    >
                      {pack.badge && (
                        <span
                          className={`absolute -top-2.5 right-3 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            pack.popular
                              ? 'bg-gradient-to-r from-[#0A84FF] to-[#5E5CE6] text-white shadow-md'
                              : 'bg-white/10 text-white/80 border border-white/20'
                          }`}
                        >
                          {pack.badge}
                        </span>
                      )}

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="font-bold text-white text-base">{pack.name}</h3>
                          <div
                            className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                              isSelected
                                ? 'border-[#0A84FF] bg-[#0A84FF] text-white'
                                : 'border-white/30 bg-black/20'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                        </div>

                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-extrabold text-white">{pack.priceFormatted}</span>
                          <span className="text-xs text-white/50">one-time</span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-[#409CFF]">
                          <Zap className="w-3.5 h-3.5 fill-[#409CFF]" />
                          <span>{pack.credits} Wallpaper Generations</span>
                        </div>

                        <p className="text-[11px] text-white/60 leading-relaxed pt-1">
                          {pack.description}
                        </p>
                      </div>

                      <div className="pt-3 mt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-white/50">
                        <span>Unit cost</span>
                        <span className="font-mono text-white/80 font-semibold">{pack.unitPrice}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* What You Get Highlights */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/10 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/80">
                  <Sparkles className="w-3.5 h-3.5 text-[#0A84FF]" />
                  <span>How Credits Work</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-white/70">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-white">Never Expire</p>
                      <p className="text-[11px] text-white/50">Use them today or months from now.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-[#409CFF] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-white">Daily Free Tier First</p>
                      <p className="text-[11px] text-white/50">Free 5/day is always used before credits.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Zap className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-white">High Res &amp; Splitter</p>
                      <p className="text-[11px] text-white/50">All 4K, 8K, &amp; panoramic features included.</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-2">
                <button
                  onClick={() => handleCheckout(false)}
                  disabled={isLoading}
                  className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#0A84FF] to-[#5E5CE6] hover:from-[#0077ED] hover:to-[#4D4BD1] text-white font-bold text-sm shadow-lg shadow-[#0A84FF]/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>
                    {isLoading
                      ? 'Processing...'
                      : `Purchase ${selectedPack?.name} (${selectedPack?.priceFormatted})`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {/* Instant Sandbox Testing Button */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs">
                  <div className="flex items-center gap-2 text-purple-200">
                    <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
                    <span>
                      <strong>Test Mode:</strong> Want to test without entering a real card?
                    </span>
                  </div>
                  <button
                    onClick={() => handleCheckout(true)}
                    disabled={isLoading}
                    className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs transition-colors shrink-0 disabled:opacity-50"
                  >
                    Instant Test Checkout (+{selectedPack?.credits} credits)
                  </button>
                </div>
              </div>
            </>
          ) : (
            /* History Tab */
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-white/60">
                <span>Recent credit events</span>
                <span>Current: {currentUser?.ai_credits ?? 0} credits</span>
              </div>

              {isLoadingHistory ? (
                <div className="py-8 text-center text-xs text-white/40">Loading transaction log...</div>
              ) : transactions.length === 0 ? (
                <div className="py-8 text-center text-xs text-white/40 border border-dashed border-white/10 rounded-xl">
                  No credit transactions recorded yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-white/90">{tx.description}</p>
                        <p className="text-[10px] text-white/40 font-mono">
                          {new Date(tx.created_at).toLocaleString()}
                        </p>
                      </div>

                      <div
                        className={`font-mono font-bold text-sm ${
                          tx.amount > 0 ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 bg-[#070D1B]/60 flex items-center justify-between text-[11px] text-white/40">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>256-Bit SSL Encrypted • Powered by Stripe</span>
          </div>

          <div className="flex items-center gap-1">
            <HelpCircle className="w-3 h-3" />
            <span>Questions? Reach out in the Clubhouse</span>
          </div>
        </div>
      </div>
    </div>
  );
};
