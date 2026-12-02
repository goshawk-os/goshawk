import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { StudioThemeTokens } from './themeTokens';

export interface MenuActionItem {
  type?: 'item';
  id: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  checked?: boolean;
  danger?: boolean;
  onSelect?: () => void;
  submenu?: MenuEntry[];
}

export interface MenuSeparator {
  type: 'separator';
  id: string;
}

export type MenuEntry = MenuActionItem | MenuSeparator;

export interface TopLevelMenu {
  id: string;
  label: string;
  items: MenuEntry[];
}

interface EditorMenuBarProps {
  menus: TopLevelMenu[];
  T: StudioThemeTokens;
  docTitle?: string;
  docDimensions?: string;
  activeSelectionLabel?: string | null;
}

export const EditorMenuBar: React.FC<EditorMenuBarProps> = ({
  menus,
  T,
  docTitle,
  docDimensions,
  activeSelectionLabel,
}) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [openSubmenuId, setOpenSubmenuId] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const onMouseDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
        setOpenSubmenuId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
        setOpenSubmenuId(null);
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenuId]);

  const dropdownSurface =
    T.mode === 'dark'
      ? 'bg-[#0E172A] border-white/15 text-slate-100 shadow-[0_14px_36px_rgba(0,0,0,0.6)]'
      : T.mode === 'passive'
      ? 'bg-[#E4EEFB] border-[#8AA2CB] text-[#13203A] shadow-[0_14px_32px_rgba(19,32,58,0.22)]'
      : 'bg-white border-slate-300 text-slate-900 shadow-[0_14px_32px_rgba(15,23,42,0.16)]';

  const itemHoverClass =
    T.mode === 'dark'
      ? 'hover:bg-[#0A84FF] hover:text-white'
      : T.mode === 'passive'
      ? 'hover:bg-[#2563EB] hover:text-white'
      : 'hover:bg-[#0066CC] hover:text-white';

  const sepClass =
    T.mode === 'dark'
      ? 'bg-white/10'
      : T.mode === 'passive'
      ? 'bg-[#9BB0D4]/70'
      : 'bg-slate-200';

  const topBtnActive =
    T.mode === 'dark'
      ? 'bg-[#0A84FF] text-white'
      : T.mode === 'passive'
      ? 'bg-[#2563EB] text-white'
      : 'bg-[#0066CC] text-white';

  const topBtnIdle =
    T.mode === 'dark'
      ? 'text-slate-200 hover:bg-white/10 hover:text-white'
      : T.mode === 'passive'
      ? 'text-[#1B2C4D] hover:bg-[#BFD0EA] hover:text-[#0F172A]'
      : 'text-slate-700 hover:bg-slate-200/80 hover:text-slate-950';

  const renderMenuItem = (entry: MenuEntry, menuIdx: number, isInSubmenu = false) => {
    if (entry.type === 'separator') {
      return <div key={entry.id} className={`h-px my-1 mx-1.5 ${sepClass}`} />;
    }

    const hasSubmenu = Boolean(entry.submenu && entry.submenu.length > 0);
    const isSubOpen = hasSubmenu && openSubmenuId === entry.id;
    // Flip flyout left for right-side menus (View / Window) so they never overflow the window edge
    const flipLeft = menuIdx >= menus.length - 2;

    return (
      <div
        key={entry.id}
        className="relative"
        onMouseEnter={() => {
          if (!isInSubmenu) {
            setOpenSubmenuId(hasSubmenu ? entry.id : null);
          }
        }}
      >
        <button
          type="button"
          disabled={entry.disabled}
          onClick={() => {
            if (entry.disabled) return;
            if (hasSubmenu) {
              setOpenSubmenuId((prev) => (prev === entry.id ? null : entry.id));
              return;
            }
            entry.onSelect?.();
            setOpenMenuId(null);
            setOpenSubmenuId(null);
          }}
          className={`group w-full h-7 px-2.5 rounded-[5px] text-[11.5px] font-medium flex items-center justify-between gap-4 transition-colors text-left cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            entry.disabled
              ? ''
              : entry.danger
              ? 'text-rose-500 hover:bg-rose-500 hover:text-white'
              : isSubOpen
              ? topBtnActive
              : itemHoverClass
          }`}
        >
          <span className="flex items-center gap-2 min-w-0 truncate">
            <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
              {entry.checked && <Check className="w-3 h-3" />}
            </span>
            <span className="truncate">{entry.label}</span>
          </span>
          <span className="flex items-center gap-1.5 shrink-0">
            {entry.shortcut && (
              <span className="text-[10px] font-mono opacity-60 group-hover:opacity-90">
                {entry.shortcut}
              </span>
            )}
            {hasSubmenu && <ChevronRight className="w-3 h-3 opacity-70" />}
          </span>
        </button>

        {hasSubmenu && isSubOpen && entry.submenu && (
          <div
            className={`absolute top-[-4px] ${
              flipLeft ? 'right-full mr-1' : 'left-full ml-1'
            } min-w-[210px] rounded-[8px] border p-1 z-[110] ${dropdownSurface}`}
          >
            {entry.submenu.map((sub) => renderMenuItem(sub, menuIdx, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      ref={barRef}
      role="menubar"
      aria-label="MyDesktop Studio Editor Menu Bar"
      className={`relative z-[90] h-7.5 w-full border-b px-2 flex items-center justify-between gap-2 shrink-0 select-none ${T.bar}`}
    >
      {/* Left: Classic PhotoCraft Top-Level Menus */}
      <div className="flex items-center gap-0.5">
        {menus.map((menu, menuIdx) => {
          const isOpen = openMenuId === menu.id;
          return (
            <div key={menu.id} className="relative">
              <button
                type="button"
                role="menuitem"
                aria-haspopup="true"
                aria-expanded={isOpen}
                onClick={() => {
                  setOpenMenuId((prev) => (prev === menu.id ? null : menu.id));
                  setOpenSubmenuId(null);
                }}
                onMouseEnter={() => {
                  if (openMenuId && openMenuId !== menu.id) {
                    setOpenMenuId(menu.id);
                    setOpenSubmenuId(null);
                  }
                }}
                className={`h-6 px-2.5 rounded-[5px] text-[11.5px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer whitespace-nowrap ${
                  isOpen ? topBtnActive : topBtnIdle
                }`}
              >
                {menu.label}
              </button>

              {isOpen && (
                <div
                  role="menu"
                  className={`absolute left-0 top-full mt-1 min-w-[235px] rounded-[8px] border p-1 z-[105] ${dropdownSurface}`}
                >
                  {menu.items.map((item) => renderMenuItem(item, menuIdx, false))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Right: Subtle Document Context Summary */}
      <div className={`hidden lg:flex items-center gap-2.5 text-[11px] pr-1 truncate ${T.textMuted}`}>
        {activeSelectionLabel && (
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#0A84FF]/15 text-[#0A84FF] font-semibold">
            {activeSelectionLabel}
          </span>
        )}
        {docTitle && <span className="truncate max-w-[220px] font-medium">{docTitle}</span>}
        {docDimensions && (
          <span className="font-mono tabular-nums opacity-80 shrink-0">{docDimensions}</span>
        )}
      </div>
    </div>
  );
};
