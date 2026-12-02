export type StudioThemeMode = 'dark' | 'passive' | 'light';

export interface StudioThemeTokens {
  mode: StudioThemeMode;
  shell: string;
  bar: string;
  subBar: string;
  dock: string;
  panel: string;
  card: string;
  viewport: string;
  border: string;
  divider: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  btnGhost: string;
  btnSecondary: string;
  btnActive: string;
  btnPrimary: string;
  input: string;
  tabContainer: string;
  tabActive: string;
  tabInactive: string;
  layerActive: string;
  layerRow: string;
  modalOverlay: string;
  modalPanel: string;
  brandBadge: string;
  kbd: string;
}

export function getStudioTokens(theme: StudioThemeMode): StudioThemeTokens {
  if (theme === 'passive') {
    return {
      mode: 'passive',
      shell: 'bg-gradient-to-br from-[#D5E3F8] via-[#DCE1F8] to-[#CBE8F0] text-[#13203A]',
      bar: 'bg-gradient-to-r from-[#D5E3F8] via-[#DCE1F8] to-[#CBE8F0] border-[#8FA6CF] text-[#13203A]',
      subBar: 'bg-[#CBD9EE]/95 border-[#8FA6CF] text-[#13203A]',
      dock: 'bg-[#D4E0F2] border-[#96ACD0]',
      panel: 'bg-[#D4E0F2] border-[#96ACD0] text-[#13203A]',
      card: 'bg-[#E1EBF9] border-[#96ACD0]',
      viewport: 'bg-[#AEBFD8]',
      border: 'border-[#96ACD0]',
      divider: 'bg-[#96ACD0]',
      textPrimary: 'text-[#13203A]',
      textSecondary: 'text-[#283B5E]',
      textMuted: 'text-[#42587D]',
      btnGhost: 'text-[#24375A] hover:bg-[#C1D2EB] hover:text-[#0F172A]',
      btnSecondary: 'bg-[#E1EBF9] hover:bg-[#EDF3FC] border-[#8FA6CB] text-[#13203A]',
      btnActive: 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white border-[#4338CA] shadow-sm',
      btnPrimary: 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] hover:from-[#1D4ED8] hover:to-[#4338CA] text-white border-[#4338CA] shadow-sm',
      input: 'bg-[#EDF3FC] border-[#8FA6CB] text-[#13203A] placeholder:text-[#5B7094] focus:border-[#2563EB]',
      tabContainer: 'bg-[#C2D2EA] border-[#96ACD0]',
      tabActive: 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-xs',
      tabInactive: 'text-[#283B5E] hover:text-[#0F172A]',
      layerActive: 'bg-[#C4D6F5] border-[#3B82F6] text-[#0F172A]',
      layerRow: 'bg-[#DFE9F8]/80 hover:bg-[#D0DFF5] border-[#A3B7D6] text-[#13203A]',
      modalOverlay: 'bg-[#0F172A]/45 backdrop-blur-sm',
      modalPanel: 'bg-[#DCE7F7] border-[#8FA6CB] text-[#13203A] shadow-2xl',
      brandBadge: 'bg-white border border-black/10 shadow-xs shadow-black/15',
      kbd: 'bg-[#E8F0FC] border-[#8FA6CB] text-[#13203A]',
    };
  }

  if (theme === 'light') {
    return {
      mode: 'light',
      shell: 'bg-[#F8FAFC] text-slate-900',
      bar: 'bg-[#F8FAFC] border-slate-300 text-slate-900',
      subBar: 'bg-white border-slate-300 text-slate-800',
      dock: 'bg-white border-slate-200',
      panel: 'bg-white border-slate-200 text-slate-900',
      card: 'bg-[#F8FAFC] border-slate-200',
      viewport: 'bg-[#DFE5ED]',
      border: 'border-slate-200',
      divider: 'bg-slate-200',
      textPrimary: 'text-slate-900',
      textSecondary: 'text-slate-700',
      textMuted: 'text-slate-500',
      btnGhost: 'text-slate-700 hover:bg-slate-100 hover:text-slate-950',
      btnSecondary: 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-800',
      btnActive: 'bg-[#0066CC] text-white border-[#0052A3] shadow-sm',
      btnPrimary: 'bg-[#0066CC] hover:bg-[#0052A3] text-white border-[#0052A3] shadow-sm',
      input: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0066CC]',
      tabContainer: 'bg-slate-100 border-slate-200',
      tabActive: 'bg-[#0066CC] text-white shadow-xs',
      tabInactive: 'text-slate-600 hover:text-slate-900',
      layerActive: 'bg-blue-50 border-[#0066CC] text-slate-900',
      layerRow: 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800',
      modalOverlay: 'bg-slate-900/40 backdrop-blur-sm',
      modalPanel: 'bg-white border-slate-200 text-slate-900 shadow-2xl',
      brandBadge: 'bg-white border border-black/10 shadow-xs shadow-black/15',
      kbd: 'bg-slate-100 border-slate-300 text-slate-800',
    };
  }

  return {
    mode: 'dark',
    shell: 'bg-gradient-to-br from-[#0B1427] via-[#080F1E] to-[#060B16] text-slate-100',
    bar: 'bg-gradient-to-r from-[#0B1427]/95 via-[#080F1E]/95 to-[#060B16]/95 border-white/15 text-slate-100',
    subBar: 'bg-[#0B1325]/95 border-white/10 text-slate-200',
    dock: 'bg-[#0C1220] border-white/10',
    panel: 'bg-[#0C1220] border-white/10 text-slate-100',
    card: 'bg-[#131D33] border-white/10',
    viewport: 'bg-[#050811]',
    border: 'border-white/10',
    divider: 'bg-white/10',
    textPrimary: 'text-slate-100',
    textSecondary: 'text-slate-300',
    textMuted: 'text-slate-400',
    btnGhost: 'text-slate-300 hover:bg-white/10 hover:text-white',
    btnSecondary: 'bg-[#162138] hover:bg-[#1E2C49] border-white/15 text-slate-100',
    btnActive: 'bg-[#0A84FF] text-white border-[#409CFF] shadow-sm',
    btnPrimary: 'bg-[#0A84FF] hover:bg-[#0070E0] text-white border-[#409CFF] shadow-sm',
    input: 'bg-[#070B14] border-white/15 text-slate-100 placeholder:text-slate-500 focus:border-[#0A84FF]',
    tabContainer: 'bg-[#070B14] border-white/10',
    tabActive: 'bg-[#0A84FF] text-white shadow-xs',
    tabInactive: 'text-slate-400 hover:text-white',
    layerActive: 'bg-[#0A84FF]/20 border-[#409CFF] text-white',
    layerRow: 'bg-[#131D33]/80 hover:bg-[#1A2742] border-white/10 text-slate-200',
    modalOverlay: 'bg-black/70 backdrop-blur-sm',
    modalPanel: 'bg-[#0E1628] border-white/15 text-slate-100 shadow-2xl',
    brandBadge: 'bg-white border border-black/10 shadow-xs shadow-black/25',
    kbd: 'bg-white/10 border-white/15 text-slate-200',
  };
}
