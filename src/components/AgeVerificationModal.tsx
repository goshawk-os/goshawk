import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ShieldAlert, BookOpen, AlertCircle, X } from 'lucide-react';

export const AgeVerificationModal: React.FC = () => {
  const {
    isAgeModalOpen,
    setIsAgeModalOpen,
    verifyAgeDob,
    setIsRulesModalOpen,
  } = useApp();

  const [day, setDay] = useState<number>(15);
  const [month, setMonth] = useState<number>(6);
  const [year, setYear] = useState<number>(2000);
  const [errorMsg, setErrorMsg] = useState<string>('');

  if (!isAgeModalOpen) return null;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const valid = verifyAgeDob(Number(day), Number(month), Number(year));
    if (!valid) {
      setErrorMsg('You must be at least 18 years old to access adult / NSFW content.');
    }
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 80 }, (_, i) => currentYear - 14 - i);
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const days = Array.from({ length: 31 }, (_, i) => i + 1);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="fixed inset-0 -z-10" onClick={() => setIsAgeModalOpen(false)} />

      <div className="relative w-full max-w-md vault-panel rounded-[10px] p-6 sm:p-7 shadow-2xl text-[#F5F5F7]">
        <button
          onClick={() => setIsAgeModalOpen(false)}
          className="vault-btn !h-8 !w-8 !p-0 absolute top-4 right-4"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-[10px] bg-rose-500/20 text-rose-400 border border-rose-500/30">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              Age Verification
            </h2>
            <p className="text-xs text-slate-300">
              Confirm your birthdate to view 18+ wallpapers.
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-[10px] bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              Date of Birth
            </label>
            <div className="grid grid-cols-3 gap-2">
              {/* Day */}
              <div>
                <span className="text-[10px] text-slate-400 block font-mono mb-1">Day</span>
                <select
                  value={day}
                  onChange={(e) => setDay(Number(e.target.value))}
                  className="vault-input w-full px-2.5 py-2 text-xs"
                >
                  {days.map((d) => (
                    <option key={d} value={d} className="bg-[#070B14] text-white">
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              {/* Month */}
              <div>
                <span className="text-[10px] text-slate-400 block font-mono mb-1">Month</span>
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="vault-input w-full px-2.5 py-2 text-xs"
                >
                  {months.map((m, idx) => (
                    <option key={idx + 1} value={idx + 1} className="bg-[#070B14] text-white">
                      {m.slice(0, 3)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Year */}
              <div>
                <span className="text-[10px] text-slate-400 block font-mono mb-1">Year</span>
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="vault-input w-full px-2.5 py-2 text-xs"
                >
                  {years.map((y) => (
                    <option key={y} value={y} className="bg-[#070B14] text-white">
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="pt-1 flex items-center justify-between text-xs text-slate-400">
            <button
              type="button"
              onClick={() => {
                setIsAgeModalOpen(false);
                setIsRulesModalOpen(true);
              }}
              className="text-[#409CFF] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Read the Rules</span>
            </button>
            <span className="text-[11px] font-mono">18+ strictly required</span>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => setIsAgeModalOpen(false)}
              className="vault-btn !h-8.5 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="vault-btn-primary !h-8.5 text-xs"
            >
              Confirm
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
