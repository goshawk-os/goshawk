import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { Wallpaper, AiStylePreset, AiCharacter } from '../types';
import {
  Sparkles,
  X,
  Wand2,
  Monitor,
  Smartphone,
  Maximize2,
  Crop,
  Layers,
  Download,
  Key,
  ChevronDown,
  ChevronUp,
  Loader2,
  Palette,
  CheckCircle2,
  Eye,
  Sliders,
  Info,
  Zap,
  CreditCard,
  Wrench,
  Lock,
  User,
  Users,
  Shirt,
  Plus,
  Tag,
  Trash2,
  Edit2,
  Check,
  RefreshCw,
  Search,
  Image as ImageIcon,
  Clock,
  ArrowUpRight,
  Globe,
  ArrowUp,
  Infinity as InfinityIcon,
  Car,
  PawPrint,
  Mountain,
  Rocket,
  Cpu,
  Upload,
  AtSign,
  LayoutGrid,
} from 'lucide-react';
import { UnderMaintenancePage } from './UnderMaintenancePage';
import { registerPreviewBlobUrl, resolveWallpaperImageUrl, saveWallpaperToDB } from '../utils/dbStorage';
import { upscaleWallpaper } from '../utils/imageUpscaler';
import { getAuthHeaders } from '../utils/authHeaders';
import { getStudioBannerWindowClass } from '../utils/studioWindowClasses';

interface StyleOption {
  id: AiStylePreset;
  name: string;
  badge: string;
  description: string;
  iconBg: string;
}

const STYLE_OPTIONS: StyleOption[] = [
  {
    id: 'photorealistic',
    name: 'Photorealistic',
    badge: '8K Camera',
    description: 'Crisp Sony A7R optics, natural ambient daylight, fine textures',
    iconBg: 'from-blue-600 to-indigo-800',
  },
  {
    id: 'oled',
    name: 'OLED Pure Black',
    badge: 'Infinite Contrast',
    description: 'Pitch-black #000000 canvas with glowing bioluminescent highlights',
    iconBg: 'from-amber-600 to-purple-900',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk Neon',
    badge: 'Volumetric',
    description: 'Reflective wet asphalt, futuristic holographic billboards, neon rain',
    iconBg: 'from-cyan-500 to-fuchsia-600',
  },
  {
    id: 'minimalist',
    name: 'Minimalist Clean',
    badge: 'Low Noise',
    description: 'Serene Scandinavian geometry, uncluttered space for desktop icons',
    iconBg: 'from-emerald-600 to-teal-800',
  },
  {
    id: 'anime',
    name: 'Anime & Painterly',
    badge: 'Shinkai Clouds',
    description: 'Breathtaking painterly skies, radiant horizons, vibrant scenery',
    iconBg: 'from-pink-500 to-rose-600',
  },
  {
    id: 'octane_3d',
    name: '3D Octane Render',
    badge: 'Raytraced',
    description: 'Subsurface scattering, polished titanium, refractive studio glass',
    iconBg: 'from-violet-600 to-purple-800',
  },
  {
    id: 'synthwave',
    name: 'Synthwave 80s',
    badge: 'Retrowave',
    description: 'Wireframe grid horizon, chrome reflections, sunset purple gradient',
    iconBg: 'from-fuchsia-600 to-amber-600',
  },
  {
    id: 'scifi',
    name: 'Sci-Fi Space',
    badge: 'Orbital',
    description: 'Deep cosmic nebulas, planetary ring systems, megastructures',
    iconBg: 'from-sky-600 to-indigo-900',
  },
];

const PROMPT_SUGGESTIONS = [
  'Bioluminescent crystal cavern reflecting on subterranean mirror pool',
  'Tokyo Shinjuku alleyway in rainy midnight with glowing neon signage',
  'Minimalist titanium monolith rising from misty alpine lake',
  'Cosmic aurora borealis swirling over rugged Scandinavian fjords',
  'Japanese zen garden with cherry blossom petals and mossy stone lanterns',
  'Retrowave Lamborghini Countach driving toward digital synthwave sunset',
  'Ethereal floating islands with waterfalls descending into celestial clouds',
];

const QUICK_CLOTHING_PRESETS = [
  { label: 'Cyber Trenchcoat', prompt: 'wearing a glowing black cyber-trenchcoat with neon cyan trim' },
  { label: 'Cozy Wool Sweater', prompt: 'wearing an oversized warm chunky knit wool sweater and jeans' },
  { label: 'Formal Evening Gown', prompt: 'in a breathtaking midnight-blue silk evening ballgown' },
  { label: 'Tactical Spacesuit', prompt: 'in a sleek orbital EVA astronaut suit with reflective gold visor' },
  { label: 'Samurai Kimono', prompt: 'in a traditional black and crimson embroidered silk haori kimono' },
  { label: 'Leather Jacket', prompt: 'wearing a distressed vintage motorcycle leather jacket with silver zips' },
  { label: 'Stealth Combat Armor', prompt: 'in lightweight matte-carbon stealth combat armor' },
  { label: 'Summer Beachwear', prompt: 'in relaxed casual linen resort summer wear with tinted sunglasses' },
];

const QUICK_AMEND_PRESETS = [
  { label: 'Golden Hour Sunset', prompt: 'Change the lighting to warm golden hour sunset with glowing rim light' },
  { label: 'Night Neon Rain', prompt: 'Transform the scene into rainy midnight with glowing neon reflections' },
  { label: 'Pure OLED Black', prompt: 'Make the background pure pitch-black #000000 with crisp OLED contrast' },
  { label: 'Change Outfit', prompt: 'Change the outfit to a sleek dark fitted leather jacket' },
  { label: 'Cinematic Depth', prompt: 'Add shallow depth-of-field bokeh and soft atmospheric mist' },
  { label: 'Boost Vibrancy', prompt: 'Enhance color vibrancy, dramatic lighting contrast, and fine texture detail' },
];

const APPEARANCE_TRAIT_TAGS = [
  'Piercing Violet Eyes',
  'Silver Bob Hair',
  'Raven Messy Hair',
  'Amber Hazel Eyes',
  'Emerald Green Eyes',
  'Porcelain Fair Skin',
  'Sun-kissed Golden Skin',
  'Subtle Cybernetic Freckles',
  'Defined Sharp Jawline',
  'Faint Brow Scar',
  'Neat Light Stubble',
  'Slender Athletic Build',
  'Tall Broad Physique',
  'Twin Neon Braids',
];

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
];

interface QuotaState {
  remaining: number;
  max: number;
  resetInHours: number;
  hasServerKey: boolean;
  isMember: boolean;
  isAdmin: boolean;
  credits?: number;
  needCredits?: boolean;
}

export interface AiWallpaperStudioModalProps {
  embedded?: boolean;
  embeddedWallpaper?: Wallpaper | null;
  embeddedCanvasRevision?: number;
  isCanvasEdited?: boolean;
  returnedUpscaledAiWp?: Wallpaper | null;
  onConsumeReturnedUpscaled?: () => void;
  onActiveAiWallpaperChange?: (wp: Wallpaper | null) => void;
  onSendToEditor?: (imageUrl: string, title: string, mode: 'replace' | 'layer') => void;
  onSwitchWorkspace?: (tab: 'editor' | 'upscaler' | 'simulator' | 'multiscreen', wp?: Wallpaper) => void;
}

export const AiWallpaperStudioModal: React.FC<AiWallpaperStudioModalProps> = ({
  embedded = false,
  embeddedWallpaper = null,
  embeddedCanvasRevision = 0,
  isCanvasEdited = false,
  returnedUpscaledAiWp = null,
  onConsumeReturnedUpscaled,
  onActiveAiWallpaperChange,
  onSendToEditor,
  onSwitchWorkspace,
}) => {
  const {
    isAiStudioOpen,
    setIsAiStudioOpen,
    isCreditModalOpen,
    setIsCreditModalOpen,
    updateUserCredits,
    setMockupWallpaper,
    setCropperWallpaper,
    openMultiDisplaySplitter,
    setSelectedWallpaper,
    wallpapers,
    showToast,
    currentUser,
    maintenanceSettings,
    isSectionUnderMaintenance,
    adminBypassSections,
    toggleAdminBypass,
    setIsAuthModalOpen,
    setAuthModalTab,
    updateWallpaper,
    deleteWallpaper,
    openUpscaler,
    aiCategoriesTree,
    theme,
  } = useApp();

  const [prompt, setPrompt] = useState(() => {
    try {
      const draft = localStorage.getItem('mywp_draft_ai_prompt');
      if (draft) {
        localStorage.removeItem('mywp_draft_ai_prompt');
        return draft;
      }
    } catch {}
    return '';
  });
  const [stylePreset, setStylePreset] = useState<AiStylePreset>('photorealistic');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '21:9' | '9:16' | '1:1'>('16:9');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customApiKey, setCustomApiKey] = useState('');
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);

  // Prompt enhancement variations
  const [enhancedVariations, setEnhancedVariations] = useState<
    Array<{ style: string; prompt: string; headline: string }>
  >([]);
  const [isEnhancing, setIsEnhancing] = useState(false);

  // Generation & Amendment status
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedWallpaper, setGeneratedWallpaper] = useState<Wallpaper | null>(
    () => returnedUpscaledAiWp || null
  );
  const [isViewingActiveCanvas, setIsViewingActiveCanvas] = useState(false);
  const lastSyncedCanvasKeyRef = useRef<string>(
    returnedUpscaledAiWp && embeddedWallpaper
      ? `${embeddedWallpaper.id}|${isCanvasEdited ? embeddedCanvasRevision : 'orig'}`
      : ''
  );
  const [generationTipIndex, setGenerationTipIndex] = useState(0);
  const [isAmendOpen, setIsAmendOpen] = useState(false);
  const [amendPrompt, setAmendPrompt] = useState('');
  const [isAmending, setIsAmending] = useState(false);
  const [amendMentionQuery, setAmendMentionQuery] = useState<string | null>(null);
  const [amendMentionRange, setAmendMentionRange] = useState<{ start: number; end: number } | null>(null);
  const [amendMentionHighlightIndex, setAmendMentionHighlightIndex] = useState(0);
  const amendTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const amendPanelRef = useRef<HTMLDivElement | null>(null);

  // Auto 4K Upscale Pipeline
  const [autoUpscale4k, setAutoUpscale4k] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem('mywp_ai_auto_upscale_4k');
      return stored !== null ? stored === 'true' : true; // Default ON
    } catch {
      return true;
    }
  });
  const [upscaleStage, setUpscaleStage] = useState<'idle' | 'generating' | 'upscaling'>('idle');
  const [upscaleProgress, setUpscaleProgress] = useState<number>(0);
  const [upscaleStageText, setUpscaleStageText] = useState<string>('');

  // Quota status
  const [quota, setQuota] = useState<QuotaState | null>(null);

  const tips = [
    'Engineers crisp 8K UHD edge-to-edge desktop compositions...',
    'Balancing contrast so Windows 11 & macOS icons remain 100% legible...',
    'Synthesizing authentic textures and light-diffusion passes...',
    'Writing high-resolution binary buffer to server storage (/uploads/)...',
    'Extracting color harmonic chords and OLED true-black percentages...',
  ];

  // Rotate tips while generating or amending
  useEffect(() => {
    if (!isGenerating && !isAmending) return;
    const interval = setInterval(() => {
      setGenerationTipIndex((prev) => (prev + 1) % tips.length);
    }, 2800);
    return () => clearInterval(interval);
  }, [isGenerating, isAmending]);

  // Fetch quota on open
  useEffect(() => {
    if (!embedded && !isAiStudioOpen) return;
    const token = localStorage.getItem('mywp_token');
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    fetch('/api/ai/quota', { headers })
      .then((r) => r.json())
      .then((data) => {
        setQuota(data);
        if (data.credits !== undefined) updateUserCredits(data.credits);
      })
      .catch(() => {});
  }, [embedded, isAiStudioOpen]);

  // AI Characters & Persona Consistency State
  const [characters, setCharacters] = useState<AiCharacter[]>([]);
  const [deletedCharacterIds, setDeletedCharacterIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('mywp_ai_deleted_character_ids');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [isLoadingCharacters, setIsLoadingCharacters] = useState(false);
  const [selectedCharacterIds, setSelectedCharacterIds] = useState<string[]>([]);
  const [isCharGalleryGridView, setIsCharGalleryGridView] = useState(false);
  const [confirmDeleteCharId, setConfirmDeleteCharId] = useState<string | null>(null);
  const [clothingPrompt, setClothingPrompt] = useState('');
  const [isCharacterModalOpen, setIsCharacterModalOpen] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<AiCharacter | null>(null);
  const [isGeneratingPortrait, setIsGeneratingPortrait] = useState(false);
  const [isSavingCharacter, setIsSavingCharacter] = useState(false);
  const [portraitRefinementPrompt, setPortraitRefinementPrompt] = useState('');
  const [workshopPreviewDataUrl, setWorkshopPreviewDataUrl] = useState<string>('');
  const portraitFileInputRef = useRef<HTMLInputElement | null>(null);
  const promptTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // @Mention Autocomplete State for Prompt Textarea
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionRange, setMentionRange] = useState<{ start: number; end: number } | null>(null);
  const [mentionHighlightIndex, setMentionHighlightIndex] = useState(0);

  const [characterForm, setCharacterForm] = useState({
    name: '',
    tag: '',
    gender_or_type: 'Female',
    appearance: '',
    default_outfit: '',
    art_style: 'photorealistic' as AiStylePreset,
    avatar_url: '',
    avatar_thumb: '',
    avatar_history: [] as string[],
  });

  const resolveCharacterAvatarSrc = useCallback((charOrUrl?: AiCharacter | string | null, fallbackThumb?: string): string => {
    const fallbackDefault = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80';
    if (!charOrUrl) return fallbackThumb || fallbackDefault;
    if (typeof charOrUrl === 'string') {
      const resolved = resolveWallpaperImageUrl(charOrUrl);
      return resolved || fallbackThumb || charOrUrl || fallbackDefault;
    }
    const rawUrl = charOrUrl.avatar_url || '';
    const resolved = rawUrl ? resolveWallpaperImageUrl(rawUrl) : '';
    return resolved || rawUrl || charOrUrl.avatar_thumb || fallbackDefault;
  }, []);

  // Create compact 128x128 JPEG data URI (~10KB) so character portraits persist across cloud/sessions
  const generateCompactAvatarThumb = useCallback((imgSrc: string): Promise<string> => {
    return new Promise((resolve) => {
      if (!imgSrc) return resolve('');
      try {
        const img = new Image();
        if (!imgSrc.startsWith('data:')) {
          img.crossOrigin = 'anonymous';
        }
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            const size = 128;
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve('');
            const minSide = Math.min(img.naturalWidth || size, img.naturalHeight || size);
            const sx = ((img.naturalWidth || size) - minSide) / 2;
            const sy = ((img.naturalHeight || size) - minSide) / 2;
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
            const thumb = canvas.toDataURL('image/jpeg', 0.74);
            resolve(thumb.length <= 42000 ? thumb : '');
          } catch {
            resolve('');
          }
        };
        img.onerror = () => resolve('');
        img.src = imgSrc;
      } catch {
        resolve('');
      }
    });
  }, []);

  // Merge character lists from SQLite and localStorage without ever losing custom characters
  const mergeCharacterLibraries = useCallback(
    (lists: AiCharacter[][], deletedIdsList: string[]): AiCharacter[] => {
      const delSet = new Set(deletedIdsList);
      const map = new Map<string, AiCharacter>();

      for (const list of lists) {
        if (!Array.isArray(list)) continue;
        for (const item of list) {
          if (!item || !item.id || !item.name || delSet.has(item.id)) continue;
          const prev = map.get(item.id);
          if (!prev) {
            const hist = Array.isArray(item.avatar_history) ? [...item.avatar_history] : [];
            if (item.avatar_url && !hist.includes(item.avatar_url)) hist.unshift(item.avatar_url);
            map.set(item.id, { ...item, avatar_history: hist.slice(0, 12) });
          } else {
            const prevTime = new Date(prev.updated_at || prev.created_at || 0).getTime();
            const nextTime = new Date(item.updated_at || item.created_at || 0).getTime();
            const newer = nextTime >= prevTime ? item : prev;
            const older = nextTime >= prevTime ? prev : item;
            const combinedHistory = Array.from(
              new Set([
                ...(newer.avatar_url ? [newer.avatar_url] : []),
                ...(Array.isArray(newer.avatar_history) ? newer.avatar_history : []),
                ...(Array.isArray(older.avatar_history) ? older.avatar_history : []),
                ...(older.avatar_url ? [older.avatar_url] : []),
              ])
            ).filter(Boolean).slice(0, 12);

            map.set(item.id, {
              ...older,
              ...newer,
              avatar_url: newer.avatar_url || older.avatar_url || '',
              avatar_thumb: newer.avatar_thumb || older.avatar_thumb || '',
              avatar_history: combinedHistory,
            });
          }
        }
      }

      return Array.from(map.values()).sort((a, b) => {
        const aGlobal = a.user_id === 'global' ? 1 : 0;
        const bGlobal = b.user_id === 'global' ? 1 : 0;
        if (aGlobal !== bGlobal) return aGlobal - bGlobal;
        const tA = new Date(a.updated_at || a.created_at || 0).getTime();
        const tB = new Date(b.updated_at || b.created_at || 0).getTime();
        return tB - tA;
      });
    },
    []
  );

  const persistCharactersEverywhere = useCallback(
    (nextChars: AiCharacter[], nextDeletedIds: string[]) => {
      try {
        localStorage.setItem('mywp_ai_characters_cache', JSON.stringify(nextChars));
        localStorage.setItem('mywp_ai_deleted_character_ids', JSON.stringify(nextDeletedIds));
      } catch {}
      const customOnly = nextChars.filter((c) => c.user_id !== 'global');
      if (customOnly.length > 0 || nextDeletedIds.length > 0) {
        fetch('/api/ai/characters/sync', {
          method: 'POST',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            userId: currentUser?.id || 'guest',
            characters: customOnly,
            deletedIds: nextDeletedIds,
          }),
        }).catch(() => {});
      }
    },
    [currentUser?.id]
  );

  // Fetch & Sync Characters from Server SQLite + localStorage
  const fetchCharacters = useCallback(async () => {
    let localChars: AiCharacter[] = [];
    let localDeleted: string[] = [];
    try {
      const rawCache = localStorage.getItem('mywp_ai_characters_cache');
      if (rawCache) localChars = JSON.parse(rawCache);
      const rawDel = localStorage.getItem('mywp_ai_deleted_character_ids');
      if (rawDel) localDeleted = JSON.parse(rawDel);
    } catch {}

    try {
      setIsLoadingCharacters(true);
      const token = localStorage.getItem('mywp_token');
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const userQuery = currentUser?.id ? `?userId=${encodeURIComponent(currentUser.id)}` : '';
      const resp = await fetch(`/api/ai/characters${userQuery}`, { headers });
      if (resp.ok) {
        const data = await resp.json();
        const serverChars: AiCharacter[] = Array.isArray(data.characters) ? data.characters : [];
        const serverDeleted: string[] = Array.isArray(data.deletedIds) ? data.deletedIds : [];
        const combinedDeleted = Array.from(new Set([...localDeleted, ...serverDeleted]));
        const merged = mergeCharacterLibraries([serverChars, localChars], combinedDeleted);

        setDeletedCharacterIds(combinedDeleted);
        setCharacters(merged);
        try {
          localStorage.setItem('mywp_ai_characters_cache', JSON.stringify(merged));
          localStorage.setItem('mywp_ai_deleted_character_ids', JSON.stringify(combinedDeleted));
        } catch {}

        // If local cache had custom characters missing on the server, push them to SQLite
        const serverIds = new Set(serverChars.map((c) => c.id));
        const unsyncedCustom = merged.filter((c) => c.user_id !== 'global' && !serverIds.has(c.id));
        if (unsyncedCustom.length > 0) {
          fetch('/api/ai/characters/sync', {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: currentUser?.id || 'guest',
              characters: unsyncedCustom,
              deletedIds: combinedDeleted,
            }),
          }).catch(() => {});
        }
        return;
      }

      if (localChars.length > 0) {
        setCharacters(mergeCharacterLibraries([localChars], localDeleted));
      }
    } catch {
      if (localChars.length > 0) {
        setCharacters(mergeCharacterLibraries([localChars], localDeleted));
      }
    } finally {
      setIsLoadingCharacters(false);
    }
  }, [currentUser?.id, mergeCharacterLibraries]);

  useEffect(() => {
    if (embedded || isAiStudioOpen) {
      fetchCharacters();
    }
  }, [embedded, isAiStudioOpen, fetchCharacters]);

  // Smart client-side @Tag / @FirstName / FullName detection
  const doesPromptMentionCharacter = useCallback((char: AiCharacter, text: string): boolean => {
    if (!char || !text) return false;
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const cleanName = (char.name || '').trim();
    const rawTag = (char.tag || '').trim().replace(/^@+/, '');
    const firstName = cleanName.split(/\s+/)[0] || '';
    const collapsed = cleanName.replace(/[^a-zA-Z0-9]/g, '');
    const underscored = cleanName.replace(/\s+/g, '_');

    const handles = Array.from(new Set([rawTag, firstName, collapsed, underscored].filter((h) => h.length >= 2)));
    for (const h of handles) {
      if (new RegExp(`@${esc(h)}(?![a-zA-Z0-9_])`, 'i').test(text)) return true;
    }
    if (cleanName.length >= 3 && new RegExp(`\\b${esc(cleanName)}\\b`, 'i').test(text)) {
      return true;
    }
    return false;
  }, []);

  // Characters detected via @mention in prompt + manually selected cards
  const promptMentionedCharacters = characters.filter((c) => doesPromptMentionCharacter(c, prompt));
  const effectiveActiveCharacters = Array.from(
    new Map(
      [
        ...selectedCharacterIds
          .map((id) => characters.find((c) => c.id === id))
          .filter((c): c is AiCharacter => Boolean(c)),
        ...promptMentionedCharacters,
      ].map((c) => [c.id, c])
    ).values()
  ).slice(0, 3);

  const activeCharacter = effectiveActiveCharacters[0] || null;

  // Filtered characters for @mention autocomplete dropdown
  const mentionSuggestions = mentionQuery !== null
    ? characters.filter((c) => {
        if (!mentionQuery) return true;
        const q = mentionQuery.toLowerCase();
        const tagClean = (c.tag || '').replace(/^@+/, '').toLowerCase();
        return (
          tagClean.includes(q) ||
          c.name.toLowerCase().includes(q) ||
          (c.gender_or_type || '').toLowerCase().includes(q)
        );
      })
    : [];

  const handlePromptChangeWithMentions = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const cursorPos = e.target.selectionStart ?? val.length;
    setPrompt(val);

    // Check if user is actively typing an @mention right before cursor
    const textBeforeCursor = val.slice(0, cursorPos);
    const atMatch = textBeforeCursor.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    if (atMatch) {
      const queryStr = atMatch[1] || '';
      const atStart = cursorPos - queryStr.length - 1;
      setMentionQuery(queryStr);
      setMentionRange({ start: atStart, end: cursorPos });
      setMentionHighlightIndex(0);
    } else {
      setMentionQuery(null);
      setMentionRange(null);
    }
  };

  const insertCharacterMentionIntoPrompt = (char: AiCharacter, replaceRange?: { start: number; end: number } | null) => {
    const tagToInsert = char.tag?.startsWith('@') ? char.tag : `@${char.name.split(/\s+/)[0] || char.name}`;
    let nextPrompt = prompt;
    let nextCursor = 0;

    if (replaceRange) {
      const before = prompt.slice(0, replaceRange.start);
      const after = prompt.slice(replaceRange.end);
      const spacer = after.startsWith(' ') ? '' : ' ';
      nextPrompt = `${before}${tagToInsert}${spacer}${after}`;
      nextCursor = before.length + tagToInsert.length + spacer.length;
    } else if (!doesPromptMentionCharacter(char, prompt)) {
      const trimmed = prompt.trim();
      nextPrompt = trimmed ? `${tagToInsert} ${trimmed}` : `${tagToInsert} `;
      nextCursor = nextPrompt.length;
    } else {
      nextCursor = prompt.length;
    }

    setPrompt(nextPrompt);
    setMentionQuery(null);
    setMentionRange(null);
    setSelectedCharacterIds((prev) => (prev.includes(char.id) ? prev : [...prev, char.id].slice(-3)));

    requestAnimationFrame(() => {
      if (promptTextareaRef.current) {
        promptTextareaRef.current.focus();
        try {
          promptTextareaRef.current.setSelectionRange(nextCursor, nextCursor);
        } catch {}
      }
    });
  };

  const handleToggleSelectCharacter = (charId: string) => {
    setSelectedCharacterIds((prev) =>
      prev.includes(charId) ? prev.filter((id) => id !== charId) : [...prev, charId].slice(-3)
    );
  };

  const buildAutoTagFromName = (rawName: string): string => {
    const firstWord = rawName.trim().split(/\s+/)[0] || '';
    const cleaned = firstWord.replace(/[^a-zA-Z0-9_]/g, '');
    return cleaned ? `@${cleaned}` : '';
  };

  const handleOpenCreateCharacter = () => {
    setEditingCharacter(null);
    setPortraitRefinementPrompt('');
    setWorkshopPreviewDataUrl('');
    const initialPreset = AVATAR_PRESETS[Math.floor(Math.random() * AVATAR_PRESETS.length)];
    setCharacterForm({
      name: '',
      tag: '',
      gender_or_type: 'Female',
      appearance: '',
      default_outfit: '',
      art_style: stylePreset || 'photorealistic',
      avatar_url: initialPreset,
      avatar_thumb: '',
      avatar_history: [initialPreset],
    });
    setIsCharacterModalOpen(true);
  };

  const handleOpenEditCharacter = (char: AiCharacter, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingCharacter(char);
    setPortraitRefinementPrompt('');
    setWorkshopPreviewDataUrl('');
    const existingHistory = Array.isArray(char.avatar_history) && char.avatar_history.length > 0
      ? char.avatar_history
      : char.avatar_url
        ? [char.avatar_url]
        : [];
    setCharacterForm({
      name: char.name,
      tag: char.tag,
      gender_or_type: char.gender_or_type || 'Female',
      appearance: char.appearance,
      default_outfit: char.default_outfit || '',
      art_style: (char.art_style as AiStylePreset) || 'photorealistic',
      avatar_url: char.avatar_url || '',
      avatar_thumb: char.avatar_thumb || '',
      avatar_history: existingHistory,
    });
    setIsCharacterModalOpen(true);
  };

  const saveCharacterInternal = async (keepModalOpen: boolean) => {
    if (!characterForm.name.trim()) {
      showToast({ type: 'error', title: 'Missing Name', message: 'Please give your AI character a name.' });
      return;
    }
    if (!characterForm.appearance.trim()) {
      showToast({ type: 'error', title: 'Missing Likeness', message: 'Please describe physical appearance to anchor their likeness.' });
      return;
    }

    try {
      setIsSavingCharacter(true);
      const token = localStorage.getItem('mywp_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      // Ensure we capture a compact 128px JPEG thumb so portraits always render & pass to Gemini
      let thumbData = characterForm.avatar_thumb;
      const previewSource = workshopPreviewDataUrl || resolveCharacterAvatarSrc(characterForm.avatar_url, characterForm.avatar_thumb);
      if (previewSource) {
        const freshThumb = await generateCompactAvatarThumb(previewSource);
        if (freshThumb) thumbData = freshThumb;
      }

      const finalTag = characterForm.tag.trim()
        ? (characterForm.tag.trim().startsWith('@') ? characterForm.tag.trim() : `@${characterForm.tag.trim()}`)
        : buildAutoTagFromName(characterForm.name);

      const historyToSave = Array.from(
        new Set([
          ...(characterForm.avatar_url ? [characterForm.avatar_url] : []),
          ...characterForm.avatar_history,
        ])
      ).filter(Boolean).slice(0, 12);

      const isGlobalStarter = editingCharacter
        ? ['char-aria-vance', 'char-kaelen-mercer', 'char-nova-quinn'].includes(editingCharacter.id)
        : false;
      const isUpdatingCustom = Boolean(editingCharacter && !isGlobalStarter);
      const endpoint = isUpdatingCustom ? `/api/ai/characters/${editingCharacter!.id}` : '/api/ai/characters';
      const method = isUpdatingCustom ? 'PUT' : 'POST';

      const payload = {
        ...characterForm,
        tag: finalTag,
        userId: currentUser?.id || 'guest',
        avatar_thumb: thumbData,
        avatar_history: historyToSave,
      };

      const resp = await fetch(endpoint, {
        method,
        headers,
        body: JSON.stringify(payload),
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to save character');

      if (data.character) {
        const savedChar: AiCharacter = {
          ...data.character,
          avatar_thumb: data.character.avatar_thumb || thumbData || '',
          avatar_history: Array.isArray(data.character.avatar_history) && data.character.avatar_history.length > 0
            ? data.character.avatar_history
            : historyToSave,
        };

        setCharacters((prev) => {
          const merged = mergeCharacterLibraries([[savedChar], prev], deletedCharacterIds);
          persistCharactersEverywhere(merged, deletedCharacterIds);
          return merged;
        });

        setSelectedCharacterIds((prev) => (prev.includes(savedChar.id) ? prev : [savedChar.id, ...prev].slice(0, 3)));
        setEditingCharacter(savedChar);
        setCharacterForm((prev) => ({
          ...prev,
          tag: savedChar.tag,
          avatar_url: savedChar.avatar_url || prev.avatar_url,
          avatar_thumb: savedChar.avatar_thumb || thumbData,
          avatar_history: savedChar.avatar_history || historyToSave,
        }));

        if (keepModalOpen) {
          showToast({
            type: 'success',
            title: 'Progress Saved',
            message: `${savedChar.name} (${savedChar.tag}) saved to your gallery. Keep tweaking as much as you like!`,
          });
        } else {
          showToast({
            type: 'success',
            title: isUpdatingCustom ? 'Character Updated' : 'Saved to Character Gallery',
            message: `${savedChar.name} is ready! Select their card or type ${savedChar.tag} in any prompt.`,
          });
          setIsCharacterModalOpen(false);
        }
      }
    } catch (err: any) {
      showToast({ type: 'error', title: 'Save Failed', message: err.message || 'Could not save character template.' });
    } finally {
      setIsSavingCharacter(false);
    }
  };

  const handleSaveCharacter = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCharacterInternal(false);
  };

  const handleDeleteCharacter = async (charId: string) => {
    try {
      const token = localStorage.getItem('mywp_token');
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`/api/ai/characters/${charId}`, {
        method: 'DELETE',
        headers,
      }).catch(() => {});

      const nextDeleted = Array.from(new Set([...deletedCharacterIds, charId]));
      setDeletedCharacterIds(nextDeleted);
      setCharacters((prev) => {
        const filtered = prev.filter((c) => c.id !== charId);
        persistCharactersEverywhere(filtered, nextDeleted);
        return filtered;
      });
      setSelectedCharacterIds((prev) => prev.filter((id) => id !== charId));
      setConfirmDeleteCharId(null);
      if (editingCharacter?.id === charId) {
        setIsCharacterModalOpen(false);
      }
      showToast({ type: 'info', title: 'Character Removed', message: 'Removed from your Character Gallery.' });
    } catch (err: any) {
      showToast({ type: 'error', title: 'Delete Failed', message: err.message || 'Could not delete character.' });
    }
  };

  const handleUploadReferencePortrait = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast({ type: 'error', title: 'Invalid File', message: 'Please choose an image file (JPG, PNG, WebP).' });
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const thumb = await generateCompactAvatarThumb(dataUrl);
      setWorkshopPreviewDataUrl(dataUrl);
      setCharacterForm((prev) => ({
        ...prev,
        avatar_url: dataUrl,
        avatar_thumb: thumb || prev.avatar_thumb,
        avatar_history: Array.from(new Set([dataUrl, ...prev.avatar_history])).slice(0, 12),
      }));
      showToast({
        type: 'success',
        title: 'Reference Photo Loaded',
        message: 'You can refine it with AI tweaks or save this portrait directly.',
      });
    };
    reader.readAsDataURL(file);
  };

  const handleGeneratePortrait = async (mode: 'fresh' | 'refine' = 'fresh', customTweakText?: string) => {
    const tweakInstruction = (customTweakText !== undefined ? customTweakText : portraitRefinementPrompt).trim();

    if (mode === 'refine' && !tweakInstruction) {
      showToast({
        type: 'warning',
        title: 'Enter Changes First',
        message: 'Type what you want to adjust (e.g. "shorter silver hair", "emerald green eyes", "warmer smile").',
      });
      return;
    }

    if (!characterForm.appearance.trim() && !tweakInstruction) {
      showToast({
        type: 'warning',
        title: 'Add Appearance First',
        message: 'Describe your character’s facial features and hair before generating a portrait.',
      });
      return;
    }

    try {
      setIsGeneratingPortrait(true);
      const token = localStorage.getItem('mywp_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const resp = await fetch('/api/ai/characters/generate-portrait', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: characterForm.name,
          gender_or_type: characterForm.gender_or_type,
          appearance: characterForm.appearance,
          default_outfit: characterForm.default_outfit,
          art_style: characterForm.art_style,
          sourceAvatarUrl: mode === 'refine' ? (workshopPreviewDataUrl || characterForm.avatar_url) : undefined,
          sourceAvatarThumb: mode === 'refine' ? characterForm.avatar_thumb : undefined,
          refinementPrompt: mode === 'refine' ? tweakInstruction : undefined,
          customApiKey: customApiKey.trim() || undefined,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to generate character portrait');

      if (data.avatar_url) {
        const displaySrc = data.preview_data_url || data.avatar_url;
        const thumb = await generateCompactAvatarThumb(displaySrc);
        if (data.preview_data_url) {
          registerPreviewBlobUrl(data.avatar_url, data.preview_data_url);
          setWorkshopPreviewDataUrl(data.preview_data_url);
        } else {
          setWorkshopPreviewDataUrl('');
        }

        setCharacterForm((prev) => {
          const updatedAppearance =
            mode === 'refine' && tweakInstruction && !prev.appearance.toLowerCase().includes(tweakInstruction.toLowerCase())
              ? `${prev.appearance.trim()}${prev.appearance.trim() ? ', ' : ''}${tweakInstruction}`
              : prev.appearance;
          return {
            ...prev,
            appearance: updatedAppearance,
            avatar_url: data.avatar_url,
            avatar_thumb: thumb || prev.avatar_thumb,
            avatar_history: Array.from(new Set([data.avatar_url, ...prev.avatar_history])).slice(0, 12),
          };
        });

        if (mode === 'refine') {
          setPortraitRefinementPrompt('');
        }

        showToast({
          type: 'success',
          title: mode === 'refine' ? 'Look Updated!' : 'Portrait Generated!',
          message: mode === 'refine'
            ? 'Applied your visual tweak. Previous versions are saved below if you want to compare!'
            : 'New portrait added to variations. Tweak anything until you are happy!',
        });
      }
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Portrait Generation Failed',
        message: err.message || 'Could not generate portrait. Please try again.',
      });
    } finally {
      setIsGeneratingPortrait(false);
    }
  };

  // User creations gallery state (AI Studio community gallery style)
  const [myCreations, setMyCreations] = useState<Wallpaper[]>([]);
  const [isLoadingCreations, setIsLoadingCreations] = useState(false);
  const [editingWpId, setEditingWpId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [deletingWpId, setDeletingWpId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [isGalleryExpanded, setIsGalleryExpanded] = useState(true);
  const [gallerySearch, setGallerySearch] = useState('');

  // Fetch creations from server & merge with context/local items
  const fetchMyCreations = async () => {
    try {
      setIsLoadingCreations(true);
      const token = localStorage.getItem('mywp_token');
      const storedIdsRaw = localStorage.getItem('mywp_ai_created_ids');
      const storedIds: string[] = storedIdsRaw ? JSON.parse(storedIdsRaw) : [];

      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const params = new URLSearchParams();
      if (storedIds.length > 0) params.append('ids', storedIds.join(','));

      const url = `/api/ai/my-wallpapers${params.toString() ? `?${params.toString()}` : ''}`;
      const resp = await fetch(url, { headers });
      let serverCreations: Wallpaper[] = [];
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data.wallpapers)) {
          serverCreations = data.wallpapers;
        }
      }

      // Pick any AI wallpapers from global context matching current user or stored IDs
      const contextCreations = wallpapers.filter(
        (w) =>
          (currentUser &&
            (w.uploader_id === currentUser.id || (currentUser.role === 'admin' && w.id.startsWith('wp-ai-'))) &&
            (w.id.startsWith('wp-ai-') || w.tags?.includes('AI Generated'))) ||
          storedIds.includes(w.id)
      );

      const map = new Map<string, Wallpaper>();
      contextCreations.forEach((w) => map.set(w.id, w));
      serverCreations.forEach((w) => map.set(w.id, w));

      const merged = Array.from(map.values()).sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setMyCreations(merged);

      // Default the canvas preview to newest creation only if no gallery/active canvas wallpaper or returned upscaled AI creation is loaded
      const hasEmbeddedSource =
        embedded &&
        Boolean(embeddedWallpaper) &&
        (embeddedWallpaper!.id !== 'desktopshop-live-canvas' || isCanvasEdited);
      if (!hasEmbeddedSource && !returnedUpscaledAiWp) {
        setGeneratedWallpaper((prev) => prev || (merged.length > 0 ? merged[0] : null));
      }
    } catch (err) {
      console.warn('[AI Studio] Could not load user creations:', err);
    } finally {
      setIsLoadingCreations(false);
    }
  };

  // Helper: load the active gallery / DesktopShop canvas onto the AI Studio stage ready for amending
  const loadActiveDesktopShopCanvas = useCallback(
    (wp: Wallpaper, openAmend = true) => {
      setGeneratedWallpaper(wp);
      setIsViewingActiveCanvas(true);
      if (wp.width && wp.height) {
        const ratio = wp.width / wp.height;
        if (ratio >= 2.05) setAspectRatio('21:9');
        else if (ratio < 0.78) setAspectRatio('9:16');
        else if (Math.abs(ratio - 1) < 0.14) setAspectRatio('1:1');
        else setAspectRatio('16:9');
      }
      if (openAmend) {
        setIsAmendOpen(true);
      }
    },
    []
  );

  const hasSyncableActiveCanvas =
    embedded &&
    Boolean(embeddedWallpaper) &&
    (embeddedWallpaper!.id !== 'desktopshop-live-canvas' || isCanvasEdited);

  // Report currently displayed AI creation upward to DesktopShop so clicking Upscaler links to it
  useEffect(() => {
    if (!embedded || !onActiveAiWallpaperChange) return;
    if (!isViewingActiveCanvas && generatedWallpaper?.id?.startsWith('wp-ai-')) {
      onActiveAiWallpaperChange(generatedWallpaper);
    } else if (isViewingActiveCanvas) {
      onActiveAiWallpaperChange(null);
    }
  }, [embedded, isViewingActiveCanvas, generatedWallpaper, onActiveAiWallpaperChange]);

  // Receive an AI creation automatically returned from the 4K Upscaler at its new resolution
  useEffect(() => {
    if (!returnedUpscaledAiWp) return;

    // Prevent the gallery-canvas sync effect from overwriting the returned upscaled artwork
    if (embeddedWallpaper) {
      lastSyncedCanvasKeyRef.current = `${embeddedWallpaper.id}|${isCanvasEdited ? embeddedCanvasRevision : 'orig'}`;
    }

    const b64 = (returnedUpscaledAiWp as any).base64 as string | undefined;
    const hasImmediatePreview = Boolean(b64 && (b64.startsWith('blob:') || b64.startsWith('data:') || b64.length > 50));
    if (hasImmediatePreview && b64) {
      registerPreviewBlobUrl(returnedUpscaledAiWp.url, b64);
      if (returnedUpscaledAiWp.thumbnail) {
        registerPreviewBlobUrl(returnedUpscaledAiWp.thumbnail, b64);
      }
    }

    setIsViewingActiveCanvas(false);
    setIsAmendOpen(false);
    setGeneratedWallpaper(returnedUpscaledAiWp);
    setPreviewDisplayUrl(
      (hasImmediatePreview && b64 ? b64 : '') ||
        resolveWallpaperImageUrl(returnedUpscaledAiWp.url) ||
        returnedUpscaledAiWp.url
    );

    if (returnedUpscaledAiWp.width && returnedUpscaledAiWp.height) {
      const ratio = returnedUpscaledAiWp.width / returnedUpscaledAiWp.height;
      if (ratio >= 2.05) setAspectRatio('21:9');
      else if (ratio < 0.78) setAspectRatio('9:16');
      else if (Math.abs(ratio - 1) < 0.14) setAspectRatio('1:1');
      else setAspectRatio('16:9');
    }

    setMyCreations((prev) => [
      returnedUpscaledAiWp,
      ...prev.filter((w) => w.id !== returnedUpscaledAiWp.id),
    ]);

    onConsumeReturnedUpscaled?.();
  }, [
    returnedUpscaledAiWp,
    embeddedWallpaper,
    embeddedCanvasRevision,
    isCanvasEdited,
    onConsumeReturnedUpscaled,
  ]);

  // Auto-sync the chosen gallery wallpaper or edited DesktopShop canvas into AI Studio
  useEffect(() => {
    if (!hasSyncableActiveCanvas || !embeddedWallpaper) return;
    if (isAmending || isGenerating || returnedUpscaledAiWp) return;
    const key = `${embeddedWallpaper.id}|${isCanvasEdited ? embeddedCanvasRevision : 'orig'}`;
    if (key === lastSyncedCanvasKeyRef.current) return;
    lastSyncedCanvasKeyRef.current = key;
    loadActiveDesktopShopCanvas(embeddedWallpaper, true);
  }, [
    hasSyncableActiveCanvas,
    embeddedWallpaper,
    embeddedCanvasRevision,
    isCanvasEdited,
    isAmending,
    isGenerating,
    returnedUpscaledAiWp,
    loadActiveDesktopShopCanvas,
  ]);

  // Fetch user creations on studio open, user login/switch, or catalog load
  useEffect(() => {
    if (!embedded && !isAiStudioOpen) return;
    fetchMyCreations();
  }, [embedded, isAiStudioOpen, currentUser?.id, wallpapers.length]);

  // Guarantee main preview displays the newest creation when no active gallery/canvas wallpaper is present
  useEffect(() => {
    if (!isGenerating && !generatedWallpaper && !hasSyncableActiveCanvas && !returnedUpscaledAiWp && myCreations.length > 0) {
      setGeneratedWallpaper(myCreations[0]);
    }
  }, [isGenerating, generatedWallpaper, hasSyncableActiveCanvas, returnedUpscaledAiWp, myCreations]);

  // Resilient preview image URL resolution (handles base64, blob URLs, and local uploads)
  const getInitialPreviewCandidate = useCallback((wp: Wallpaper | null): string => {
    if (!wp) return '';
    const b64 = (wp as any).base64;
    if (typeof b64 === 'string' && b64.length > 50) {
      return b64.startsWith('data:') ? b64 : `data:image/jpeg;base64,${b64}`;
    }
    return (
      resolveWallpaperImageUrl(wp.url) ||
      resolveWallpaperImageUrl(wp.thumbnail) ||
      wp.thumbnail ||
      wp.url ||
      ''
    );
  }, []);

  const [previewDisplayUrl, setPreviewDisplayUrl] = useState<string>(() =>
    getInitialPreviewCandidate(generatedWallpaper)
  );

  useEffect(() => {
    if (!generatedWallpaper) {
      setPreviewDisplayUrl('');
      return;
    }
    let isMounted = true;
    const candidate = getInitialPreviewCandidate(generatedWallpaper);
    setPreviewDisplayUrl(candidate);

    if (!candidate || candidate.startsWith('data:') || candidate.startsWith('blob:')) {
      return () => {
        isMounted = false;
      };
    }

    const probe = new Image();
    probe.onload = () => {
      if (isMounted) setPreviewDisplayUrl(candidate);
    };
    probe.onerror = () => {
      const thumbFallback = resolveWallpaperImageUrl(generatedWallpaper.thumbnail) || generatedWallpaper.thumbnail;
      if (isMounted && thumbFallback && thumbFallback !== candidate) {
        setPreviewDisplayUrl(thumbFallback);
      }
    };
    probe.src = candidate;

    return () => {
      isMounted = false;
    };
  }, [
    generatedWallpaper?.id,
    generatedWallpaper?.url,
    generatedWallpaper?.thumbnail,
    (generatedWallpaper as any)?.base64,
    getInitialPreviewCandidate,
  ]);

  // Action: Download
  const handleDownloadCreation = (wp: Wallpaper, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const a = document.createElement('a');
    a.href = wp.url;
    a.download = wp.original_filename || `${wp.title.replace(/[^a-z0-9]/gi, '_')}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast({
      type: 'success',
      title: 'Download Started',
      message: `Downloading "${wp.title}" (${wp.file_size_formatted || '4K Original'}).`,
    });
  };

  // Action: Start Rename
  const handleStartRename = (wp: Wallpaper, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingWpId(wp.id);
    setEditingTitle(wp.title);
  };

  // Action: Save Rename
  const handleSaveRename = async (wpId: string, e?: React.FormEvent | React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const clean = editingTitle.trim();
    if (!clean) {
      showToast({ type: 'warning', title: 'Invalid Title', message: 'Wallpaper title cannot be empty.' });
      return;
    }

    try {
      setIsRenaming(true);
      const token = localStorage.getItem('mywp_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const resp = await fetch(`/api/ai/my-wallpapers/${wpId}/rename`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ title: clean }),
      });

      if (!resp.ok) {
        const data = await resp.json();
        throw new Error(data.error || 'Failed to rename wallpaper');
      }

      setMyCreations((prev) =>
        prev.map((w) => (w.id === wpId ? { ...w, title: clean } : w))
      );

      updateWallpaper(wpId, { title: clean });

      if (generatedWallpaper && generatedWallpaper.id === wpId) {
        setGeneratedWallpaper((prev) => (prev ? { ...prev, title: clean } : null));
      }

      showToast({
        type: 'success',
        title: 'Renamed',
        message: `Wallpaper title updated to "${clean}".`,
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Rename Failed',
        message: err.message || 'Could not rename wallpaper.',
      });
    } finally {
      setIsRenaming(false);
      setEditingWpId(null);
    }
  };

  // Action: Delete Prompt & Confirm
  const handleDeletePrompt = (wp: Wallpaper, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDeletingWpId(wp.id);
  };

  const handleConfirmDelete = async (wpId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      setIsDeleting(true);
      const token = localStorage.getItem('mywp_token');
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const resp = await fetch(`/api/ai/my-wallpapers/${wpId}`, {
        method: 'DELETE',
        headers,
      });

      if (!resp.ok) {
        const data = await resp.json();
        throw new Error(data.error || 'Failed to delete wallpaper');
      }

      setMyCreations((prev) => prev.filter((w) => w.id !== wpId));

      try {
        const storedIdsRaw = localStorage.getItem('mywp_ai_created_ids');
        if (storedIdsRaw) {
          const storedIds: string[] = JSON.parse(storedIdsRaw);
          localStorage.setItem(
            'mywp_ai_created_ids',
            JSON.stringify(storedIds.filter((id) => id !== wpId))
          );
        }
      } catch {}

      deleteWallpaper(wpId);

      if (generatedWallpaper && generatedWallpaper.id === wpId) {
        const remaining = myCreations.filter((w) => w.id !== wpId);
        setGeneratedWallpaper(remaining.length > 0 ? remaining[0] : null);
      }

      showToast({
        type: 'warning',
        title: 'Wallpaper Deleted',
        message: 'Wallpaper was permanently removed from your AI studio gallery.',
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Delete Failed',
        message: err.message || 'Could not delete wallpaper.',
      });
    } finally {
      setIsDeleting(false);
      setDeletingWpId(null);
    }
  };

  // Action: Toggle Publish to Site Main Gallery (Requires Category Selection)
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [publishModalWp, setPublishModalWp] = useState<Wallpaper | null>(null);
  const [chosenPublishCatId, setChosenPublishCatId] = useState<string>('landscapes');

  const handleInitiatePublish = (wp: Wallpaper, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Join Free to Publish',
        message: 'Create a free Club account in 10 seconds to publish your AI wallpapers to the community gallery.',
      });
      return;
    }
    if (wp.status === 'Approved') {
      // If already published, clicking button will unpublish back to private
      handleUnpublish(wp, e);
    } else {
      // Must choose category before publishing to public gallery
      const existingSimpleCat = aiCategoriesTree.find((c) => c.id === wp.category_id);
      setChosenPublishCatId(existingSimpleCat ? existingSimpleCat.id : (aiCategoriesTree[0]?.id || 'landscapes'));
      setPublishModalWp(wp);
    }
  };

  const handleUnpublish = async (wp: Wallpaper, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (publishingId) return;
    setPublishingId(wp.id);

    try {
      const token = localStorage.getItem('mywp_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const resp = await fetch(`/api/ai/my-wallpapers/${wp.id}/publish`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ published: false }),
      });

      if (!resp.ok) {
        const data = await resp.json();
        throw new Error(data.error || 'Failed to unpublish');
      }

      const updatedWp: Wallpaper = { ...wp, status: 'Draft' as any };
      setMyCreations((prev) =>
        prev.map((item) => (item.id === wp.id ? updatedWp : item))
      );
      if (generatedWallpaper && generatedWallpaper.id === wp.id) {
        setGeneratedWallpaper(updatedWp);
      }
      updateWallpaper(wp.id, { status: 'Draft' as any });

      showToast({
        type: 'info',
        title: 'Made Private',
        message: `"${wp.title}" was unpublished from the main gallery.`,
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Action Failed',
        message: err.message || 'Could not unpublish wallpaper.',
      });
    } finally {
      setPublishingId(null);
    }
  };

  const handleConfirmPublishWithCategory = async (wp: Wallpaper, categoryId: string) => {
    if (!categoryId) {
      showToast({
        type: 'warning',
        title: 'Category Required',
        message: 'Please choose a category before publishing to the gallery.',
      });
      return;
    }

    const catObj = aiCategoriesTree.find((c) => c.id === categoryId);
    const catName = catObj?.name || categoryId;
    setPublishingId(wp.id);

    try {
      const token = localStorage.getItem('mywp_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const resp = await fetch(`/api/ai/my-wallpapers/${wp.id}/publish`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          published: true,
          category_id: categoryId,
          category_name: catName,
        }),
      });

      if (!resp.ok) {
        const data = await resp.json();
        throw new Error(data.error || 'Failed to update publishing status');
      }

      const updatedWp: Wallpaper = {
        ...wp,
        status: 'Approved' as any,
        category_id: categoryId,
        category_path: [catName],
      };

      // Update state in AI Studio
      setMyCreations((prev) =>
        prev.map((item) => (item.id === wp.id ? updatedWp : item))
      );

      if (generatedWallpaper && generatedWallpaper.id === wp.id) {
        setGeneratedWallpaper(updatedWp);
      }

      const publishedWithBricktop = {
        ...updatedWp,
        uploader_name: 'Bricktop',
      };

      // Update global wallpapers context for main gallery & Admin AI Wallpapers console (upserts if newly generated)
      updateWallpaper(
        wp.id,
        {
          status: 'Approved' as any,
          uploader_name: 'Bricktop',
          category_id: categoryId,
          category_path: [catName],
        },
        publishedWithBricktop
      );

      try {
        saveWallpaperToDB(publishedWithBricktop);
      } catch {}

      showToast({
        type: 'success',
        title: 'Published to Gallery!',
        message: `"${wp.title}" is now published under ${catName} in the gallery.`,
      });

      setPublishModalWp(null);
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Publish Failed',
        message: err.message || 'Could not publish wallpaper.',
      });
    } finally {
      setPublishingId(null);
    }
  };

  // Action: Select & Load into Studio
  const handleSelectCreation = (wp: Wallpaper) => {
    setGeneratedWallpaper(wp);
    setIsViewingActiveCanvas(false);
    creationsContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    const matchPrompt = wp.description?.match(/Prompt:\s*"([^"]+)"/);
    if (matchPrompt && matchPrompt[1]) {
      setPrompt(matchPrompt[1]);
    } else if (wp.title) {
      setPrompt(wp.title);
    }
    const matchStyle = wp.description?.match(/Style:\s*([a-zA-Z0-9_]+)/);
    if (matchStyle && matchStyle[1]) {
      const s = matchStyle[1].toLowerCase() as AiStylePreset;
      if (STYLE_OPTIONS.some((opt) => opt.id === s)) {
        setStylePreset(s);
      }
    }
    if (wp.width && wp.height) {
      const ratio = wp.width / wp.height;
      if (Math.abs(ratio - 16 / 9) < 0.1) setAspectRatio('16:9');
      else if (Math.abs(ratio - 21 / 9) < 0.1) setAspectRatio('21:9');
      else if (Math.abs(ratio - 9 / 16) < 0.1) setAspectRatio('9:16');
      else if (Math.abs(ratio - 1) < 0.1) setAspectRatio('1:1');
    }
  };

  // Action: Select Creation from Gallery & Open Amend Prompt Mode
  const handleStartAmendCreation = (wp: Wallpaper, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    handleSelectCreation(wp);
    setIsAmendOpen(true);
    setTimeout(() => {
      amendPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      amendTextareaRef.current?.focus();
    }, 180);
  };

  // Filtered characters for @mention autocomplete inside Amend box
  const amendMentionSuggestions = amendMentionQuery !== null
    ? characters.filter((c) => {
        if (!amendMentionQuery) return true;
        const q = amendMentionQuery.toLowerCase();
        const tagClean = (c.tag || '').replace(/^@+/, '').toLowerCase();
        return (
          tagClean.includes(q) ||
          c.name.toLowerCase().includes(q) ||
          (c.gender_or_type || '').toLowerCase().includes(q)
        );
      })
    : [];

  const handleAmendPromptChangeWithMentions = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const cursorPos = e.target.selectionStart ?? val.length;
    setAmendPrompt(val);

    const textBeforeCursor = val.slice(0, cursorPos);
    const atMatch = textBeforeCursor.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    if (atMatch) {
      const queryStr = atMatch[1] || '';
      const atStart = cursorPos - queryStr.length - 1;
      setAmendMentionQuery(queryStr);
      setAmendMentionRange({ start: atStart, end: cursorPos });
      setAmendMentionHighlightIndex(0);
    } else {
      setAmendMentionQuery(null);
      setAmendMentionRange(null);
    }
  };

  const insertCharacterMentionIntoAmendPrompt = (
    char: AiCharacter,
    replaceRange?: { start: number; end: number } | null
  ) => {
    const tagToInsert = char.tag?.startsWith('@') ? char.tag : `@${char.name.split(/\s+/)[0] || char.name}`;
    let nextAmend = amendPrompt;
    let nextCursor = 0;

    if (replaceRange) {
      const before = amendPrompt.slice(0, replaceRange.start);
      const after = amendPrompt.slice(replaceRange.end);
      const spacer = after.startsWith(' ') ? '' : ' ';
      nextAmend = `${before}${tagToInsert}${spacer}${after}`;
      nextCursor = before.length + tagToInsert.length + spacer.length;
    } else if (!doesPromptMentionCharacter(char, amendPrompt)) {
      const trimmed = amendPrompt.trim();
      nextAmend = trimmed ? `${trimmed} ${tagToInsert} ` : `${tagToInsert} `;
      nextCursor = nextAmend.length;
    } else {
      nextCursor = amendPrompt.length;
    }

    setAmendPrompt(nextAmend);
    setAmendMentionQuery(null);
    setAmendMentionRange(null);

    requestAnimationFrame(() => {
      if (amendTextareaRef.current) {
        amendTextareaRef.current.focus();
        try {
          amendTextareaRef.current.setSelectionRange(nextCursor, nextCursor);
        } catch {}
      }
    });
  };

  // Convert displayed preview image into a compact reference JPEG data URL as a reliable fallback
  const captureDisplayedWallpaperBase64 = useCallback(async (imgUrl: string): Promise<string> => {
    if (!imgUrl) return '';
    if (imgUrl.startsWith('data:image/')) return imgUrl;
    return new Promise((resolve) => {
      try {
        const img = new Image();
        if (!imgUrl.startsWith('blob:')) {
          img.crossOrigin = 'anonymous';
        }
        img.onload = () => {
          try {
            const maxDim = 1280;
            let w = img.naturalWidth || 1280;
            let h = img.naturalHeight || 720;
            if (w > maxDim || h > maxDim) {
              const scale = maxDim / Math.max(w, h);
              w = Math.round(w * scale);
              h = Math.round(h * scale);
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve('');
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', 0.8));
          } catch {
            resolve('');
          }
        };
        img.onerror = () => resolve('');
        img.src = imgUrl;
      } catch {
        resolve('');
      }
    });
  }, []);

  // Style-aware WebGL2 Super-Resolution tuning & aspect-preserving target dimensions
  const getStudioUpscaleConfig = useCallback((style: AiStylePreset, ar: string, origW: number, origH: number) => {
    let targetW = 3840;
    let targetH = 2160;
    if (ar === '9:16' || origH > origW) {
      targetW = 2160;
      targetH = 3840;
    } else if (ar === '1:1') {
      targetW = 3840;
      targetH = 3840;
    } else if (ar === '21:9') {
      // True 21:9 Cinema 4K cropped cleanly via fitMode: 'cover' (prevents horizontal squashing)
      targetW = 3840;
      targetH = 1646;
    } else {
      targetW = 3840;
      targetH = Math.round(3840 * (origH / Math.max(1, origW)));
    }

    const tuning =
      style === 'oled'
        ? { sharpness: 64, contrast: 56, denoise: 42, microGrain: 0 }
        : style === 'minimalist'
          ? { sharpness: 56, contrast: 32, denoise: 45, microGrain: 10 }
          : style === 'anime' || style === 'octane_3d' || style === 'synthwave'
            ? { sharpness: 66, contrast: 42, denoise: 38, microGrain: 8 }
            : { sharpness: 62, contrast: 38, denoise: 44, microGrain: 25 };

    return { targetW, targetH, ...tuning };
  }, []);

  // Re-process any existing AI creation through the GPU WebGL2 De-Block + Lanczos-3 + Organic Grain engine ($0 cost)
  const [isPolishing4k, setIsPolishing4k] = useState(false);
  const handlePolishLifelike4k = async () => {
    if (!generatedWallpaper || isPolishing4k || isGenerating || isAmending) return;
    if (isViewingActiveCanvas && embedded && onSwitchWorkspace) {
      onSwitchWorkspace('upscaler', generatedWallpaper);
      return;
    }
    const wp = generatedWallpaper;
    const srcUrl =
      previewDisplayUrl ||
      resolveWallpaperImageUrl(wp.url) ||
      resolveWallpaperImageUrl(wp.thumbnail) ||
      wp.url;
    if (!srcUrl) return;

    try {
      setIsPolishing4k(true);
      setUpscaleStage('upscaling');
      setUpscaleProgress(10);
      setUpscaleStageText('Initializing GPU WebGL2 Lifelike 4K Polish...');

      const origW = wp.width || 1376;
      const origH = wp.height || 768;
      const cfg = getStudioUpscaleConfig(stylePreset, aspectRatio, origW, origH);

      const upscaleRes = await upscaleWallpaper(srcUrl, {
        scale: 2,
        targetWidth: cfg.targetW,
        targetHeight: cfg.targetH,
        sharpness: cfg.sharpness,
        contrast: cfg.contrast,
        denoise: cfg.denoise,
        microGrain: cfg.microGrain,
        fitMode: 'cover',
        format: 'jpeg',
        onProgress: (stage, percent) => {
          setUpscaleProgress(percent);
          setUpscaleStageText(stage);
        },
      });

      const upscaledBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(upscaleRes.blob);
      });

      const token = localStorage.getItem('mywp_token');
      const upscaleHeaders: Record<string, string> = {
        'Content-Type': upscaleRes.blob.type || 'image/jpeg',
      };
      if (token) upscaleHeaders['Authorization'] = `Bearer ${token}`;

      const upscaleQs = new URLSearchParams({
        width: String(upscaleRes.width),
        height: String(upscaleRes.height),
        resolutionTier: '4K',
      });

      const upscaleResp = await fetch(`/api/ai/my-wallpapers/${encodeURIComponent(wp.id)}/upscale?${upscaleQs.toString()}`, {
        method: 'PUT',
        headers: upscaleHeaders,
        body: upscaleRes.blob,
      });

      let updatedWp: Wallpaper = {
        ...wp,
        width: upscaleRes.width,
        height: upscaleRes.height,
        resolution_tier: '4K',
        file_size_formatted: upscaleRes.fileSizeFormatted,
        url: upscaleRes.blobUrl,
        base64: upscaledBase64,
      } as Wallpaper;

      if (upscaleResp.ok) {
        const upscaleData = await upscaleResp.json();
        if (upscaleData.wallpaper) {
          updatedWp = { ...wp, ...upscaleData.wallpaper, base64: upscaledBase64 };
        }
      }

      registerPreviewBlobUrl(updatedWp.url, upscaledBase64);
      if (updatedWp.thumbnail) {
        registerPreviewBlobUrl(updatedWp.thumbnail, upscaledBase64);
      }
      setGeneratedWallpaper(updatedWp);
      setPreviewDisplayUrl(upscaledBase64);
      setMyCreations((prev) => prev.map((item) => (item.id === wp.id ? updatedWp : item)));

      showToast({
        type: 'success',
        title: 'Lifelike 4K Polish Applied!',
        message: `De-blocked and reconstructed at ${upscaleRes.width} × ${upscaleRes.height} using ${upscaleRes.engine === 'webgl2' ? 'GPU WebGL2' : 'CPU Lanczos-3'}.`,
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: '4K Polish Failed',
        message: err?.message || 'Could not re-process this wallpaper.',
      });
    } finally {
      setIsPolishing4k(false);
      setUpscaleStage('idle');
      setUpscaleProgress(0);
      setUpscaleStageText('');
    }
  };

  // Action: Apply Amendment to Selected Wallpaper (optionally skipping 4K upscale for fast iterative edits)
  const handleApplyAmendment = async (shouldUpscale?: boolean) => {
    const runUpscale = typeof shouldUpscale === 'boolean' ? shouldUpscale : autoUpscale4k;
    if (!generatedWallpaper) {
      showToast({
        type: 'warning',
        title: 'Select a Wallpaper First',
        message: 'Choose a creation from Your AI Creations below to amend.',
      });
      return;
    }
    if (!amendPrompt.trim()) {
      showToast({
        type: 'warning',
        title: 'Amendment Instructions Required',
        message: 'Describe the changes you want to make to this wallpaper.',
      });
      amendTextareaRef.current?.focus();
      return;
    }

    const sourceWp = generatedWallpaper;
    const currentPreviewSrc =
      previewDisplayUrl || resolveWallpaperImageUrl(sourceWp.url) || resolveWallpaperImageUrl(sourceWp.thumbnail) || sourceWp.url;

    try {
      setIsAmending(true);
      setUpscaleStage('generating');

      const token = localStorage.getItem('mywp_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const fallbackBase64 = await captureDisplayedWallpaperBase64(currentPreviewSrc);
      const mentionedInAmend = characters.filter((c) => doesPromptMentionCharacter(c, amendPrompt));

      const resp = await fetch('/api/ai/amend-wallpaper', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          sourceWallpaperId: sourceWp.id !== 'desktopshop-live-canvas' ? sourceWp.id : undefined,
          sourceImageUrl: sourceWp.url,
          sourceImageBase64: fallbackBase64 || undefined,
          sourceTitle: sourceWp.title || undefined,
          preferClientImage: isViewingActiveCanvas && (isCanvasEdited || sourceWp.id === 'desktopshop-live-canvas'),
          amendPrompt: amendPrompt.trim(),
          stylePreset,
          aspectRatio,
          negativePrompt: negativePrompt.trim() || undefined,
          customApiKey: customApiKey.trim() || undefined,
          characterIds: mentionedInAmend.length > 0 ? mentionedInAmend.map((c) => c.id) : undefined,
          charactersPayload: mentionedInAmend.length > 0 ? mentionedInAmend : undefined,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        if (data.needCredits) {
          setQuota((prev) => (prev ? { ...prev, remaining: 0, credits: 0, needCredits: true } : null));
          if (!currentUser) {
            setAuthModalTab('signup');
            setIsAuthModalOpen(true);
          }
        }
        throw new Error(data.error || 'Failed to amend wallpaper');
      }

      if (data.wallpaper) {
        let amendedWp: Wallpaper = { ...data.wallpaper, status: 'Draft' as any };

        if (runUpscale) {
          try {
            setUpscaleStage('upscaling');
            setUpscaleProgress(10);
            setUpscaleStageText('De-blocking & initializing GPU 4K Lanczos-3 engine...');

            const origW = data.wallpaper.width || 1376;
            const origH = data.wallpaper.height || 768;
            const cfg = getStudioUpscaleConfig(stylePreset, aspectRatio, origW, origH);

            const imageSource = data.wallpaper.base64
              ? (data.wallpaper.base64.startsWith('data:')
                  ? data.wallpaper.base64
                  : `data:image/jpeg;base64,${data.wallpaper.base64}`)
              : data.wallpaper.url;

            const upscaleRes = await upscaleWallpaper(imageSource, {
              scale: 2,
              targetWidth: cfg.targetW,
              targetHeight: cfg.targetH,
              sharpness: cfg.sharpness,
              contrast: cfg.contrast,
              denoise: cfg.denoise,
              microGrain: cfg.microGrain,
              fitMode: 'cover',
              format: 'jpeg',
              onProgress: (stage, percent) => {
                setUpscaleProgress(percent);
                setUpscaleStageText(stage);
              },
            });

            const upscaledBase64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(upscaleRes.blob);
            });

            const upscaleHeaders: Record<string, string> = {
              'Content-Type': upscaleRes.blob.type || 'image/jpeg',
            };
            if (headers['Authorization']) upscaleHeaders['Authorization'] = headers['Authorization'];
            const upscaleQs = new URLSearchParams({
              width: String(upscaleRes.width),
              height: String(upscaleRes.height),
              resolutionTier: '4K',
            });

            const upscaleResp = await fetch(`/api/ai/my-wallpapers/${encodeURIComponent(data.wallpaper.id)}/upscale?${upscaleQs.toString()}`, {
              method: 'PUT',
              headers: upscaleHeaders,
              body: upscaleRes.blob,
            });

            if (upscaleResp.ok) {
              const upscaleData = await upscaleResp.json();
              if (upscaleData.wallpaper) {
                amendedWp = { ...upscaleData.wallpaper, base64: upscaledBase64, status: 'Draft' as any };
                registerPreviewBlobUrl(amendedWp.url, upscaledBase64);
                if (amendedWp.thumbnail) {
                  registerPreviewBlobUrl(amendedWp.thumbnail, upscaledBase64);
                }
              }
            } else {
              amendedWp = {
                ...amendedWp,
                width: upscaleRes.width,
                height: upscaleRes.height,
                resolution_tier: '4K',
                file_size_formatted: upscaleRes.fileSizeFormatted,
                url: upscaleRes.blobUrl,
              };
            }
          } catch (upscaleErr) {
            console.warn('[Amend AutoUpscale] Upscaling notice, using base amended image:', upscaleErr);
          }
        }

        const immediatePreviewData = (amendedWp as any).base64 || data.wallpaper.base64 || '';
        if (immediatePreviewData) {
          registerPreviewBlobUrl(amendedWp.url, immediatePreviewData);
          if (amendedWp.thumbnail) {
            registerPreviewBlobUrl(amendedWp.thumbnail, immediatePreviewData);
          }
          if (data.wallpaper.url && data.wallpaper.url !== amendedWp.url) {
            registerPreviewBlobUrl(data.wallpaper.url, immediatePreviewData);
          }
        }

        const nextPreviewSrc = immediatePreviewData
          ? (immediatePreviewData.startsWith('data:')
              ? immediatePreviewData
              : `data:image/jpeg;base64,${immediatePreviewData}`)
          : (resolveWallpaperImageUrl(amendedWp.url) || amendedWp.url);

        setGeneratedWallpaper(amendedWp);
        setPreviewDisplayUrl(nextPreviewSrc);
        setIsViewingActiveCanvas(false);
        setMyCreations((prev) => [amendedWp, ...prev.filter((w) => w.id !== amendedWp.id)]);
        setAmendPrompt('');

        try {
          const storedIdsRaw = localStorage.getItem('mywp_ai_created_ids');
          const storedIds: string[] = storedIdsRaw ? JSON.parse(storedIdsRaw) : [];
          if (!storedIds.includes(amendedWp.id)) {
            storedIds.unshift(amendedWp.id);
            localStorage.setItem('mywp_ai_created_ids', JSON.stringify(storedIds.slice(0, 100)));
          }
        } catch {}

        if (data.quota) setQuota(data.quota);
        if (data.credits !== undefined) updateUserCredits(data.credits);

        showToast({
          type: 'success',
          title: runUpscale ? 'Wallpaper Amended & 4K Upscaled!' : 'Changes Applied (Ready for More Tweaks)',
          message: runUpscale
            ? `Saved as "${amendedWp.title}" (${amendedWp.width} × ${amendedWp.height}) while keeping your original untouched.`
            : `Saved "${amendedWp.title}" (${amendedWp.width} × ${amendedWp.height}) without upscaling. Keep amending or upscale to 4K when finished.`,
        });
      }
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Amendment Failed',
        message: err.message || 'Could not amend wallpaper. Please try again.',
      });
    } finally {
      setIsAmending(false);
      setUpscaleStage('idle');
      setUpscaleProgress(0);
      setUpscaleStageText('');
    }
  };

  const formatCreationTime = (isoString?: string) => {
    if (!isoString) return 'Recent';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return 'Recent';
      const now = new Date();
      const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);
      if (diffSec < 60) return 'Just now';
      if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
      if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return 'Recent';
    }
  };

  const filteredCreations = myCreations.filter((wp) => {
    if (!gallerySearch.trim()) return true;
    const q = gallerySearch.toLowerCase();
    return (
      wp.title.toLowerCase().includes(q) ||
      (wp.description && wp.description.toLowerCase().includes(q)) ||
      (Array.isArray(wp.tags) && wp.tags.some((t) => t.toLowerCase().includes(q)))
    );
  });

  // Calculate items per batch matching the main WallpaperGallery (16 desktop, 12 tablet, 8 small tablet, 4 mobile)
  const getCreationsBatchSize = useCallback(() => {
    if (typeof window === 'undefined') return 16;
    const w = window.innerWidth;
    if (w >= 1024) return 16; // 4 columns * 4 rows = 16 thumbnails
    if (w >= 768) return 12;  // 3 columns * 4 rows = 12
    if (w >= 640) return 8;   // 2 columns * 4 rows = 8
    return 4;                 // mobile: 1 column * 4 rows = 4
  }, []);

  const [creationsBatchSize, setCreationsBatchSize] = useState<number>(getCreationsBatchSize());
  const [creationsVisibleCount, setCreationsVisibleCount] = useState<number>(getCreationsBatchSize());
  const [isCreationsInfiniteScrollActive, setIsCreationsInfiniteScrollActive] = useState<boolean>(false);
  const [isLoadingMoreCreations, setIsLoadingMoreCreations] = useState<boolean>(false);

  const creationsContainerRef = useRef<HTMLDivElement>(null);
  const creationsSentinelRef = useRef<HTMLDivElement>(null);

  // Update batch size on window resize
  useEffect(() => {
    const handleResize = () => {
      const newBatch = getCreationsBatchSize();
      setCreationsBatchSize(newBatch);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [getCreationsBatchSize]);

  // Reset creationsVisibleCount whenever search or creations change
  useEffect(() => {
    setCreationsVisibleCount(creationsBatchSize);
    setIsCreationsInfiniteScrollActive(false);
  }, [gallerySearch, myCreations.length, creationsBatchSize]);

  // Stable refs for scroll and batching without stale closures
  const creationsVisibleCountRef = useRef(creationsVisibleCount);
  creationsVisibleCountRef.current = creationsVisibleCount;
  const creationsTotalCountRef = useRef(filteredCreations.length);
  creationsTotalCountRef.current = filteredCreations.length;
  const isLoadingMoreCreationsRef = useRef(false);

  // Load next batch of creations (+batchSize)
  const handleLoadMoreCreations = useCallback(() => {
    if (creationsVisibleCountRef.current >= creationsTotalCountRef.current || isLoadingMoreCreationsRef.current) return;
    isLoadingMoreCreationsRef.current = true;
    setIsLoadingMoreCreations(true);

    setCreationsVisibleCount((prev) => {
      const next = Math.min(prev + creationsBatchSize, creationsTotalCountRef.current);
      creationsVisibleCountRef.current = next;
      return next;
    });

    setTimeout(() => {
      isLoadingMoreCreationsRef.current = false;
      setIsLoadingMoreCreations(false);
      setIsCreationsInfiniteScrollActive(true);
    }, 200);
  }, [creationsBatchSize]);

  // Scroll listener on creations scroll container
  useEffect(() => {
    if (!isCreationsInfiniteScrollActive) return;
    const container = creationsContainerRef.current;
    if (!container) return;

    const checkScroll = () => {
      if (isLoadingMoreCreationsRef.current) return;
      if (creationsVisibleCountRef.current >= creationsTotalCountRef.current) return;

      const scrollTop = container.scrollTop;
      const scrollHeight = container.scrollHeight;
      const clientHeight = container.clientHeight;
      const distanceToBottom = scrollHeight - (scrollTop + clientHeight);

      if (distanceToBottom <= 360) {
        handleLoadMoreCreations();
      }
    };

    container.addEventListener('scroll', checkScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', checkScroll);
    };
  }, [isCreationsInfiniteScrollActive, handleLoadMoreCreations]);

  // IntersectionObserver for creations sentinel
  useEffect(() => {
    if (!isCreationsInfiniteScrollActive) return;
    const currentSentinel = creationsSentinelRef.current;
    const container = creationsContainerRef.current;
    if (!currentSentinel || !container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const target = entries[0];
        if (target.isIntersecting && !isLoadingMoreCreationsRef.current) {
          handleLoadMoreCreations();
        }
      },
      {
        root: container,
        rootMargin: '240px',
        threshold: 0,
      }
    );

    observer.observe(currentSentinel);
    return () => observer.disconnect();
  }, [isCreationsInfiniteScrollActive, handleLoadMoreCreations]);

  const visibleCreations = filteredCreations.slice(0, creationsVisibleCount);

  if (!embedded && !isAiStudioOpen) return null;

  // Render maintenance page if AI Studio is toggled off by Admin and not bypassed
  if (isSectionUnderMaintenance('aiStudio')) {
    return (
      <div className={`${embedded ? 'flex-1 min-h-0' : 'fixed inset-0 z-50'} flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-xl animate-fadeIn`}>
        {!embedded && <div className="fixed inset-0 -z-10" onClick={() => setIsAiStudioOpen(false)} />}
        <div className="relative w-full max-w-2xl">
          <UnderMaintenancePage
            section="aiStudio"
            isModal={!embedded}
            onCloseModal={() => setIsAiStudioOpen(false)}
            onBypass={() => toggleAdminBypass('aiStudio')}
          />
        </div>
      </div>
    );
  }

  const handleEnhancePrompt = async () => {
    if (!prompt.trim()) {
      showToast({
        type: 'info',
        title: 'Enter an Idea First',
        message: 'Type a few words (or click a Starter Recipe below) to let AI expand it into desktop wallpaper art directions.',
      });
      return;
    }
    try {
      setIsEnhancing(true);
      const resp = await fetch('/api/ai/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, stylePreset, customApiKey }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to enhance prompt');
      if (Array.isArray(data.variations) && data.variations.length > 0) {
        setEnhancedVariations(data.variations);
        showToast({
          type: 'success',
          title: '3 Art Directions Generated',
          message: 'Click any variation below to adopt its refined prompt.',
        });
      }
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Enhancement Notice',
        message: err.message || 'Could not enhance prompt.',
      });
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      showToast({
        type: 'warning',
        title: 'Pick a Recipe or Describe a Scene',
        message: 'Choose one of the 1-click starter recipes or enter a prompt to generate your wallpaper.',
      });
      return;
    }

    try {
      setIsGenerating(true);
      setUpscaleStage('generating');
      setGeneratedWallpaper(null);

      const token = localStorage.getItem('mywp_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const resp = await fetch('/api/ai/generate-wallpaper', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt,
          stylePreset,
          aspectRatio,
          negativePrompt: negativePrompt.trim() || undefined,
          customApiKey: customApiKey.trim() || undefined,
          characterId: effectiveActiveCharacters[0]?.id || undefined,
          characterIds: effectiveActiveCharacters.length > 0 ? effectiveActiveCharacters.map((c) => c.id) : undefined,
          charactersPayload: effectiveActiveCharacters.length > 0 ? effectiveActiveCharacters : undefined,
          clothingPrompt: clothingPrompt.trim() || undefined,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        if (data.needCredits) {
          setQuota((prev) => (prev ? { ...prev, remaining: 0, credits: 0, needCredits: true } : null));
          if (!currentUser) {
            setAuthModalTab('signup');
            setIsAuthModalOpen(true);
          }
        }
        throw new Error(data.error || 'Failed to generate wallpaper');
      }

      if (data.wallpaper) {
        let createdWp: Wallpaper = { ...data.wallpaper, status: 'Draft' as any };

        // Automatic GPU WebGL2 Lanczos-3 & Organic Micro-Detail 4K Pipeline
        if (autoUpscale4k) {
          try {
            setUpscaleStage('upscaling');
            setUpscaleProgress(10);
            setUpscaleStageText('De-blocking & initializing GPU 4K Lanczos-3 engine...');

            const origW = data.wallpaper.width || 1376;
            const origH = data.wallpaper.height || 768;
            const cfg = getStudioUpscaleConfig(stylePreset, aspectRatio, origW, origH);

            const imageSource = data.wallpaper.base64
              ? (data.wallpaper.base64.startsWith('data:') ? data.wallpaper.base64 : `data:image/jpeg;base64,${data.wallpaper.base64}`)
              : data.wallpaper.url;

            const upscaleRes = await upscaleWallpaper(imageSource, {
              scale: 2,
              targetWidth: cfg.targetW,
              targetHeight: cfg.targetH,
              sharpness: cfg.sharpness,
              contrast: cfg.contrast,
              denoise: cfg.denoise,
              microGrain: cfg.microGrain,
              fitMode: 'cover',
              format: 'jpeg',
              onProgress: (stage, percent) => {
                setUpscaleProgress(percent);
                setUpscaleStageText(stage);
              },
            });

            // Convert upscaled blob to base64
            const upscaledBase64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(upscaleRes.blob);
            });

            // Persist 4K binary buffer to server and update SQLite resolution tier
            const upscaleHeaders: Record<string, string> = {
              'Content-Type': upscaleRes.blob.type || 'image/jpeg',
            };
            if (headers['Authorization']) upscaleHeaders['Authorization'] = headers['Authorization'];
            const upscaleQs = new URLSearchParams({
              width: String(upscaleRes.width),
              height: String(upscaleRes.height),
              resolutionTier: '4K',
            });

            const upscaleResp = await fetch(`/api/ai/my-wallpapers/${encodeURIComponent(data.wallpaper.id)}/upscale?${upscaleQs.toString()}`, {
              method: 'PUT',
              headers: upscaleHeaders,
              body: upscaleRes.blob,
            });

            if (upscaleResp.ok) {
              const upscaleData = await upscaleResp.json();
              if (upscaleData.wallpaper) {
                createdWp = { ...upscaleData.wallpaper, base64: upscaledBase64, status: 'Draft' as any };
                registerPreviewBlobUrl(createdWp.url, upscaledBase64);
                if (createdWp.thumbnail) {
                  registerPreviewBlobUrl(createdWp.thumbnail, upscaledBase64);
                }
              }
            } else {
              // Local fallback if server update endpoint returned an error
              createdWp = {
                ...createdWp,
                width: upscaleRes.width,
                height: upscaleRes.height,
                resolution_tier: '4K',
                file_size_formatted: upscaleRes.fileSizeFormatted,
                url: upscaleRes.blobUrl,
              };
            }
          } catch (upscaleErr) {
            console.warn('[AutoUpscale] Upscaling step notice, using base generation:', upscaleErr);
          }
        }

        setGeneratedWallpaper(createdWp);
        setIsViewingActiveCanvas(false);
        setMyCreations((prev) => [createdWp, ...prev.filter((w) => w.id !== createdWp.id)]);
        try {
          const storedIdsRaw = localStorage.getItem('mywp_ai_created_ids');
          const storedIds: string[] = storedIdsRaw ? JSON.parse(storedIdsRaw) : [];
          if (!storedIds.includes(createdWp.id)) {
            storedIds.unshift(createdWp.id);
            localStorage.setItem('mywp_ai_created_ids', JSON.stringify(storedIds.slice(0, 100)));
          }
        } catch {}

        if (createdWp.base64) {
          registerPreviewBlobUrl(createdWp.url, createdWp.base64);
          if (createdWp.thumbnail) {
            registerPreviewBlobUrl(createdWp.thumbnail, createdWp.base64);
          }
        } else if (data.wallpaper.base64) {
          registerPreviewBlobUrl(data.wallpaper.url, data.wallpaper.base64);
          if (data.wallpaper.thumbnail) {
            registerPreviewBlobUrl(data.wallpaper.thumbnail, data.wallpaper.base64);
          }
        }

        if (data.quota) setQuota(data.quota);
        if (data.credits !== undefined) updateUserCredits(data.credits);

        showToast({
          type: 'success',
          title: autoUpscale4k ? '4K AI Wallpaper Created & Upscaled!' : (data.usedCredit ? 'AI Wallpaper Created (1 Credit Used)' : 'AI Wallpaper Generated!'),
          message: autoUpscale4k
            ? `Calibrated in native 4K UHD (${createdWp.width} × ${createdWp.height}) and saved to your private AI creations gallery.`
            : 'Saved privately in your personal AI studio creations. Use the "Publish" button below whenever you want to share it to the main gallery.',
        });
      }
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Generation Failed',
        message: err.message || 'Could not generate wallpaper. Please check your prompt or API key.',
      });
    } finally {
      setIsGenerating(false);
      setUpscaleStage('idle');
      setUpscaleProgress(0);
      setUpscaleStageText('');
    }
  };

  return (
    <div
      className={
        embedded
          ? `flex-1 min-h-0 flex flex-col w-full h-full overflow-hidden animate-fadeIn ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-[#E5E9EE] text-[#1E293B]'
                : 'dark-immersion-scope bg-[#050A15] text-slate-100'
            }`
          : `${getStudioBannerWindowClass(theme)} animate-fadeIn`
      }
    >
      {/* Header Bar */}
      <div className={`flex items-center justify-between px-4 sm:px-8 py-3.5 border-b backdrop-blur-md shrink-0 ${
        (theme === 'light' || theme === 'passive') ? 'bg-[#F8FAFC] border-slate-300 text-slate-900 shadow-xs' : 'bg-[#0A1224]/95 border-white/10 text-white'
      }`}>
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shadow-md ${
              (theme === 'light' || theme === 'passive') ? 'bg-purple-100 border-purple-300 text-purple-700' : 'bg-purple-500/20 border-purple-500/40 text-purple-400'
            }`}>
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className={`text-base font-bold tracking-tight flex items-center gap-2 ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                }`}>
                  AI Wallpaper Studio
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold border ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-purple-100 text-purple-800 border-purple-300'
                      : 'bg-gradient-to-r from-purple-500/20 to-cyan-500/20 text-purple-300 border-purple-500/40'
                  }`}>
                    Gemini Powered
                  </span>
                </h2>
              </div>
              <p className={`text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
                Generate high-resolution desktop wallpapers tailored to your exact display ratio
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Daily Quota Badge */}
            {quota && (
              <div className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border text-xs font-mono ${
                (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-300 text-slate-800 shadow-xs' : 'bg-white/5 border-white/10 text-slate-300'
              }`}>
                <span className={`text-[11px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>Free:</span>
                <span className={quota.isAdmin ? ((theme === 'light' || theme === 'passive') ? 'text-amber-600 font-bold' : 'text-amber-400 font-bold') : quota.remaining > 0 ? ((theme === 'light' || theme === 'passive') ? 'text-emerald-700 font-bold' : 'text-emerald-400 font-bold') : ((theme === 'light' || theme === 'passive') ? 'text-slate-500 font-bold' : 'text-slate-500 font-bold')}>
                  {quota.isAdmin ? 'Unlimited' : `${quota.remaining}/${quota.max}`}
                </span>
              </div>
            )}

            {/* AI Credits Badge & Buy Button */}
            <div className="flex items-center gap-1.5">
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border text-xs font-mono ${
                (theme === 'light' || theme === 'passive') ? 'bg-purple-100 border-purple-300 text-purple-900' : 'bg-purple-500/15 border-purple-500/30 text-purple-200'
              }`}>
                <Zap className="w-3.5 h-3.5 text-purple-600 fill-purple-600 dark:text-purple-400 dark:fill-purple-400" />
                <span className="font-bold">{currentUser?.ai_credits ?? 0}</span>
                <span className={`hidden sm:inline ${(theme === 'light' || theme === 'passive') ? 'text-purple-700' : 'text-purple-300/70'}`}>Credits</span>
              </div>

              <button
                type="button"
                onClick={() => setIsCreditModalOpen(true)}
                className="px-2.5 py-1 rounded-[8px] bg-gradient-to-r from-[#0A84FF] to-[#5E5CE6] hover:from-[#0077ED] hover:to-[#4D4BD1] text-white text-xs font-semibold shadow-md flex items-center gap-1 transition-all cursor-pointer"
              >
                <CreditCard className="w-3 h-3" />
                <span>+ Buy Credits</span>
              </button>
            </div>

            {!embedded && (
              <button
                onClick={() => setIsAiStudioOpen(false)}
                className="vault-btn !h-8 !w-8 !p-0"
                title="Close AI Studio"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Admin Bypass Warning Banner */}
        {maintenanceSettings.aiStudio?.enabled && adminBypassSections.aiStudio && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 sm:px-6 py-2 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Admin Bypass Active:</strong> AI Wallpaper Studio is currently turned <strong>OFF</strong> for public visitors. You are previewing in administrator bypass mode.
              </span>
            </span>
            <button
              onClick={() => toggleAdminBypass('aiStudio')}
              className="px-2.5 py-1 rounded bg-amber-500/30 hover:bg-amber-500/50 text-white font-mono text-[10px] font-bold transition-colors cursor-pointer"
            >
              Lock & View Maintenance Screen
            </button>
          </div>
        )}

        {/* Main Full-Depth Scrollable Body: AI Studio UI at full depth on top + Thumbnails pushed down below */}
        <div
          ref={creationsContainerRef}
          className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 flex flex-col scroll-smooth"
        >
          {/* TOP SECTION: Studio Content Layout (Full natural depth - no internal clipping or jamming) */}
          <div className={`w-full shrink-0 flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x ${
            (theme === 'light' || theme === 'passive') ? 'divide-slate-300 bg-[#F8FAFC]' : 'divide-white/10 bg-[#070D1B]'
          }`}>
            {/* LEFT: Prompt, Style & Controls Panel (Full natural depth - all controls visible without internal scrollbar) */}
            <div className={`w-full lg:w-[480px] xl:w-[520px] shrink-0 p-4 sm:p-6 lg:p-7 space-y-5 ${
              (theme === 'light' || theme === 'passive') ? 'bg-[#F8FAFC] text-[#1E293B]' : 'bg-[#070D1B]/95 text-white'
            }`}>
            {/* Guest Free Trial Banner (2 Free Daily Guest Generations Active!) */}
            {!currentUser && (
              <div className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 shadow-sm ${
                (theme === 'light' || theme === 'passive')
                  ? 'bg-purple-50 border-purple-200 text-purple-900'
                  : 'bg-gradient-to-r from-purple-900/30 via-indigo-900/25 to-blue-900/30 border-purple-500/30 text-white shadow-lg'
              }`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                    (theme === 'light' || theme === 'passive') ? 'bg-purple-100 border-purple-300 text-purple-700' : 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                  }`}>
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className={`text-xs font-bold flex items-center gap-2 flex-wrap ${
                      (theme === 'light' || theme === 'passive') ? 'text-purple-950' : 'text-white'
                    }`}>
                      <span>Guest Free Trial Active</span>
                      <span className={`text-[10px] font-mono font-semibold ${
                        (theme === 'light' || theme === 'passive') ? 'text-purple-700' : 'text-purple-200'
                      }`}>
                        · {quota ? `${quota.remaining} of ${quota.max}` : '2'} free tries today
                      </span>
                    </div>
                    <div className={`text-[11px] truncate ${
                      (theme === 'light' || theme === 'passive') ? 'text-purple-700' : 'text-purple-200/80'
                    }`}>
                      Pick a starter recipe below &amp; try 4K generation now. Join free for 5/day + gallery publishing.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalTab('signup');
                    setIsAuthModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-xs font-bold shrink-0 shadow-md transition-all cursor-pointer whitespace-nowrap"
                >
                  Join Free (5/day)
                </button>
              </div>
            )}

            {/* Saved Character Gallery & Likeness Consistency Shelf */}
            <div className={`p-3.5 rounded-xl border transition-all ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-slate-50/90 border-slate-200'
                : 'bg-[#070C18] border-white/10'
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-purple-500/15 flex items-center justify-center text-purple-400">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                        Saved Character Gallery
                      </span>
                      <span className={`text-[10px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                        · {characters.length} saved {isLoadingCharacters ? '(syncing...)' : ''}
                      </span>
                    </div>
                    <p className={`text-[10px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                      Click a character to select, or type <span className="font-mono text-purple-400">@name</span> in your prompt
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {characters.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setIsCharGalleryGridView((v) => !v)}
                      title={isCharGalleryGridView ? 'Compact shelf view' : 'Expand full character gallery grid'}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                        (theme === 'light' || theme === 'passive')
                          ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                          : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                      }`}
                    >
                      <LayoutGrid className="w-3 h-3" />
                      <span>{isCharGalleryGridView ? 'Shelf' : 'All'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleOpenCreateCharacter}
                    className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-xs transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Character</span>
                  </button>
                </div>
              </div>

              {/* Character Portrait Gallery Cards */}
              <div
                className={
                  isCharGalleryGridView
                    ? 'grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1'
                    : 'flex items-stretch gap-2.5 overflow-x-auto pb-2 pt-0.5'
                }
              >
                {/* Free Prompt / Clear Selection Card */}
                <button
                  type="button"
                  onClick={() => setSelectedCharacterIds([])}
                  className={`${
                    isCharGalleryGridView ? 'w-full' : 'w-[104px] shrink-0'
                  } flex flex-col justify-between p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    effectiveActiveCharacters.length === 0
                      ? (theme === 'light' || theme === 'passive')
                        ? 'bg-white border-purple-600 text-purple-950 shadow-xs ring-1 ring-purple-300'
                        : 'bg-purple-950/30 border-purple-500 text-white ring-1 ring-purple-500/40'
                      : (theme === 'light' || theme === 'passive')
                        ? 'bg-white/80 hover:bg-white border-slate-200 text-slate-600'
                        : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10 text-slate-400'
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-500/15 border border-slate-500/25 flex items-center justify-center text-slate-400 text-[10px] font-bold mb-2">
                    None
                  </div>
                  <div>
                    <div className="font-bold text-[11px] leading-snug">Free Scene</div>
                    <div className="text-[9px] opacity-75 mt-0.5">No locked persona</div>
                  </div>
                </button>

                {/* Saved Character Portrait Cards */}
                {characters.map((char) => {
                  const isSelected = effectiveActiveCharacters.some((c) => c.id === char.id);
                  const isConfirmingDelete = confirmDeleteCharId === char.id;
                  const avatarSrc = resolveCharacterAvatarSrc(char);

                  return (
                    <div
                      key={char.id}
                      onClick={() => handleToggleSelectCharacter(char.id)}
                      className={`${
                        isCharGalleryGridView ? 'w-full' : 'w-[138px] shrink-0'
                      } group relative flex flex-col rounded-xl border overflow-hidden transition-all cursor-pointer ${
                        isSelected
                          ? (theme === 'light' || theme === 'passive')
                            ? 'bg-white border-purple-600 text-slate-900 shadow-sm ring-2 ring-purple-300'
                            : 'bg-[#0F1629] border-purple-400 text-white shadow-md ring-1 ring-purple-500/60'
                          : (theme === 'light' || theme === 'passive')
                            ? 'bg-white hover:border-purple-300 border-slate-200 text-slate-800'
                            : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/10 text-slate-200 hover:border-white/25'
                      }`}
                    >
                      {/* Portrait Image */}
                      <div className="relative aspect-square w-full bg-slate-900 overflow-hidden">
                        <img
                          src={avatarSrc}
                          alt={char.name}
                          onError={(e) => {
                            const fallback = char.avatar_thumb || AVATAR_PRESETS[0];
                            if (e.currentTarget.src !== fallback) {
                              e.currentTarget.src = fallback;
                            }
                          }}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        {isSelected && (
                          <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-md">
                            <Check className="w-3 h-3" />
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2 pt-5 pb-1.5">
                          <div className="font-bold text-[11px] text-white truncate leading-tight">
                            {char.name}
                          </div>
                          <div className="text-[10px] font-mono text-purple-300 truncate">
                            {char.tag}
                          </div>
                        </div>
                      </div>

                      {/* Card Controls: @Insert, Edit/Tweak, Delete */}
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={`px-1.5 py-1.5 flex items-center justify-between gap-1 border-t ${
                          (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-100' : 'bg-black/30 border-white/10'
                        }`}
                      >
                        {isConfirmingDelete ? (
                          <div className="flex items-center justify-between w-full gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteCharacter(char.id)}
                              className="flex-1 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCharId(null)}
                              className={`px-2 py-1 rounded text-[10px] font-medium cursor-pointer ${
                                (theme === 'light' || theme === 'passive') ? 'bg-slate-200 text-slate-700' : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => insertCharacterMentionIntoPrompt(char)}
                              title={`Insert ${char.tag} into prompt`}
                              className={`px-1.5 py-1 rounded text-[10px] font-mono font-semibold transition-colors cursor-pointer ${
                                (theme === 'light' || theme === 'passive')
                                  ? 'bg-purple-50 hover:bg-purple-100 text-purple-800'
                                  : 'bg-purple-500/15 hover:bg-purple-500/30 text-purple-300'
                              }`}
                            >
                              @Use
                            </button>
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={(e) => handleOpenEditCharacter(char, e)}
                                title="Edit & tweak character look"
                                className={`p-1 rounded transition-colors cursor-pointer ${
                                  (theme === 'light' || theme === 'passive')
                                    ? 'hover:bg-slate-200 text-slate-600'
                                    : 'hover:bg-white/15 text-slate-300 hover:text-white'
                                }`}
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCharId(char.id)}
                                title="Delete character"
                                className={`p-1 rounded transition-colors cursor-pointer ${
                                  (theme === 'light' || theme === 'passive')
                                    ? 'hover:bg-rose-100 text-slate-400 hover:text-rose-600'
                                    : 'hover:bg-rose-500/20 text-slate-400 hover:text-rose-400'
                                }`}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active Character(s) Likeness Lock & Outfit Bar */}
              {effectiveActiveCharacters.length > 0 && activeCharacter && (
                <div className={`mt-2.5 pt-2.5 border-t space-y-2.5 animate-fadeIn ${
                  (theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {effectiveActiveCharacters.map((char) => (
                        <div
                          key={char.id}
                          className={`flex items-center gap-2 px-2 py-1 rounded-lg border text-xs ${
                            (theme === 'light' || theme === 'passive')
                              ? 'bg-white border-purple-200 text-slate-900'
                              : 'bg-white/5 border-purple-500/30 text-white'
                          }`}
                        >
                          <img
                            src={resolveCharacterAvatarSrc(char)}
                            alt={char.name}
                            className="w-5 h-5 rounded-full object-cover"
                          />
                          <span className="font-semibold text-[11px]">{char.name}</span>
                          <span className="text-[10px] font-mono text-purple-400">{char.tag}</span>
                          <button
                            type="button"
                            onClick={() => handleOpenEditCharacter(char)}
                            title="Tweak character"
                            className="text-slate-400 hover:text-purple-400 cursor-pointer"
                          >
                            <Edit2 className="w-2.5 h-2.5" />
                          </button>
                          {selectedCharacterIds.includes(char.id) && (
                            <button
                              type="button"
                              onClick={() => handleToggleSelectCharacter(char.id)}
                              title="Deselect"
                              className="text-slate-400 hover:text-rose-400 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {selectedCharacterIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCharacterIds([])}
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded transition-colors cursor-pointer ${
                          (theme === 'light' || theme === 'passive') ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Clear Selection
                      </button>
                    )}
                  </div>

                  {/* Custom Clothing / Outfit Input & Preset Chips */}
                  <div className={`p-2.5 rounded-lg border space-y-1.5 ${
                    (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-200' : 'bg-black/30 border-white/10'
                  }`}>
                    <div className="flex items-center justify-between">
                      <label className={`text-[11px] font-bold flex items-center gap-1.5 ${
                        (theme === 'light' || theme === 'passive') ? 'text-indigo-900' : 'text-indigo-300'
                      }`}>
                        <Shirt className="w-3 h-3 text-indigo-400" />
                        <span>Outfit for {activeCharacter.name} in this Scene</span>
                      </label>
                      {clothingPrompt && (
                        <button
                          type="button"
                          onClick={() => setClothingPrompt('')}
                          className="text-[10px] text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          Use Default Outfit
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      value={clothingPrompt}
                      onChange={(e) => setClothingPrompt(e.target.value)}
                      placeholder={`e.g. wearing a glowing cyber-trenchcoat, or pick a quick outfit below...`}
                      className={`w-full px-2.5 py-1.5 rounded-md text-xs transition-all focus:outline-none ${
                        (theme === 'light' || theme === 'passive')
                          ? 'bg-slate-50 border border-slate-300 text-slate-900 focus:bg-white focus:border-indigo-500'
                          : 'bg-white/5 border border-white/15 text-white placeholder-slate-500 focus:border-indigo-400'
                      }`}
                    />

                    <div className="flex items-center gap-1 overflow-x-auto py-0.5 no-scrollbar">
                      <span className={`text-[9px] font-mono shrink-0 ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                        Outfits:
                      </span>
                      {QUICK_CLOTHING_PRESETS.map((item, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setClothingPrompt(item.prompt)}
                          className={`px-2 py-0.5 rounded text-[10px] whitespace-nowrap transition-colors shrink-0 cursor-pointer border ${
                            clothingPrompt === item.prompt
                              ? 'bg-indigo-600 text-white border-indigo-500 font-bold'
                              : (theme === 'light' || theme === 'passive')
                                ? 'bg-white hover:bg-indigo-50 border-slate-300 text-slate-700'
                                : 'bg-white/5 hover:bg-indigo-500/20 border-white/10 text-slate-300'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Prompt Input Box with Live @name Autocomplete */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-200'
                }`}>
                  <Wand2 className="w-3.5 h-3.5 text-purple-500" />
                  Wallpaper Prompt Concept
                </label>
                <div className="flex items-center gap-3">
                  {characters.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextPrompt = prompt.endsWith(' ') || !prompt ? `${prompt}@` : `${prompt} @`;
                        setPrompt(nextPrompt);
                        setMentionQuery('');
                        setMentionRange({ start: nextPrompt.length - 1, end: nextPrompt.length });
                        setMentionHighlightIndex(0);
                        requestAnimationFrame(() => promptTextareaRef.current?.focus());
                      }}
                      className={`text-[11px] font-mono font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                        (theme === 'light' || theme === 'passive') ? 'text-indigo-700 hover:text-indigo-950' : 'text-indigo-300 hover:text-white'
                      }`}
                      title="Insert a saved @character into your prompt"
                    >
                      <AtSign className="w-3 h-3" />
                      <span>Mention Character</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleEnhancePrompt}
                    disabled={isEnhancing || !prompt.trim()}
                    className={`text-[11px] font-semibold flex items-center gap-1 disabled:opacity-40 transition-colors cursor-pointer ${
                      (theme === 'light' || theme === 'passive') ? 'text-purple-700 hover:text-purple-950 font-bold' : 'text-purple-300 hover:text-white'
                    }`}
                    title="Use Gemini AI to expand your idea into 3 desktop wallpaper art directions"
                  >
                    {isEnhancing ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3 text-purple-500" />
                    )}
                    <span>Enhance with AI</span>
                  </button>
                </div>
              </div>

              <div className="relative">
                <textarea
                  ref={promptTextareaRef}
                  value={prompt}
                  onChange={handlePromptChangeWithMentions}
                  onKeyDown={(e) => {
                    if (mentionQuery !== null && mentionSuggestions.length > 0) {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setMentionHighlightIndex((idx) => (idx + 1) % mentionSuggestions.length);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setMentionHighlightIndex((idx) => (idx - 1 + mentionSuggestions.length) % mentionSuggestions.length);
                      } else if (e.key === 'Enter' || e.key === 'Tab') {
                        e.preventDefault();
                        const chosen = mentionSuggestions[mentionHighlightIndex] || mentionSuggestions[0];
                        if (chosen) insertCharacterMentionIntoPrompt(chosen, mentionRange);
                      } else if (e.key === 'Escape') {
                        setMentionQuery(null);
                        setMentionRange(null);
                      }
                    }
                  }}
                  placeholder="Type @ to pick a saved character (e.g. @Aria standing on a neon rooftop at dusk) or describe any wallpaper scene..."
                  rows={3}
                  className={`w-full rounded-[10px] p-3 text-xs sm:text-sm transition-all resize-none shadow-xs focus:outline-none ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-purple-600 focus:ring-2 focus:ring-purple-100'
                      : 'bg-[#050A14] border border-white/15 text-white placeholder-slate-500 focus:border-purple-500 focus:ring-1 focus:ring-purple-500'
                  }`}
                />

                {/* Live @Character Mention Autocomplete Dropdown */}
                {mentionQuery !== null && mentionSuggestions.length > 0 && (
                  <div
                    className={`absolute left-0 right-0 z-30 mt-1 rounded-xl border shadow-2xl overflow-hidden max-h-56 overflow-y-auto ${
                      (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-200' : 'bg-[#0B1222] border-purple-500/40'
                    }`}
                  >
                    <div className={`px-3 py-1.5 text-[10px] font-semibold border-b flex items-center justify-between ${
                      (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-100 text-slate-500' : 'bg-black/30 border-white/10 text-slate-400'
                    }`}>
                      <span>Select saved character to insert</span>
                      <span>↑↓ Enter</span>
                    </div>
                    {mentionSuggestions.map((char, idx) => {
                      const isActiveRow = idx === mentionHighlightIndex;
                      return (
                        <button
                          key={char.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            insertCharacterMentionIntoPrompt(char, mentionRange);
                          }}
                          className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                            isActiveRow
                              ? (theme === 'light' || theme === 'passive')
                                ? 'bg-purple-50 text-slate-900'
                                : 'bg-purple-600/25 text-white'
                              : (theme === 'light' || theme === 'passive')
                                ? 'hover:bg-slate-50 text-slate-800'
                                : 'hover:bg-white/5 text-slate-200'
                          }`}
                        >
                          <img
                            src={resolveCharacterAvatarSrc(char)}
                            alt={char.name}
                            className="w-8 h-8 rounded-lg object-cover shrink-0 border border-purple-500/40"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold truncate">{char.name}</span>
                              <span className="text-[11px] font-mono text-purple-400 font-semibold">{char.tag}</span>
                            </div>
                            <p className={`text-[10px] truncate ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                              {char.appearance}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Enhanced Prompt Variation Suggestions */}
              {enhancedVariations.length > 0 && (
                <div className={`p-3 rounded-[10px] space-y-2 animate-fadeIn border ${
                  (theme === 'light' || theme === 'passive') ? 'bg-purple-50 border-purple-200' : 'bg-purple-950/20 border-purple-500/30'
                }`}>
                  <span className={`text-[10px] font-bold uppercase tracking-wider block ${
                    (theme === 'light' || theme === 'passive') ? 'text-purple-900' : 'text-purple-300'
                  }`}>
                    AI Art Direction Suggestions (Click to apply):
                  </span>
                  <div className="space-y-1.5">
                    {enhancedVariations.map((v, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setPrompt(v.prompt);
                          showToast({
                            type: 'info',
                            title: 'Prompt Applied',
                            message: `Adopted "${v.headline || v.style}" art direction.`,
                          });
                        }}
                        className={`w-full text-left p-2 rounded-[8px] border transition-all text-xs group cursor-pointer ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-white hover:bg-purple-100/60 border-purple-200 text-slate-800 shadow-xs'
                            : 'bg-black/40 hover:bg-purple-900/30 border-white/5 hover:border-purple-500/40 text-slate-200'
                        }`}
                      >
                        <div className={`font-bold text-[11px] ${
                          (theme === 'light' || theme === 'passive') ? 'text-purple-800' : 'text-purple-300 group-hover:text-purple-200'
                        }`}>
                          {v.style}: {v.headline}
                        </div>
                        <div className={`text-[10px] line-clamp-2 mt-0.5 ${
                          (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'
                        }`}>
                          {v.prompt}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* One-Click Starter Recipes (Visual Prompt + Style + Aspect Ratio Presets) */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'
                  }`}>
                    1-Click Starter Recipes
                  </span>
                  <span className={`text-[10px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-500'}`}>
                    Sets prompt, style &amp; ratio
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    {
                      label: 'Rainy Tokyo Neon',
                      meta: '21:9 · Cyberpunk',
                      style: 'cyberpunk' as AiStylePreset,
                      ratio: '21:9' as const,
                      text: 'Rain-soaked Tokyo back-alley at midnight with wet asphalt reflections, volumetric mist drifting through amber lantern glow, crisp architectural textures, moody cinematic bokeh',
                    },
                    {
                      label: 'OLED Obsidian Glass',
                      meta: '16:9 · OLED Minimal',
                      style: 'minimalist' as AiStylePreset,
                      ratio: '16:9' as const,
                      text: 'Sculptural dark obsidian glass ribbons curved across a pure jet-black void with subtle rim highlights in cobalt blue and brushed titanium texture',
                    },
                    {
                      label: 'Golden Alpine Cabin',
                      meta: '16:9 · Photorealistic',
                      style: 'photorealistic' as AiStylePreset,
                      ratio: '16:9' as const,
                      text: 'Solitary timber A-frame cabin beside a mirror-still glacial alpine lake at golden hour, sunlit Dolomite limestone peaks, pine forest mist, 35mm medium format photography',
                    },
                    {
                      label: 'Orbital Ice Ring',
                      meta: '16:9 · Sci-Fi',
                      style: 'scifi' as AiStylePreset,
                      ratio: '16:9' as const,
                      text: 'Wide view from low orbit above an icy ringed gas giant, crisp solar rim light slicing across crystalline ice rings and atmospheric haze, deep obsidian space',
                    },
                  ].map((recipe) => (
                    <button
                      key={recipe.label}
                      type="button"
                      onClick={() => {
                        setPrompt(recipe.text);
                        setStylePreset(recipe.style);
                        setAspectRatio(recipe.ratio);
                        showToast({
                          type: 'info',
                          title: `Loaded "${recipe.label}"`,
                          message: 'Click Generate below to create it in 4K UHD.',
                        });
                      }}
                      className={`p-2 rounded-[8px] border text-left transition-all cursor-pointer ${
                        (theme === 'light' || theme === 'passive')
                          ? 'bg-white hover:bg-purple-50 border-slate-300 hover:border-purple-400 text-slate-800 shadow-xs'
                          : 'bg-[#050A14] hover:bg-purple-500/15 border-white/10 hover:border-purple-500/40 text-slate-200'
                      }`}
                    >
                      <div className="text-[11px] font-bold truncate">{recipe.label}</div>
                      <div className={`text-[10px] font-mono truncate ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                        {recipe.meta}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Idea Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto py-1 no-scrollbar">
                <span className={`text-[10px] font-mono shrink-0 ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                }`}>More ideas:</span>
                {PROMPT_SUGGESTIONS.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPrompt(s)}
                    className={`px-2 py-1 rounded-[6px] border text-[10px] whitespace-nowrap transition-colors shrink-0 cursor-pointer ${
                      (theme === 'light' || theme === 'passive')
                        ? 'bg-white hover:bg-purple-50 border-slate-300 text-slate-700 hover:text-purple-900 hover:border-purple-300 shadow-xs'
                        : 'bg-white/5 hover:bg-purple-500/20 hover:border-purple-500/40 border border-white/10 text-slate-300'
                    }`}
                  >
                    {s.slice(0, 32)}...
                  </button>
                ))}
              </div>
            </div>

            {/* Display Aspect Ratio Selector */}
            <div className="space-y-2">
              <label className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-200'
              }`}>
                <Monitor className="w-3.5 h-3.5 text-[#0A84FF]" />
                Display Aspect Ratio &amp; Hardware Lock
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: '16:9', label: '16:9 Landscape', sub: 'Native 1376×768 (4K Upscale)', icon: Monitor },
                  { id: '21:9', label: '21:9 Ultrawide', sub: 'Cinematic Ultrawide', icon: Layers },
                  { id: '9:16', label: '9:16 Portrait', sub: 'Native 768×1376 (Mobile)', icon: Smartphone },
                  { id: '1:1', label: '1:1 Square', sub: 'Native 1024×1024 (Avatar)', icon: Maximize2 },
                ].map((ar) => (
                  <button
                    key={ar.id}
                    type="button"
                    onClick={() => setAspectRatio(ar.id as any)}
                    className={`p-2.5 rounded-[10px] border text-left transition-all cursor-pointer ${
                      aspectRatio === ar.id
                        ? (theme === 'light' || theme === 'passive')
                          ? 'bg-blue-50 border-[#2563EB] text-[#1D4ED8] shadow-sm ring-1 ring-[#2563EB]'
                          : 'bg-[#0A84FF]/20 border-[#0A84FF] text-white shadow-md'
                        : (theme === 'light' || theme === 'passive')
                          ? 'bg-white border-slate-300 text-slate-800 hover:border-slate-400 hover:bg-slate-50 shadow-xs'
                          : 'bg-[#050A14] border-white/10 text-slate-300 hover:border-white/20 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <ar.icon className={`w-3.5 h-3.5 ${
                        aspectRatio === ar.id ? 'text-[#0A84FF]' : (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                      }`} />
                      <span className={`font-mono font-bold text-[10px] ${
                        (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                      }`}>{ar.id}</span>
                    </div>
                    <div className={`text-xs font-bold ${
                      aspectRatio === ar.id && (theme === 'light' || theme === 'passive') ? 'text-[#1D4ED8]' : (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                    }`}>{ar.label}</div>
                    <div className={`text-[10px] font-mono mt-0.5 ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                    }`}>{ar.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Auto 4K UHD Upscale Toggle */}
            <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-all ${
              autoUpscale4k
                ? (theme === 'light' || theme === 'passive')
                  ? 'bg-blue-50/80 border-blue-300 shadow-xs'
                  : 'bg-blue-950/30 border-blue-500/40 shadow-md shadow-blue-950/20'
                : (theme === 'light' || theme === 'passive')
                  ? 'bg-white border-slate-200'
                  : 'bg-white/5 border-white/10'
            }`}>
              <div className="flex items-start gap-2.5">
                <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                  autoUpscale4k
                    ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-500/30'
                    : (theme === 'light' || theme === 'passive') ? 'bg-slate-200 text-slate-500' : 'bg-white/10 text-slate-400'
                }`}>
                  <Maximize2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                    }`}>Auto 4K Lifelike Super-Sample</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded font-bold uppercase bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                      GPU WebGL2 · 4K
                    </span>
                  </div>
                  <p className={`text-[11px] mt-0.5 leading-snug ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'
                  }`}>
                    De-blocks compression artifacts, runs 36-tap GPU Lanczos-3, and synthesizes multi-scale clarity &amp; natural film grain.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = !autoUpscale4k;
                  setAutoUpscale4k(next);
                  localStorage.setItem('mywp_ai_auto_upscale_4k', String(next));
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  autoUpscale4k ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
                role="switch"
                aria-checked={autoUpscale4k}
                title="Toggle automatic 4K upscaling"
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    autoUpscale4k ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Aesthetic Style Presets */}
            <div className="space-y-2">
              <label className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-200'
              }`}>
                <Palette className="w-3.5 h-3.5 text-amber-500" />
                Aesthetic Style Presets
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {STYLE_OPTIONS.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setStylePreset(style.id)}
                    className={`p-2.5 rounded-[10px] border text-left transition-all relative overflow-hidden cursor-pointer ${
                      stylePreset === style.id
                        ? (theme === 'light' || theme === 'passive')
                          ? 'bg-purple-50 border-purple-600 text-purple-950 shadow-sm ring-1 ring-purple-600'
                          : 'bg-purple-950/40 border-purple-400 text-white shadow-lg ring-1 ring-purple-400'
                        : (theme === 'light' || theme === 'passive')
                          ? 'bg-white border-slate-300 text-slate-800 hover:border-purple-400 hover:bg-purple-50/50 shadow-xs'
                          : 'bg-[#050A14] border-white/10 text-slate-300 hover:border-white/20 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`w-2 h-2 rounded-full bg-gradient-to-r ${style.iconBg}`} />
                      <span className={`text-[9px] px-1 py-0.2 rounded font-mono ${
                        (theme === 'light' || theme === 'passive') ? 'bg-slate-100 text-slate-700 border border-slate-200 font-semibold' : 'bg-white/10 text-slate-300'
                      }`}>
                        {style.badge}
                      </span>
                    </div>
                    <div className={`text-xs font-bold truncate ${
                      stylePreset === style.id && (theme === 'light' || theme === 'passive') ? 'text-purple-950' : (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                    }`}>{style.name}</div>
                    <div className={`text-[9px] line-clamp-2 mt-0.5 leading-tight ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'
                    }`}>
                      {style.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Advanced & Negative Prompt Toggle */}
            <div className={`border-t pt-3 space-y-3 ${
              (theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'
            }`}>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className={`flex items-center justify-between w-full text-xs font-semibold cursor-pointer ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-700 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  Advanced Settings &amp; Negative Prompt
                </span>
                {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showAdvanced && (
                <div className={`space-y-3 p-3 rounded-[10px] text-xs animate-fadeIn border ${
                  (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-300 shadow-xs' : 'bg-black/40 border-white/10'
                }`}>
                  <div>
                    <label className={`text-[11px] font-bold block mb-1 ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-300'
                    }`}>
                      Negative Prompt (Elements to avoid)
                    </label>
                    <input
                      type="text"
                      value={negativePrompt}
                      onChange={(e) => setNegativePrompt(e.target.value)}
                      placeholder="e.g. blurry, cluttered, text, watermark, oversaturated, deformed"
                      className={`w-full rounded-[8px] p-2 text-xs focus:outline-none ${
                        (theme === 'light' || theme === 'passive')
                          ? 'bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-purple-600 focus:bg-white'
                          : 'bg-[#050A14] border border-white/15 text-white placeholder-slate-500 focus:border-purple-500'
                      }`}
                    />
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowApiKeyInput(!showApiKeyInput)}
                      className={`text-[11px] flex items-center gap-1 cursor-pointer ${
                        (theme === 'light' || theme === 'passive') ? 'text-slate-600 hover:text-purple-700 font-medium' : 'text-slate-400 hover:text-purple-300'
                      }`}
                    >
                      <Key className="w-3 h-3 text-purple-500" />
                      <span>Custom Gemini API Key (Optional BYOK for unlimited generation)</span>
                    </button>

                    {showApiKeyInput && (
                      <div className="mt-1.5 space-y-1">
                        <input
                          type="password"
                          value={customApiKey}
                          onChange={(e) => setCustomApiKey(e.target.value)}
                          placeholder="Paste AI Studio / Google Cloud API Key..."
                          className={`w-full rounded-[8px] p-2 text-xs font-mono focus:outline-none ${
                            (theme === 'light' || theme === 'passive')
                              ? 'bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-purple-600 focus:bg-white'
                              : 'bg-[#050A14] border border-white/15 text-white placeholder-slate-600 focus:border-purple-500'
                          }`}
                        />
                        <p className={`text-[10px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                          If provided, this key overrides the server key and bypasses daily quota limits.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Generation Status & Credit Usage Indicator */}
            {quota && !quota.isAdmin && !customApiKey && (
              <div className="pt-2">
                {quota.remaining > 0 ? (
                  <div className={`flex items-center justify-between text-[11px] font-mono px-1 pb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'
                  }`}>
                    <span className="flex items-center gap-1 text-emerald-600 font-bold dark:text-emerald-400">
                      <CheckCircle2 className="w-3 h-3" />
                      Free daily quota active
                    </span>
                    <span>{quota.remaining} of {quota.max} free remaining</span>
                  </div>
                ) : (currentUser?.ai_credits ?? 0) > 0 ? (
                  <div className={`flex items-center justify-between text-[11px] font-mono px-1 pb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-purple-900' : 'text-purple-200'
                  }`}>
                    <span className="flex items-center gap-1 text-purple-600 font-bold dark:text-purple-400">
                      <Zap className="w-3 h-3 fill-purple-600 dark:fill-purple-400" />
                      Using 1 AI Credit
                    </span>
                    <span>{currentUser?.ai_credits} credits available</span>
                  </div>
                ) : (
                  <div className={`p-3 mb-2 rounded-xl flex items-center justify-between gap-3 text-xs border ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-amber-50 border-amber-300 text-amber-900 shadow-xs'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  }`}>
                    <div className="space-y-0.5">
                      <p className={`font-semibold ${(theme === 'light' || theme === 'passive') ? 'text-amber-900' : 'text-amber-300'}`}>Daily limit reached</p>
                      <p className={`text-[11px] ${(theme === 'light' || theme === 'passive') ? 'text-amber-800' : 'text-amber-200/70'}`}>
                        Get an AI Credit Pack to keep creating instantly.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsCreditModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#0A84FF] to-[#5E5CE6] text-white font-bold text-xs shrink-0 flex items-center gap-1 shadow-md hover:brightness-110 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5 fill-white" />
                      <span>Buy Credits</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Primary Generation Action */}
            <div className="pt-1">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating || !prompt.trim()}
                className="vault-btn-primary w-full !h-11 text-sm font-bold shadow-xl shadow-purple-900/30 bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-cyan-300" />
                    <span>
                      {upscaleStage === 'upscaling' ? 'Upscaling to 4K UHD...' : 'Synthesizing AI Wallpaper...'}
                    </span>
                  </>
                ) : !currentUser ? (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>
                      {autoUpscale4k
                        ? 'Try Free Guest 4K Generation'
                        : 'Try Free Guest Generation'}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>{autoUpscale4k ? 'Generate & Auto-Upscale to 4K' : 'Generate High-Resolution Wallpaper'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* RIGHT: Expansive 4K Canvas & Action Deck (Sticky on desktop to keep preview visible while configuring) */}
          <div className={`flex-1 min-w-0 p-4 sm:p-6 lg:p-7 flex flex-col justify-between relative min-h-[520px] lg:min-h-[680px] lg:sticky lg:top-0 lg:self-start ${
            (theme === 'light' || theme === 'passive') ? 'bg-[#EEF2F6] text-slate-900' : 'bg-[#030610] text-white'
          }`}>
            {isGenerating || isAmending || isPolishing4k ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-5 min-h-[420px]">
                <div className="relative">
                  <div className={`w-24 h-24 rounded-3xl border-2 flex items-center justify-center animate-pulse shadow-2xl ${
                    upscaleStage === 'upscaling'
                      ? 'bg-blue-600/20 border-blue-400 text-blue-400'
                      : (theme === 'light' || theme === 'passive') ? 'bg-purple-100 border-purple-400 text-purple-700' : 'bg-purple-500/10 border-purple-500/40 text-purple-400'
                  }`}>
                    {upscaleStage === 'upscaling' ? (
                      <Maximize2 className="w-12 h-12 text-blue-400 animate-bounce" />
                    ) : (
                      <Sparkles className="w-12 h-12 animate-spin" />
                    )}
                  </div>
                  <div className={`absolute inset-0 rounded-3xl blur-2xl -z-10 ${
                    upscaleStage === 'upscaling' ? 'bg-blue-500/30' : 'bg-purple-500/25'
                  }`} />
                </div>

                <div className="space-y-3 max-w-md w-full">
                  <div className="flex items-center justify-center gap-2">
                    <h3 className={`text-base font-bold tracking-wide ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                    }`}>
                      {upscaleStage === 'upscaling'
                        ? 'Super-Sampling & Upscaling to 4K UHD...'
                        : isAmending
                          ? 'Applying Prompt Changes to Your Wallpaper...'
                          : 'Synthesizing AI Wallpaper...'}
                    </h3>
                    {upscaleStage === 'upscaling' && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                        Lanczos3
                      </span>
                    )}
                  </div>

                  {upscaleStage === 'upscaling' ? (
                    <div className="space-y-2 w-full pt-1 px-4">
                      <div className="w-full bg-slate-300 dark:bg-white/10 rounded-full h-2.5 overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-blue-500 via-indigo-500 to-cyan-400 h-2.5 rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(12, upscaleProgress)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-400">
                        <span className="truncate max-w-[260px]">{upscaleStageText || 'Reconstructing 4K high-frequency textures...'}</span>
                        <span className="font-bold text-blue-500">{upscaleProgress}%</span>
                      </div>
                    </div>
                  ) : (
                    <p className={`text-xs font-mono animate-fadeIn transition-all ${
                      (theme === 'light' || theme === 'passive') ? 'text-purple-800' : 'text-purple-300'
                    }`}>
                      {isAmending
                        ? `Amending "${generatedWallpaper?.title || 'selected creation'}" while preserving scene continuity...`
                        : tips[generationTipIndex]}
                    </p>
                  )}
                </div>
              </div>
            ) : generatedWallpaper ? (
              <div className="w-full flex-1 flex flex-col justify-between animate-fadeIn gap-3">
                {/* Top Info Bar: Wallpaper title, prompt summary, specs & Amend button */}
                <div className={`px-3 py-2 rounded-xl border shrink-0 flex flex-wrap items-center justify-between gap-2.5 ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-white border-slate-300 text-slate-900 shadow-xs'
                    : 'bg-black/60 border-white/15 text-white'
                }`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className={`text-sm sm:text-base font-bold truncate ${
                        (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                      }`}>
                        {generatedWallpaper.title}
                      </h3>
                      {isViewingActiveCanvas ? (
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide shrink-0 border ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                            : 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200'
                        }`}>
                          {isCanvasEdited ? 'Live Edited Canvas' : 'Gallery Wallpaper'}
                        </span>
                      ) : (
                        <span className={`text-[11px] font-medium shrink-0 ${
                          (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                        }`}>
                          · {stylePreset}
                        </span>
                      )}
                    </div>
                    <p className={`text-[11px] truncate mt-0.5 ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'
                    }`}>
                      {isViewingActiveCanvas
                        ? 'Loaded from MyDesktop Studio — enter an amendment prompt below to remix, restyle, or add characters.'
                        : (generatedWallpaper.description || prompt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {hasSyncableActiveCanvas && embeddedWallpaper && !isViewingActiveCanvas && (
                      <button
                        type="button"
                        onClick={() => loadActiveDesktopShopCanvas(embeddedWallpaper, true)}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-indigo-50 hover:bg-indigo-100 border-indigo-300 text-indigo-800'
                            : 'bg-indigo-500/20 hover:bg-indigo-500/30 border-indigo-400/40 text-indigo-200'
                        }`}
                        title="Load your active MyDesktop Studio / Gallery canvas into AI Studio to amend it"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Use Active Canvas</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handlePolishLifelike4k}
                      disabled={isPolishing4k}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                        (theme === 'light' || theme === 'passive')
                          ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                          : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/40 text-emerald-300'
                      }`}
                      title={
                        isViewingActiveCanvas
                          ? 'Open in 4K / 8K Upscaler workspace'
                          : 'Re-process this wallpaper with GPU WebGL2 De-Block + Lanczos-3 + Organic Film Grain ($0 cost)'
                      }
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isViewingActiveCanvas ? '4K Upscaler' : 'Lifelike 4K Polish'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsAmendOpen((prev) => {
                          const next = !prev;
                          if (next) {
                            setTimeout(() => {
                              amendPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                              amendTextareaRef.current?.focus();
                            }, 120);
                          }
                          return next;
                        });
                      }}
                      className={`px-3 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        isAmendOpen
                          ? 'bg-purple-600 text-white border-purple-500 shadow-sm'
                          : (theme === 'light' || theme === 'passive')
                            ? 'bg-purple-50 hover:bg-purple-100 border-purple-300 text-purple-800'
                            : 'bg-purple-500/20 hover:bg-purple-500/30 border-purple-400/40 text-purple-200'
                      }`}
                      title="Enter new prompts to amend or modify this wallpaper"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>{isAmendOpen ? 'Hide Amend Box' : 'Amend Image'}</span>
                    </button>

                    <span className={`text-xs font-mono tabular-nums ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'
                    }`}>
                      {generatedWallpaper.width} × {generatedWallpaper.height} · {aspectRatio}
                    </span>
                  </div>
                </div>

                {/* Big Preview Image Frame (Definite stage height prevents 0px percentage collapse inside auto-height studio layout) */}
                <div className="w-full h-[320px] sm:h-[400px] lg:h-[470px] xl:h-[510px] flex items-center justify-center relative py-1">
                  <div className="relative w-full h-full rounded-2xl overflow-hidden border border-purple-500/30 shadow-2xl bg-[#050811] flex items-center justify-center p-1.5 sm:p-2">
                    <img
                      key={`${generatedWallpaper.id}-${previewDisplayUrl}`}
                      src={previewDisplayUrl || resolveWallpaperImageUrl(generatedWallpaper.thumbnail || generatedWallpaper.url)}
                      alt={generatedWallpaper.title}
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.dataset.fallbackApplied) return;
                        target.dataset.fallbackApplied = '1';
                        const fallbackThumb =
                          resolveWallpaperImageUrl(generatedWallpaper.thumbnail) || generatedWallpaper.thumbnail;
                        if (fallbackThumb && target.src !== fallbackThumb) {
                          target.src = fallbackThumb;
                        }
                      }}
                      className="w-full h-full object-contain rounded-xl block select-none"
                    />
                  </div>
                </div>

                {/* Amend / Modify Selected AI Creation Prompt Drawer */}
                <div ref={amendPanelRef} className="w-full shrink-0">
                  {!isAmendOpen ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsAmendOpen(true);
                        setTimeout(() => amendTextareaRef.current?.focus(), 100);
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                        (theme === 'light' || theme === 'passive')
                          ? 'bg-white hover:bg-purple-50/60 border-slate-300 hover:border-purple-300 text-slate-800'
                          : 'bg-[#090F20] hover:bg-[#0E162D] border-purple-500/30 hover:border-purple-400/50 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Wand2 className="w-4 h-4 text-purple-400 shrink-0" />
                        <span className="text-xs font-semibold truncate">
                          Want to tweak this image? Click here to enter a prompt and amend "{generatedWallpaper.title}"
                        </span>
                      </div>
                      <span className="text-xs font-bold text-purple-500 dark:text-purple-300 shrink-0">
                        Amend Wallpaper →
                      </span>
                    </button>
                  ) : (
                    <div className={`p-3.5 rounded-xl border space-y-2.5 transition-all ${
                      (theme === 'light' || theme === 'passive')
                        ? 'bg-white border-purple-300 text-slate-900 shadow-sm'
                        : 'bg-[#080E1E] border-purple-500/40 text-white shadow-lg'
                    }`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold flex items-center gap-1.5">
                            <Wand2 className="w-3.5 h-3.5 text-purple-400" />
                            <span>
                              {isViewingActiveCanvas
                                ? `AI Amend Active Wallpaper: ${generatedWallpaper.title}`
                                : `Amend Selected Wallpaper: ${generatedWallpaper.title}`}
                            </span>
                          </div>
                          <p className={`text-[11px] mt-0.5 ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                            {isViewingActiveCanvas
                              ? 'Describe what to transform (lighting, sky, atmosphere, outfit, objects, or @characters). Saves as a new 4K creation you can load straight back into the Layer Editor.'
                              : 'Describe what to change (lighting, background, outfit, weather, or type @name). Saves as a new 4K creation so your original stays safe.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsAmendOpen(false)}
                          className={`px-2 py-1 rounded text-xs font-medium cursor-pointer ${
                            (theme === 'light' || theme === 'passive') ? 'text-slate-500 hover:bg-slate-100' : 'text-slate-400 hover:bg-white/10'
                          }`}
                        >
                          Close
                        </button>
                      </div>

                      <div className="relative">
                        <textarea
                          ref={amendTextareaRef}
                          rows={2}
                          value={amendPrompt}
                          onChange={handleAmendPromptChangeWithMentions}
                          onKeyDown={(e) => {
                            if (amendMentionSuggestions.length > 0 && amendMentionRange) {
                              if (e.key === 'ArrowDown') {
                                e.preventDefault();
                                setAmendMentionHighlightIndex((i) => (i + 1) % amendMentionSuggestions.length);
                                return;
                              }
                              if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                setAmendMentionHighlightIndex((i) => (i - 1 + amendMentionSuggestions.length) % amendMentionSuggestions.length);
                                return;
                              }
                              if (e.key === 'Enter' || e.key === 'Tab') {
                                e.preventDefault();
                                const chosen = amendMentionSuggestions[amendMentionHighlightIndex] || amendMentionSuggestions[0];
                                if (chosen) insertCharacterMentionIntoAmendPrompt(chosen, amendMentionRange);
                                return;
                              }
                              if (e.key === 'Escape') {
                                setAmendMentionQuery(null);
                                setAmendMentionRange(null);
                                return;
                              }
                            } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                              e.preventDefault();
                              handleApplyAmendment(false);
                            }
                          }}
                          placeholder='e.g. "Change the background to a warm sunset beach", "Change outfit to a black leather jacket", or "Add @Sam standing beside her"...'
                          className={`w-full rounded-lg p-2.5 text-xs leading-relaxed resize-none focus:outline-none ${
                            (theme === 'light' || theme === 'passive')
                              ? 'bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-purple-600 focus:bg-white'
                              : 'bg-[#040812] border border-white/15 text-white placeholder-slate-500 focus:border-purple-400'
                          }`}
                        />

                        {/* @Character Autocomplete Popover inside Amend Input */}
                        {amendMentionSuggestions.length > 0 && amendMentionRange && (
                          <div className={`absolute left-0 right-0 bottom-full mb-1.5 z-40 rounded-xl border shadow-2xl overflow-hidden max-h-48 overflow-y-auto ${
                            (theme === 'light' || theme === 'passive')
                              ? 'bg-white border-slate-300 text-slate-900'
                              : 'bg-[#0B1326] border-purple-500/40 text-white'
                          }`}>
                            {amendMentionSuggestions.map((char, idx) => (
                              <button
                                key={char.id}
                                type="button"
                                onMouseDown={(ev) => {
                                  ev.preventDefault();
                                  insertCharacterMentionIntoAmendPrompt(char, amendMentionRange);
                                }}
                                className={`w-full px-3 py-2 flex items-center gap-2.5 text-left text-xs transition-colors cursor-pointer ${
                                  idx === amendMentionHighlightIndex
                                    ? (theme === 'light' || theme === 'passive')
                                      ? 'bg-purple-50 text-purple-950'
                                      : 'bg-purple-600/25 text-white'
                                    : (theme === 'light' || theme === 'passive')
                                      ? 'hover:bg-slate-50'
                                      : 'hover:bg-white/5'
                                }`}
                              >
                                <img
                                  src={resolveCharacterAvatarSrc(char)}
                                  alt={char.name}
                                  className="w-7 h-7 rounded-md object-cover shrink-0 bg-slate-800"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="font-bold truncate">{char.name}</div>
                                  <div className="text-[10px] font-mono text-purple-400 truncate">{char.tag}</div>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Quick Amendment Starters + Saved @Character Quick Insert + Apply Button */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                          {QUICK_AMEND_PRESETS.map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() =>
                                setAmendPrompt((prev) =>
                                  prev.trim() ? `${prev.trim()}, ${preset.prompt.toLowerCase()}` : preset.prompt
                                )
                              }
                              className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                                (theme === 'light' || theme === 'passive')
                                  ? 'bg-slate-50 hover:bg-purple-50 border-slate-200 hover:border-purple-300 text-slate-700'
                                  : 'bg-white/5 hover:bg-purple-500/20 border-white/10 hover:border-purple-400/40 text-slate-300 hover:text-white'
                              }`}
                            >
                              + {preset.label}
                            </button>
                          ))}
                          {characters.slice(0, 4).map((char) => (
                            <button
                              key={char.id}
                              type="button"
                              onClick={() => insertCharacterMentionIntoAmendPrompt(char)}
                              className={`px-2 py-1 rounded-md border text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                                (theme === 'light' || theme === 'passive')
                                  ? 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-800'
                                  : 'bg-purple-500/15 hover:bg-purple-500/25 border-purple-500/30 text-purple-300'
                              }`}
                              title={`Insert ${char.name} (${char.tag}) into amendment prompt`}
                            >
                              {char.tag}
                            </button>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleApplyAmendment(false)}
                            disabled={isAmending || !amendPrompt.trim()}
                            className={`px-3.5 py-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-all disabled:opacity-50 whitespace-nowrap ${
                              (theme === 'light' || theme === 'passive')
                                ? 'bg-white hover:bg-purple-50 border-purple-300 text-purple-800 shadow-xs'
                                : 'bg-purple-500/15 hover:bg-purple-500/25 border-purple-400/40 text-purple-100'
                            }`}
                            title="Apply changes quickly without 4K upscaling so you can stack more edits before upscaling"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>Apply Changes</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleApplyAmendment(true)}
                            disabled={isAmending || !amendPrompt.trim()}
                            className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            title="Apply changes and immediately upscale the result to 4K UHD"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Apply &amp; 4K Upscale</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Workflow Tools Grid */}
                <div className={`pt-2 border-t shrink-0 ${
                  (theme === 'light' || theme === 'passive') ? 'border-slate-300' : 'border-white/10'
                }`}>
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
                    <div className={`grid grid-cols-2 ${embedded ? 'sm:grid-cols-6' : 'sm:grid-cols-5'} gap-2 w-full sm:flex-1`}>
                      {embedded && onSendToEditor && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const src = previewDisplayUrl || generatedWallpaper.url;
                              onSendToEditor(src, generatedWallpaper.title || 'AI Wallpaper', 'replace');
                            }}
                            className="!h-9 text-xs font-bold rounded-lg border bg-gradient-to-r from-[#2563EB] to-[#4F46E5] hover:from-[#1D4ED8] hover:to-[#4338CA] border-indigo-400/60 text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-all"
                            title="Open this AI creation directly in MyDesktop Studio Editor"
                          >
                            <Sliders className="w-3.5 h-3.5 text-white" />
                            <span>Edit Canvas</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const src = previewDisplayUrl || generatedWallpaper.url;
                              onSendToEditor(src, generatedWallpaper.title || 'AI Layer', 'layer');
                            }}
                            className={`!h-9 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all ${
                              (theme === 'light' || theme === 'passive')
                                ? 'bg-white hover:bg-indigo-50 border-slate-300 text-slate-800 hover:text-indigo-700 hover:border-indigo-300'
                                : 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200 hover:bg-indigo-500/30'
                            }`}
                            title="Place this AI image on top of your current MyDesktop Studio layer stack"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>+ As Layer</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (embedded && onSwitchWorkspace) {
                            onSwitchWorkspace('simulator', generatedWallpaper);
                            return;
                          }
                          setMockupWallpaper(generatedWallpaper);
                          setIsAiStudioOpen(false);
                        }}
                        className={`!h-9 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-white hover:bg-blue-50 border-slate-300 text-slate-800 hover:text-blue-700 hover:border-blue-300'
                            : 'bg-[#0A84FF]/20 border-[#0A84FF]/40 text-white hover:bg-[#0A84FF]/30'
                        }`}
                        title="Test how Windows 11, macOS, and mobile icons look over this wallpaper"
                      >
                        <Monitor className="w-3.5 h-3.5 text-[#0A84FF]" />
                        <span>Test Setup</span>
                      </button>

                      {!embedded && (
                        <button
                          type="button"
                          onClick={() => {
                            setCropperWallpaper(generatedWallpaper);
                            setIsAiStudioOpen(false);
                          }}
                          className={`!h-9 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all ${
                            (theme === 'light' || theme === 'passive')
                              ? 'bg-white hover:bg-purple-50 border-slate-300 text-slate-800 hover:text-purple-700 hover:border-purple-300'
                              : 'bg-purple-950/20 border-purple-500/30 text-purple-300 hover:border-purple-400 hover:bg-purple-900/30'
                          }`}
                          title="Re-frame or crop to exact aspect ratio"
                        >
                          <Crop className="w-3.5 h-3.5" />
                          <span>Adjust Crop</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (embedded && onSwitchWorkspace) {
                            onSwitchWorkspace('multiscreen', generatedWallpaper);
                            return;
                          }
                          openMultiDisplaySplitter(generatedWallpaper);
                          setIsAiStudioOpen(false);
                        }}
                        className={`!h-9 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-white hover:bg-emerald-50 border-slate-300 text-slate-800 hover:text-emerald-700 hover:border-emerald-300'
                            : 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300 hover:border-emerald-400 hover:bg-emerald-900/30'
                        }`}
                        title="Slice across dual and triple monitors with bezel sync"
                      >
                        <Layers className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Multi-Screen</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (embedded && onSwitchWorkspace) {
                            onSwitchWorkspace('upscaler', generatedWallpaper);
                            return;
                          }
                          openUpscaler(generatedWallpaper);
                          setIsAiStudioOpen(false);
                        }}
                        className={`!h-9 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-white hover:bg-amber-50 border-slate-300 text-slate-800 hover:text-amber-700 hover:border-amber-300'
                            : 'bg-amber-950/20 border-amber-500/30 text-amber-300 hover:border-amber-400 hover:bg-amber-900/30'
                        }`}
                        title="Upscale to 4K / 8K with free multi-pass Lanczos3 super-sampling"
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        <span>Upscale</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWallpaper(generatedWallpaper);
                          setIsAiStudioOpen(false);
                        }}
                        className={`!h-9 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 hover:text-slate-900'
                            : 'bg-white/5 border-white/10 text-slate-200 hover:text-white hover:bg-white/10'
                        }`}
                        title="Inspect specs and color palette in full detail view"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Specs</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                      {!isViewingActiveCanvas && (
                        generatedWallpaper.status === 'Approved' ? (
                          <button
                            type="button"
                            onClick={(e) => handleInitiatePublish(generatedWallpaper, e)}
                            disabled={publishingId === generatedWallpaper.id}
                            className={`!h-9 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                              (theme === 'light' || theme === 'passive')
                                ? 'bg-emerald-50 hover:bg-rose-50 border-emerald-300 hover:border-rose-300 text-emerald-800 hover:text-rose-700'
                                : 'bg-emerald-500/15 hover:bg-rose-500/15 border-emerald-500/30 hover:border-rose-500/40 text-emerald-300 hover:text-rose-300'
                            }`}
                            title="Published in main gallery. Click to unpublish and make private."
                          >
                            {publishingId === generatedWallpaper.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            )}
                            <span>Published</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => handleInitiatePublish(generatedWallpaper, e)}
                            disabled={publishingId === generatedWallpaper.id}
                            className="!h-9 px-3.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white border border-blue-400/40 text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-blue-900/30 transition-all cursor-pointer whitespace-nowrap"
                            title="Publish this wallpaper to the site's main public gallery"
                          >
                            {publishingId === generatedWallpaper.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Globe className="w-3.5 h-3.5" />
                            )}
                            <span>Publish to Gallery</span>
                          </button>
                        )
                      )}

                      <a
                        href={resolveWallpaperImageUrl(generatedWallpaper.url) || generatedWallpaper.url}
                        download={generatedWallpaper.original_filename}
                        className="vault-btn-primary !h-9 text-xs font-bold flex items-center justify-center gap-2 px-4 shadow-xl whitespace-nowrap w-full sm:w-auto shrink-0 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download ({generatedWallpaper.width}×{generatedWallpaper.height})</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ) : !currentUser ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
                <div className={`w-20 h-20 rounded-3xl border flex items-center justify-center shadow-xl ${
                  (theme === 'light' || theme === 'passive') ? 'bg-white border-purple-300 text-purple-600' : 'bg-purple-500/10 border-purple-500/30 text-purple-400'
                }`}>
                  <Sparkles className="w-10 h-10" />
                </div>
                <div className="space-y-2 max-w-md">
                  <h3 className={`text-base font-bold ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                  }`}>Try 4K AI Wallpaper Generation Free</h3>
                  <p className={`text-xs leading-relaxed ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'
                  }`}>
                    Pick any Starter Recipe or write a custom prompt on the left, then hit Generate to test our 4K GPU super-sampling pipeline right now—no account required for your first 2 tries.
                  </p>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setPrompt('Rain-soaked Tokyo back-alley at midnight with wet asphalt reflections, volumetric mist drifting through amber lantern glow, crisp architectural textures, moody cinematic bokeh');
                      setStylePreset('cyberpunk');
                      setAspectRatio('21:9');
                    }}
                    className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 ${
                      (theme === 'light' || theme === 'passive')
                        ? 'bg-white hover:bg-purple-50 border-purple-300 text-purple-800'
                        : 'bg-white/10 hover:bg-white/15 border-white/20 text-white'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                    <span>Load Sample Prompt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalTab('signup');
                      setIsAuthModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-xs font-bold shadow-xl cursor-pointer transition-all flex items-center gap-1.5"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Join Free (5/day + Vault)</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
                <div className={`w-20 h-20 rounded-3xl border flex items-center justify-center shadow-md ${
                  (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-300 text-slate-700' : 'bg-white/5 border-white/10 text-slate-400'
                }`}>
                  <Monitor className="w-10 h-10" />
                </div>
                <div className="space-y-2 max-w-md">
                  <h3 className={`text-base font-bold ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-slate-200'
                  }`}>Expanded 4K Preview Canvas</h3>
                  <p className={`text-xs leading-relaxed ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'
                  }`}>
                    Configure your prompt and style on the left, then click Generate. Your high-resolution 4K wallpaper will render here in full glory with 1-click Simulator and Cropper actions.
                  </p>
                </div>
              </div>
            )}

            {/* Bottom Tip */}
            <div className={`pt-3 border-t text-[10px] flex items-center justify-between gap-2 shrink-0 ${
              (theme === 'light' || theme === 'passive') ? 'border-slate-300 text-slate-600' : 'border-white/10 text-slate-400'
            }`}>
              <div className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                <span>All AI wallpapers are generated at native 4K UHD and saved to your local server storage.</span>
              </div>
              <span className={`hidden md:inline font-mono text-[10px] ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-500'
              }`}>
                100% SFW • Prompt Grounded • Ultra-High DPI
              </span>
            </div>
          </div>
        </div>

        {/* PUSHED DOWN GALLERY: Your AI Wallpaper Creations Gallery (Pushed down below full-depth studio UI) */}
        <div className={`w-full shrink-0 border-t transition-all duration-300 flex flex-col ${
          (theme === 'light' || theme === 'passive')
            ? 'bg-[#F1F5F9] border-slate-300 text-slate-800'
            : 'bg-[#070D1B] border-white/10 text-white'
        }`}>
          {/* Gallery Header Bar (Sticky within scroll container so search & count stay handy) */}
          <div className={`sticky top-0 z-30 px-4 sm:px-6 lg:px-8 xl:px-10 h-12 flex items-center justify-between gap-3 shrink-0 border-b select-none backdrop-blur-md ${
            (theme === 'light' || theme === 'passive') ? 'bg-[#F8FAFC]/95 border-slate-200' : 'bg-[#0A1224]/95 border-white/5'
          }`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                (theme === 'light' || theme === 'passive') ? 'bg-purple-100 text-purple-700' : 'bg-purple-500/20 text-purple-300'
              }`}>
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <h3 className={`text-xs sm:text-sm font-bold tracking-tight truncate flex items-center gap-2 ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
              }`}>
                <span>Your AI Creations</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold border ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-purple-100 text-purple-800 border-purple-200'
                    : 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                }`}>
                  {myCreations.length}
                </span>
              </h3>

              {/* Quick Search */}
              {isGalleryExpanded && myCreations.length > 3 && (
                <div className="relative hidden md:block w-48">
                  <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={gallerySearch}
                    onChange={(e) => setGallerySearch(e.target.value)}
                    placeholder="Search creations..."
                    className={`w-full pl-7 pr-6 py-1 rounded-[6px] text-[11px] focus:outline-none transition-all ${
                      (theme === 'light' || theme === 'passive')
                        ? 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-purple-600'
                        : 'bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:border-purple-500'
                    }`}
                  />
                  {gallerySearch && (
                    <button
                      type="button"
                      onClick={() => setGallerySearch('')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-0.5 cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className={`hidden lg:inline text-[10px] font-mono mr-2 ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
              }`}>
                Showing {Math.min(creationsVisibleCount, filteredCreations.length)} of {filteredCreations.length} creations
              </span>

              <button
                type="button"
                onClick={fetchMyCreations}
                disabled={isLoadingCreations}
                className={`p-1.5 rounded-[6px] border text-xs transition-colors cursor-pointer ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-purple-700'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
                title="Refresh creations"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCreations ? 'animate-spin text-purple-500' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setIsGalleryExpanded(!isGalleryExpanded)}
                className={`px-2.5 py-1 rounded-[6px] border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-purple-700'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
                title={isGalleryExpanded ? 'Collapse gallery' : 'Expand gallery'}
              >
                <span className="hidden sm:inline">{isGalleryExpanded ? 'Collapse' : 'Expand'}</span>
                {isGalleryExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Gallery Repeating Grid with Main Gallery Width Restriction & Vertical Continuation */}
          {isGalleryExpanded && (
            <div className="w-full p-4 sm:p-6 lg:p-8 xl:p-10 space-y-6">
              {isLoadingCreations && myCreations.length === 0 ? (
                <div className="flex items-center justify-center w-full py-16 text-xs text-purple-400 gap-2 font-mono">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Loading your AI gallery...</span>
                </div>
              ) : filteredCreations.length === 0 ? (
                myCreations.length === 0 ? (
                  <div className="flex items-center justify-center w-full py-12 text-center">
                    <div className="flex flex-col sm:flex-row items-center gap-4 max-w-lg">
                      <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 ${
                        (theme === 'light' || theme === 'passive') ? 'bg-purple-50 border-purple-200 text-purple-600' : 'bg-purple-500/10 border-purple-500/30 text-purple-400'
                      }`}>
                        <ImageIcon className="w-7 h-7" />
                      </div>
                      <div className="text-left">
                        <div className={`text-sm font-bold ${
                          (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                        }`}>
                          No AI Wallpapers Created Yet
                        </div>
                        <p className={`text-xs leading-relaxed mt-1 ${
                          (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'
                        }`}>
                          Enter a prompt above and click <strong>Generate</strong>. Every high-resolution wallpaper you create will be automatically saved here with 1-click Download, Rename, and Delete.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center w-full py-12 text-center text-xs text-slate-400">
                    No creations match "{gallerySearch}".
                  </div>
                )
              ) : (
                <>
                  {/* Grid layout matching WallpaperGallery (1 col mobile, 2 sm, 3 md, strictly 4 cols lg/xl/2xl) */}
                  <div className={
                    (theme === 'light' || theme === 'passive')
                      ? 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-4'
                      : 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-3.5 sm:gap-4.5'
                  }>
                    {visibleCreations.map((wp) => {
                      const isSelected = generatedWallpaper?.id === wp.id;
                      const isEditingThis = editingWpId === wp.id;
                      const isDeletingThis = deletingWpId === wp.id;

                      return (
                        <div
                          key={wp.id}
                          onClick={() => handleSelectCreation(wp)}
                          className={`vault-card group relative overflow-hidden flex flex-col justify-between cursor-pointer transition-all duration-200 hover:-translate-y-0.5 ${
                            isSelected
                              ? (theme === 'light' || theme === 'passive')
                                ? 'ring-2 ring-[#2563EB] shadow-md'
                                : 'ring-2 ring-purple-500 shadow-xl'
                              : ''
                          }`}
                        >
                          {/* Wallpaper Image Container (matches WallpaperCard h-52 sm:h-56) */}
                          <div className={`relative w-full h-52 sm:h-56 overflow-hidden bg-black shrink-0 ${
                            (theme === 'light' || theme === 'passive') ? 'bg-slate-200' : 'bg-[#070D1B]'
                          }`}>
                            <img
                              src={resolveWallpaperImageUrl(wp.thumbnail || wp.url)}
                              alt={wp.title}
                              loading="lazy"
                              onError={(e) => {
                                const target = e.currentTarget;
                                if (target.dataset.fallbackApplied) return;
                                target.dataset.fallbackApplied = '1';
                                const fallbackThumb = resolveWallpaperImageUrl(wp.thumbnail) || wp.thumbnail;
                                if (fallbackThumb && target.src !== fallbackThumb) {
                                  target.src = fallbackThumb;
                                }
                              }}
                              className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                            />

                            {/* Top Badges */}
                            <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none z-10">
                              {isSelected ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-600 text-white shadow-md flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Active
                                </span>
                              ) : (
                                <span />
                              )}
                              <div className="flex items-center gap-1">
                                {wp.status === 'Approved' ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-600/90 text-white border border-emerald-400/30 flex items-center gap-1 shadow-xs">
                                    <Globe className="w-2.5 h-2.5" />
                                    Public
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-black/80 text-amber-300 border border-amber-400/30 flex items-center gap-1 shadow-xs">
                                    <Lock className="w-2.5 h-2.5" />
                                    Private
                                  </span>
                                )}
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-black/75 backdrop-blur-xs text-white border border-white/15">
                                  {wp.orientation || '4K'}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-900/80 backdrop-blur-xs text-purple-200 border border-purple-400/30 uppercase">
                                  {wp.resolution_tier || '4K'}
                                </span>
                              </div>
                            </div>

                            {/* Hover Overlay: Preview or Amend Into Canvas Action */}
                            <div className="absolute inset-0 bg-black/55 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 px-3">
                              <span className="px-3 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 border border-white/30 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg">
                                <Eye className="w-3.5 h-3.5" />
                                <span>Preview</span>
                              </span>
                              <button
                                type="button"
                                onClick={(e) => handleStartAmendCreation(wp, e)}
                                className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 border border-purple-400/50 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg cursor-pointer"
                              >
                                <Sliders className="w-3.5 h-3.5" />
                                <span>Amend Image</span>
                              </button>
                            </div>
                          </div>

                          {/* Card Content & Action Strip */}
                          <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                            {/* Title & Rename Input */}
                            <div onClick={(e) => e.stopPropagation()} className="h-6 flex items-center">
                              {isEditingThis ? (
                                <form
                                  onSubmit={(e) => handleSaveRename(wp.id, e)}
                                  className="flex items-center gap-1 w-full"
                                >
                                  <input
                                    type="text"
                                    value={editingTitle}
                                    onChange={(e) => setEditingTitle(e.target.value)}
                                    autoFocus
                                    disabled={isRenaming}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape') setEditingWpId(null);
                                    }}
                                    className={`flex-1 min-w-0 px-2 py-0.5 rounded text-xs focus:outline-none ${
                                      (theme === 'light' || theme === 'passive')
                                        ? 'bg-slate-50 border border-purple-600 text-slate-900'
                                        : 'bg-black/60 border border-purple-500 text-white'
                                    }`}
                                  />
                                  <button
                                    type="submit"
                                    disabled={isRenaming}
                                    className="p-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shrink-0"
                                    title="Save title"
                                  >
                                    {isRenaming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingWpId(null)}
                                    className="p-1 rounded bg-slate-500 hover:bg-slate-400 text-white cursor-pointer shrink-0"
                                    title="Cancel"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </form>
                              ) : (
                                <div className="flex items-center justify-between gap-1.5 w-full group/title">
                                  <h4
                                    className={`text-xs font-bold truncate flex-1 ${
                                      (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                                    }`}
                                    title={wp.title}
                                  >
                                    {wp.title}
                                  </h4>
                                  <button
                                    type="button"
                                    onClick={(e) => handleStartRename(wp, e)}
                                    className={`opacity-0 group-hover/title:opacity-100 p-0.5 rounded transition-opacity cursor-pointer shrink-0 ${
                                      (theme === 'light' || theme === 'passive') ? 'text-slate-500 hover:text-purple-700' : 'text-slate-400 hover:text-purple-300'
                                    }`}
                                    title="Rename wallpaper"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Metadata row */}
                            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 h-4">
                              <span className={`flex items-center gap-1.5 ${
                                (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                              }`}>
                                <Clock className="w-3 h-3" />
                                {formatCreationTime(wp.created_at)}
                              </span>
                              <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}>
                                {wp.file_size_formatted || '4K UHD'}
                              </span>
                            </div>

                            {/* Actions Strip: Proportioned with clean buttons */}
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className={`pt-2 border-t flex items-center justify-between gap-1 w-full ${
                                (theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectCreation(wp)}
                                className={`px-2 h-7.5 rounded-md text-xs font-semibold border flex items-center justify-center gap-1 transition-all cursor-pointer shrink-0 ${
                                  isSelected
                                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                                    : (theme === 'light' || theme === 'passive')
                                      ? 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-900'
                                      : 'bg-purple-500/10 hover:bg-purple-500/20 border-purple-500/30 text-purple-300'
                                }`}
                                title="Load into 4K Studio & adopt prompt"
                              >
                                <Wand2 className="w-3 h-3" />
                                <span>{isSelected ? 'Active' : 'Use'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => handleStartAmendCreation(wp, e)}
                                className={`px-2 h-7.5 rounded-md text-xs font-semibold border flex items-center justify-center gap-1 transition-all cursor-pointer shrink-0 ${
                                  isSelected && isAmendOpen
                                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                                    : (theme === 'light' || theme === 'passive')
                                      ? 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-900'
                                      : 'bg-indigo-500/15 hover:bg-indigo-500/25 border-indigo-400/30 text-indigo-200'
                                }`}
                                title="Select this creation and enter new prompts to amend the image"
                              >
                                <Sliders className="w-3 h-3" />
                                <span>Amend</span>
                              </button>

                              {/* Publish to Gallery Option */}
                              <button
                                type="button"
                                onClick={(e) => handleInitiatePublish(wp, e)}
                                disabled={publishingId === wp.id}
                                className={`flex-1 h-7.5 px-2 rounded-md border text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer min-w-0 ${
                                  wp.status === 'Approved'
                                    ? (theme === 'light' || theme === 'passive')
                                      ? 'bg-emerald-50 hover:bg-rose-50 border-emerald-300 hover:border-rose-300 text-emerald-800 hover:text-rose-700'
                                      : 'bg-emerald-500/15 hover:bg-rose-500/15 border-emerald-500/30 hover:border-rose-500/40 text-emerald-300 hover:text-rose-300'
                                    : (theme === 'light' || theme === 'passive')
                                      ? 'bg-blue-50 hover:bg-blue-100 border-blue-300 text-blue-700 hover:text-blue-800'
                                      : 'bg-blue-600/20 hover:bg-blue-600/30 border-blue-500/40 text-blue-300 hover:text-white'
                                }`}
                                title={wp.status === 'Approved' ? 'Published in main gallery (Click to unpublish)' : 'Publish this wallpaper to the main public gallery'}
                              >
                                {publishingId === wp.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                ) : wp.status === 'Approved' ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                ) : (
                                  <Globe className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                )}
                                <span className="truncate">{wp.status === 'Approved' ? 'Public' : 'Publish'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => handleDownloadCreation(wp, e)}
                                className={`h-7.5 w-7.5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                  (theme === 'light' || theme === 'passive')
                                    ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 hover:text-slate-900'
                                    : 'bg-white/5 hover:bg-white/15 border-white/10 text-slate-300 hover:text-white'
                                }`}
                                title={`Download 4K original (${wp.file_size_formatted || 'Original'})`}
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (embedded && onSwitchWorkspace) {
                                    onSwitchWorkspace('upscaler', wp);
                                    return;
                                  }
                                  openUpscaler(wp);
                                  setIsAiStudioOpen(false);
                                }}
                                className={`h-7.5 w-7.5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                  (theme === 'light' || theme === 'passive')
                                    ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-700'
                                    : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-400'
                                }`}
                                title="Upscale to 4K / 8K with free micro-contrast super-sampling"
                              >
                                <Zap className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={(e) => handleStartRename(wp, e)}
                                className={`h-7.5 w-7.5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                  (theme === 'light' || theme === 'passive')
                                    ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 hover:text-slate-900'
                                    : 'bg-white/5 hover:bg-white/15 border-white/10 text-slate-300 hover:text-white'
                                }`}
                                title="Rename wallpaper"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={(e) => handleDeletePrompt(wp, e)}
                                className={`h-7.5 w-7.5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                  (theme === 'light' || theme === 'passive')
                                    ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
                                    : 'bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30 text-rose-400'
                                }`}
                                title="Delete wallpaper"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Delete Confirmation Over-card Scrim */}
                          {isDeletingThis && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute inset-0 bg-black/90 backdrop-blur-xs rounded-xl p-3 flex flex-col items-center justify-center text-center space-y-2 z-30 animate-fadeIn"
                            >
                              <div className="w-8 h-8 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
                                <Trash2 className="w-4 h-4 animate-pulse" />
                              </div>
                              <div>
                                <div className="text-xs font-bold text-white">Delete Wallpaper?</div>
                                <div className="text-[10px] text-slate-400">Permanently removes file from gallery.</div>
                              </div>
                              <div className="flex items-center gap-1.5 w-full pt-1">
                                <button
                                  type="button"
                                  onClick={(e) => handleConfirmDelete(wp.id, e)}
                                  disabled={isDeleting}
                                  className="flex-1 py-1 rounded-[6px] bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1"
                                >
                                  {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <span>Delete</span>}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingWpId(null)}
                                  className="flex-1 py-1 rounded-[6px] bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-semibold transition-all cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Infinite Scroll Sentinel */}
                  <div ref={creationsSentinelRef} className="h-6 w-full pointer-events-none" />

                  {/* Show More & Infinite Scroll Controls Area */}
                  <div className="mt-8 mb-4 flex flex-col items-center justify-center gap-3">
                    {creationsVisibleCount < filteredCreations.length ? (
                      <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-md justify-center">
                        <button
                          onClick={handleLoadMoreCreations}
                          disabled={isLoadingMoreCreations}
                          className={`vault-btn !h-10 !px-6 !text-sm font-bold !border-[#0A84FF]/60 hover:!border-[#0A84FF] shadow-lg cursor-pointer flex items-center gap-2.5 transition-all ${
                            (theme === 'light' || theme === 'passive')
                              ? 'text-slate-900 hover:!bg-blue-50/80'
                              : 'text-white hover:!bg-[#0A84FF]/20'
                          }`}
                        >
                          {isLoadingMoreCreations ? (
                            <>
                              <Loader2 className="w-4 h-4 text-[#409CFF] animate-spin" />
                              <span>Loading more creations...</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-4 h-4 text-[#409CFF]" />
                              <span>Show More Creations</span>
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
                                (theme === 'light' || theme === 'passive')
                                  ? 'bg-slate-100 text-slate-700 border border-slate-200'
                                  : 'bg-white/10 text-slate-300'
                              }`}>
                                {creationsVisibleCount} of {filteredCreations.length}
                              </span>
                            </>
                          )}
                        </button>

                        {/* Infinite Scroll Indicator / Manual Activation Toggle */}
                        <button
                          onClick={() => setIsCreationsInfiniteScrollActive((prev) => !prev)}
                          className={`vault-btn !h-10 !px-3.5 text-xs flex items-center gap-2 transition-all ${
                            isCreationsInfiniteScrollActive ? 'vault-btn-active' : ''
                          }`}
                          title={
                            isCreationsInfiniteScrollActive
                              ? 'Infinite scroll is active (auto-loads as you scroll)'
                              : 'Click to enable auto-loading as you scroll'
                          }
                        >
                          <InfinityIcon
                            className={`w-4 h-4 ${
                              isCreationsInfiniteScrollActive ? 'text-[#0A84FF]' : 'text-slate-400'
                            }`}
                          />
                          <span>
                            {isCreationsInfiniteScrollActive ? 'Infinite scroll on' : 'Infinite scroll'}
                          </span>
                          {isCreationsInfiniteScrollActive && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                        </button>
                      </div>
                    ) : filteredCreations.length > creationsBatchSize ? (
                      <div className="vault-panel p-3.5 w-full max-w-lg text-center flex items-center justify-between gap-4">
                        <div className="text-left">
                          <p className="text-xs font-semibold text-white">
                            Showing all {filteredCreations.length} creations
                          </p>
                          <p className="text-[11px] text-slate-400">
                            You've reached the end of your AI creations gallery.
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            if (creationsContainerRef.current) {
                              creationsContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                            }
                          }}
                          className="vault-btn !h-8 !px-3 text-xs flex items-center gap-1.5 shrink-0"
                        >
                          <ArrowUp className="w-3.5 h-3.5 text-[#409CFF]" />
                          <span>Back to top</span>
                        </button>
                      </div>
                    ) : null}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

        {/* ======================================================== */}
        {/* PUBLISH TO GALLERY: CATEGORY SELECTION MODAL */}
        {/* ======================================================== */}
        {publishModalWp && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
            <div className={`relative w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col ${
              (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-300' : 'bg-[#090E1A] border-white/15'
            }`}>
              {/* Header */}
              <div className={`px-5 py-4 border-b flex items-center justify-between shrink-0 ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.03] border-white/10'
              }`}>
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className={`text-base font-bold ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                      Publish to Gallery
                    </h3>
                    <p className={`text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                      Choose a category for this AI wallpaper before publishing
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPublishModalWp(null)}
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                    (theme === 'light' || theme === 'passive') ? 'hover:bg-slate-200 border-slate-300 text-slate-600' : 'hover:bg-white/10 border-white/10 text-slate-300'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-5 space-y-4">
                {/* Wallpaper Preview Snippet */}
                <div className={`flex items-center gap-3 p-3 rounded-xl border ${
                  (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'bg-black/30 border-white/10'
                }`}>
                  <img
                    src={
                      resolveWallpaperImageUrl(publishModalWp.url) ||
                      (publishModalWp as any).base64 ||
                      publishModalWp.url
                    }
                    alt={publishModalWp.title}
                    className="w-20 h-12 rounded-lg object-cover border border-white/10 shadow-sm shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h4 className={`text-xs font-bold truncate ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                      {publishModalWp.title || 'Untitled AI Wallpaper'}
                    </h4>
                    <p className={`text-[11px] truncate ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                      {publishModalWp.width}x{publishModalWp.height} · AI Generated
                    </p>
                  </div>
                </div>

                {/* Category Selection Grid */}
                <div>
                  <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}>
                    Select Category <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {aiCategoriesTree.map((cat) => {
                      const isChosen = chosenPublishCatId === cat.id;
                      const helperText =
                        cat.id === 'people'
                          ? 'Portraits, figures, avatars'
                          : cat.id === 'vehicles-and-transport'
                          ? 'Cars, planes, futuristic transit'
                          : cat.id === 'animals-and-creatures'
                          ? 'Wildlife, mythical beasts'
                          : cat.id === 'landscapes'
                          ? 'Nature, mountains, environments'
                          : cat.id === 'space'
                          ? 'Cosmos, nebulae, galaxies'
                          : cat.id === 'sci-fi'
                          ? 'Cyberpunk, robots, future tech'
                          : cat.description || 'AI Wallpaper Category';
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setChosenPublishCatId(cat.id)}
                          className={`p-3 rounded-xl border text-left flex flex-col items-start gap-1.5 transition-all cursor-pointer ${
                            isChosen
                              ? 'bg-blue-600/15 border-blue-500 ring-2 ring-blue-500/40 text-blue-400'
                              : (theme === 'light' || theme === 'passive')
                              ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                              : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-xs font-bold truncate">{cat.name}</span>
                            {isChosen && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                          </div>
                          <span className={`text-[10px] line-clamp-1 ${isChosen ? 'text-blue-400/80' : 'text-slate-400'}`}>
                            {helperText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={`text-xs p-3 rounded-xl border ${
                  (theme === 'light' || theme === 'passive') ? 'bg-amber-50/80 border-amber-200 text-amber-800' : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                }`}>
                  💡 Wallpapers published to the gallery are immediately visible to all visitors browsing under your selected category.
                </div>
              </div>

              {/* Footer */}
              <div className={`px-5 py-3.5 border-t flex items-center justify-end gap-2.5 ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.03] border-white/10'
              }`}>
                <button
                  type="button"
                  onClick={() => setPublishModalWp(null)}
                  className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    (theme === 'light' || theme === 'passive') ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-white/10 hover:bg-white/15 text-slate-300'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (publishModalWp) {
                      handleConfirmPublishWithCategory(publishModalWp, chosenPublishCatId);
                    }
                  }}
                  disabled={!chosenPublishCatId || publishingId === publishModalWp.id}
                  className="px-5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {publishingId === publishModalWp.id ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Publishing...</span>
                    </>
                  ) : (
                    <>
                      <Globe className="w-3.5 h-3.5" />
                      <span>Publish to Main Gallery</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* ITERATIVE CHARACTER WORKSHOP & GALLERY EDITOR MODAL */}
        {/* ======================================================== */}
        {isCharacterModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
            <div className={`relative w-full max-w-4xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
              (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-300' : 'bg-[#090E1A] border-white/15'
            }`}>
              {/* Header */}
              <div className={`px-5 py-4 border-b flex items-center justify-between shrink-0 ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'bg-[#060A14] border-white/10'
              }`}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-600 flex items-center justify-center text-white shadow-sm">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className={`text-base font-bold ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                      {editingCharacter && editingCharacter.user_id !== 'global'
                        ? `Edit & Tweak ${editingCharacter.name}`
                        : editingCharacter
                          ? `Customize ${editingCharacter.name} as New Character`
                          : 'Character Studio Workshop'}
                    </h3>
                    <p className={`text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                      Generate their portrait, tweak details until you are happy, then save to your Character Gallery
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCharacterModalOpen(false)}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    (theme === 'light' || theme === 'passive') ? 'hover:bg-slate-200 text-slate-500' : 'hover:bg-white/10 text-slate-400'
                  }`}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Two-Column Workshop Body */}
              <form onSubmit={handleSaveCharacter} className="flex-1 overflow-y-auto p-5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* LEFT COLUMN: Character Identity & Physical Likeness */}
                  <div className="lg:col-span-7 space-y-4 text-xs sm:text-sm">
                    {/* Name & @Tag */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={`block font-bold mb-1 text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
                          Character Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={characterForm.name}
                          onChange={(e) => {
                            const newName = e.target.value;
                            const prevAuto = buildAutoTagFromName(characterForm.name);
                            const nextAuto = buildAutoTagFromName(newName);
                            setCharacterForm((prev) => ({
                              ...prev,
                              name: newName,
                              tag: !prev.tag || prev.tag === prevAuto ? nextAuto : prev.tag,
                            }));
                          }}
                          placeholder="e.g. Samantha Reed, Kaelen"
                          className={`w-full px-3 py-2 rounded-lg border transition-all text-xs focus:outline-none ${
                            (theme === 'light' || theme === 'passive')
                              ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-purple-600'
                              : 'bg-white/5 border-white/15 text-white focus:border-purple-500'
                          }`}
                        />
                      </div>

                      <div>
                        <label className={`block font-bold mb-1 text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
                          Prompt @Handle
                        </label>
                        <input
                          type="text"
                          value={characterForm.tag}
                          onChange={(e) => setCharacterForm((prev) => ({ ...prev, tag: e.target.value }))}
                          placeholder="@Samantha"
                          className={`w-full px-3 py-2 rounded-lg border font-mono transition-all text-xs focus:outline-none ${
                            (theme === 'light' || theme === 'passive')
                              ? 'bg-slate-50 border-slate-300 text-purple-900 focus:bg-white focus:border-purple-600'
                              : 'bg-white/5 border-white/15 text-purple-300 focus:border-purple-500'
                          }`}
                        />
                        <p className={`text-[10px] mt-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                          Type <span className="font-mono text-purple-400">{characterForm.tag || '@Name'}</span> in any wallpaper prompt to reuse them
                        </p>
                      </div>
                    </div>

                    {/* Archetype & Art Style */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={`block font-bold mb-1 text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
                          Archetype / Gender
                        </label>
                        <select
                          value={characterForm.gender_or_type}
                          onChange={(e) => setCharacterForm((prev) => ({ ...prev, gender_or_type: e.target.value }))}
                          className={`w-full px-3 py-2 rounded-lg border transition-all text-xs focus:outline-none ${
                            (theme === 'light' || theme === 'passive')
                              ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-purple-600'
                              : 'bg-[#0E1526] border-white/15 text-white focus:border-purple-500'
                          }`}
                        >
                          <option value="Female">Female</option>
                          <option value="Male">Male</option>
                          <option value="Androgynous">Androgynous / Non-Binary</option>
                          <option value="Cyborg / Android">Cyborg / Android</option>
                          <option value="Fantasy Being">Fantasy Being (Elf, Mage)</option>
                          <option value="Creature / Mascot">Creature / Mascot</option>
                        </select>
                      </div>

                      <div>
                        <label className={`block font-bold mb-1 text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
                          Preferred Art Style
                        </label>
                        <select
                          value={characterForm.art_style}
                          onChange={(e) => setCharacterForm((prev) => ({ ...prev, art_style: e.target.value as any }))}
                          className={`w-full px-3 py-2 rounded-lg border transition-all text-xs focus:outline-none ${
                            (theme === 'light' || theme === 'passive')
                              ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-purple-600'
                              : 'bg-[#0E1526] border-white/15 text-white focus:border-purple-500'
                          }`}
                        >
                          <option value="photorealistic">Photorealistic (8K Camera)</option>
                          <option value="cyberpunk">Cyberpunk Neon</option>
                          <option value="anime">Anime & Painterly</option>
                          <option value="synthwave">Synthwave 80s</option>
                          <option value="oled">OLED Pure Black</option>
                          <option value="octane_3d">3D Octane Render</option>
                          <option value="scifi">Sci-Fi Space</option>
                          <option value="minimalist">Minimalist</option>
                        </select>
                      </div>
                    </div>

                    {/* Physical Likeness Description */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className={`block font-bold text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
                          Physical Likeness & Facial Details <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-[10px] text-slate-400">Face · Hair · Eyes · Build</span>
                      </div>
                      <textarea
                        rows={4}
                        required
                        value={characterForm.appearance}
                        onChange={(e) => setCharacterForm((prev) => ({ ...prev, appearance: e.target.value }))}
                        placeholder="Describe face shape, eye color, hair color & style, skin tone, age, build, and unique traits (e.g. freckles, glasses, scar, cybernetic implants)..."
                        className={`w-full p-2.5 rounded-lg border text-xs resize-none transition-all focus:outline-none ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-purple-600'
                            : 'bg-white/5 border-white/15 text-white placeholder-slate-500 focus:border-purple-500'
                        }`}
                      />

                      {/* Quick Feature Buttons */}
                      <div className="mt-2 flex flex-wrap gap-1 items-center">
                        <span className={`text-[10px] mr-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                          Add trait:
                        </span>
                        {APPEARANCE_TRAIT_TAGS.map((trait, tIdx) => (
                          <button
                            key={tIdx}
                            type="button"
                            onClick={() => {
                              setCharacterForm((prev) => ({
                                ...prev,
                                appearance: prev.appearance.trim()
                                  ? `${prev.appearance.trim()}, ${trait}`
                                  : trait,
                              }));
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                              (theme === 'light' || theme === 'passive')
                                ? 'bg-white hover:bg-purple-50 border-slate-200 text-slate-700 hover:border-purple-300'
                                : 'bg-white/5 hover:bg-purple-900/40 border-white/10 text-slate-300 hover:border-purple-500/50'
                            }`}
                          >
                            +{trait}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Default Fallback Outfit */}
                    <div>
                      <label className={`block font-bold mb-1 text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
                        Default Signature Outfit
                      </label>
                      <input
                        type="text"
                        value={characterForm.default_outfit}
                        onChange={(e) => setCharacterForm((prev) => ({ ...prev, default_outfit: e.target.value }))}
                        placeholder="e.g. Charcoal bomber jacket over white tee, dark cargo trousers"
                        className={`w-full px-3 py-2 rounded-lg border transition-all text-xs focus:outline-none ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-purple-600'
                            : 'bg-white/5 border-white/15 text-white focus:border-purple-500'
                        }`}
                      />
                      <p className={`text-[10px] mt-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                        Used automatically whenever your wallpaper prompt doesn't specify different clothing.
                      </p>
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Live Portrait Stage, Iterative Tweak Controls & Variations History */}
                  <div className="lg:col-span-5 flex flex-col gap-3">
                    <div className={`p-3.5 rounded-xl border space-y-3 ${
                      (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'bg-[#050913] border-white/10'
                    }`}>
                      {/* Large 1:1 Portrait Stage */}
                      <div className="relative aspect-square w-full max-w-[260px] mx-auto rounded-xl overflow-hidden border border-white/15 bg-slate-900 shadow-lg">
                        <img
                          src={workshopPreviewDataUrl || resolveCharacterAvatarSrc(characterForm.avatar_url, characterForm.avatar_thumb)}
                          alt={characterForm.name || 'Character Preview'}
                          className="w-full h-full object-cover"
                        />
                        {isGeneratingPortrait && (
                          <div className="absolute inset-0 bg-black/70 backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-white p-4 text-center">
                            <Loader2 className="w-7 h-7 animate-spin text-purple-400" />
                            <span className="text-xs font-semibold">Rendering character portrait...</span>
                          </div>
                        )}
                      </div>

                      {/* Generate Fresh Look + Upload Photo Row */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleGeneratePortrait('fresh')}
                          disabled={isGeneratingPortrait || !characterForm.appearance.trim()}
                          className="flex-1 px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          {isGeneratingPortrait ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5" />
                          )}
                          <span>Generate New Look</span>
                        </button>

                        <input
                          ref={portraitFileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleUploadReferencePortrait}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => portraitFileInputRef.current?.click()}
                          disabled={isGeneratingPortrait}
                          title="Upload your own reference portrait photo"
                          className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                            (theme === 'light' || theme === 'passive')
                              ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                              : 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-200'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload</span>
                        </button>
                      </div>

                      {/* Iterative Tweak / Refine Current Portrait Box */}
                      <div className={`p-2.5 rounded-lg border space-y-2 ${
                        (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-200' : 'bg-white/[0.03] border-white/10'
                      }`}>
                        <label className={`block text-[11px] font-bold ${
                          (theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-200'
                        }`}>
                          Tweak Current Portrait (Keep Face, Adjust Details)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={portraitRefinementPrompt}
                            onChange={(e) => setPortraitRefinementPrompt(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleGeneratePortrait('refine');
                              }
                            }}
                            placeholder="e.g. shorter hair, green eyes, add glasses, warmer smile..."
                            className={`flex-1 px-2.5 py-1.5 rounded-md border text-xs focus:outline-none ${
                              (theme === 'light' || theme === 'passive')
                                ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-purple-600'
                                : 'bg-black/40 border-white/15 text-white placeholder-slate-500 focus:border-purple-400'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => handleGeneratePortrait('refine')}
                            disabled={isGeneratingPortrait || !portraitRefinementPrompt.trim()}
                            className="px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-bold shrink-0 cursor-pointer"
                          >
                            Tweak
                          </button>
                        </div>

                        {/* Quick 1-Click Visual Tweaks */}
                        <div className="flex flex-wrap gap-1">
                          {['Warmer Smile', 'Shorter Hair', 'Longer Hair', 'Add Glasses', 'Subtle Freckles', 'Dramatic Lighting'].map((tweak) => (
                            <button
                              key={tweak}
                              type="button"
                              disabled={isGeneratingPortrait}
                              onClick={() => {
                                setPortraitRefinementPrompt(tweak);
                                handleGeneratePortrait('refine', tweak);
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] border transition-colors cursor-pointer disabled:opacity-40 ${
                                (theme === 'light' || theme === 'passive')
                                  ? 'bg-slate-50 hover:bg-indigo-50 border-slate-200 text-slate-600'
                                  : 'bg-white/5 hover:bg-indigo-500/20 border-white/10 text-slate-300'
                              }`}
                            >
                              {tweak}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Portrait Variations History Strip (Switch between generated attempts anytime) */}
                      {characterForm.avatar_history.length > 0 && (
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className={`text-[10px] font-semibold ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
                              Generated Variations ({characterForm.avatar_history.length}) — click to pick:
                            </span>
                          </div>
                          <div className="flex items-center gap-2 overflow-x-auto pb-1">
                            {characterForm.avatar_history.map((histUrl, hIdx) => {
                              const resolvedHist = resolveCharacterAvatarSrc(histUrl);
                              const isCurrent = characterForm.avatar_url === histUrl;
                              return (
                                <button
                                  key={`${histUrl}-${hIdx}`}
                                  type="button"
                                  onClick={async () => {
                                    setWorkshopPreviewDataUrl('');
                                    const thumb = await generateCompactAvatarThumb(resolvedHist);
                                    setCharacterForm((prev) => ({
                                      ...prev,
                                      avatar_url: histUrl,
                                      avatar_thumb: thumb || prev.avatar_thumb,
                                    }));
                                  }}
                                  className={`w-11 h-11 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                                    isCurrent
                                      ? 'border-purple-500 ring-2 ring-purple-400/50 scale-105'
                                      : 'border-white/15 opacity-70 hover:opacity-100'
                                  }`}
                                >
                                  <img src={resolvedHist} alt={`Variation ${hIdx + 1}`} className="w-full h-full object-cover" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Starter Avatar Presets */}
                      <div>
                        <span className={`text-[10px] font-semibold block mb-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                          Or start from a base portrait:
                        </span>
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                          {AVATAR_PRESETS.map((url, pIdx) => (
                            <button
                              key={pIdx}
                              type="button"
                              onClick={async () => {
                                setWorkshopPreviewDataUrl('');
                                const thumb = await generateCompactAvatarThumb(url);
                                setCharacterForm((prev) => ({
                                  ...prev,
                                  avatar_url: url,
                                  avatar_thumb: thumb || prev.avatar_thumb,
                                  avatar_history: Array.from(new Set([url, ...prev.avatar_history])).slice(0, 12),
                                }));
                              }}
                              className={`w-8 h-8 rounded-full overflow-hidden shrink-0 border transition-all cursor-pointer ${
                                characterForm.avatar_url === url
                                  ? 'border-purple-500 ring-2 ring-purple-400/40'
                                  : 'border-white/20 opacity-65 hover:opacity-100'
                              }`}
                            >
                              <img src={url} alt={`Base ${pIdx + 1}`} className="w-full h-full object-cover" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Workshop Footer Actions */}
                <div className={`mt-5 pt-4 border-t flex flex-wrap items-center justify-between gap-2 ${
                  (theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'
                }`}>
                  {editingCharacter ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteCharacter(editingCharacter.id)}
                      className="px-3 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Character</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCharacterModalOpen(false)}
                      className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        (theme === 'light' || theme === 'passive') ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-white/10 hover:bg-white/15 text-slate-300'
                      }`}
                    >
                      Close
                    </button>

                    <button
                      type="button"
                      disabled={isSavingCharacter}
                      onClick={() => saveCharacterInternal(true)}
                      className={`px-4 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                        (theme === 'light' || theme === 'passive')
                          ? 'bg-white hover:bg-purple-50 border-purple-300 text-purple-800'
                          : 'bg-purple-500/15 hover:bg-purple-500/25 border-purple-500/40 text-purple-200'
                      }`}
                    >
                      {isSavingCharacter ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      <span>Save Progress</span>
                    </button>

                    <button
                      type="submit"
                      disabled={isSavingCharacter}
                      className="px-5 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isSavingCharacter ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Save to Gallery & Select</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
  );
};
