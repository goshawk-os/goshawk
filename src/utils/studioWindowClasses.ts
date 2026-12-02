/**
 * Shared rounded-corner window container classes matching the homepage studio banner
 * across Dark, Passive, and Light themes so all image editing tools sit harmoniously
 * between the site header and footer with the site background visible around them.
 */
export function getStudioBannerWindowClass(theme: string): string {
  const base =
    'w-full h-[calc(100vh-196px)] min-h-[580px] rounded-[14px] border relative overflow-hidden flex flex-col backdrop-blur-md transition-colors';

  if (theme === 'light') {
    return `${base} bg-[#F8FAFC] border-slate-300 shadow-xs text-[#1E293B]`;
  }

  if (theme === 'passive') {
    return `${base} bg-gradient-to-br from-[#D5E3F8] via-[#DCE1F8] to-[#CBE8F0] border-[#8FA6CF] shadow-md text-[#13203A]`;
  }

  return `${base} dark-immersion-scope bg-gradient-to-br from-[#0B1427]/90 via-[#080F1E]/95 to-[#060B16]/95 border-white/15 shadow-xl text-[#F5F5F7]`;
}

export function getStudioBannerHeaderClass(theme: string): string {
  if (theme === 'light') {
    return 'bg-[#F8FAFC] border-slate-300 text-slate-900 shadow-xs';
  }
  if (theme === 'passive') {
    return 'bg-gradient-to-r from-[#D5E3F8] via-[#DCE1F8] to-[#CBE8F0] border-[#8FA6CF] text-[#13203A] shadow-xs';
  }
  return 'bg-gradient-to-r from-[#0B1427]/95 via-[#080F1E]/95 to-[#060B16]/95 border-white/15 text-white';
}
