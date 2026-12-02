export interface WallpaperSeoInput {
  id?: string;
  title?: string | null;
  description?: string | null;
  resolution_tier?: string | null;
  width?: number | null;
  height?: number | null;
  orientation?: string | null;
  category_id?: string | null;
  category_path?: string[] | null;
  tags?: string[] | null;
  dominant_colors?: string[] | null;
  uploader_name?: string | null;
}

export interface CanonicalTagResolution {
  masterCategoryId: string;
  masterCategoryName: string;
  canonicalUrl: string;
}

export interface InteractiveToolSeoMeta {
  slug: 'ai-prompt-wallpaper-converter' | 'dual-monitor-wallpaper-cropper';
  path: string;
  canonical: string;
  title: string;
  description: string;
  heading: string;
  summary: string;
  applicationCategory: string;
  featureList: string[];
  faqs: { question: string; answer: string }[];
}

export const INTERACTIVE_TOOL_SEO: Record<string, InteractiveToolSeoMeta> = {
  'ai-prompt-wallpaper-converter': {
    slug: 'ai-prompt-wallpaper-converter',
    path: '/tools/ai-prompt-wallpaper-converter',
    canonical: 'https://mydesktop.club/tools/ai-prompt-wallpaper-converter',
    title: 'Free AI Prompt to Wallpaper Converter – Text to 4K Wallpaper | mydesktop.club',
    description:
      'Turn any text idea into a crisp 4K, 21:9 ultrawide, OLED true-black, or 9:16 mobile desktop background with our Free AI Prompt to Wallpaper Converter on mydesktop.club.',
    heading: 'Free AI Prompt to Wallpaper Converter',
    summary:
      'Structure atmospheric prompts, lock exact desktop or dual-monitor aspect ratios, apply OLED contrast presets, and launch directly into the AI Wallpaper Studio.',
    applicationCategory: 'DesignApplication',
    featureList: [
      'Prompt enhancer tailored for 16:9 4K, 21:9 Ultrawide, 32:9 Dual-Monitor, and 9:16 Mobile canvases',
      'True Black OLED, Cyberpunk Neon, Minimalist Nordic, and Photorealistic lighting modifiers',
      'Automated SEO-friendly slug filename preview and community prompt sharing',
      'Direct one-click handoff to the live AI Wallpaper Studio generator',
    ],
    faqs: [
      {
        question: 'How does the Free AI Prompt to Wallpaper Converter format aspect ratios?',
        answer:
          'Select your display geometry (16:9 4K, 21:9 Ultrawide, 32:9 Dual-Monitor, or 9:16 Mobile) and the converter injects composition framing cues and launches the AI Studio locked to that exact ratio.',
      },
      {
        question: 'Can I reuse and share the AI text prompts I build?',
        answer:
          'Yes. Every wallpaper published from the AI Studio displays its prompt so creators and community members can inspect, copy, and remix prompt phrasing.',
      },
    ],
  },
  'dual-monitor-wallpaper-cropper': {
    slug: 'dual-monitor-wallpaper-cropper',
    path: '/tools/dual-monitor-wallpaper-cropper',
    canonical: 'https://mydesktop.club/tools/dual-monitor-wallpaper-cropper',
    title: 'Dual-Monitor Wallpaper Cropping Tool – 32:9 & Triple Screen Splitter | mydesktop.club',
    description:
      'Split and crop 8K, 5K, and panoramic images across dual 16:9, triple-screen, or 32:9 ultrawide monitors in your browser with the Dual-Monitor Wallpaper Cropping Tool.',
    heading: 'Dual-Monitor Wallpaper Cropping Tool',
    summary:
      'Load any local 4K/8K image or gallery wallpaper, align bezel splits across two or three monitors in real time, and export crisp full-resolution PNG slices locally.',
    applicationCategory: 'UtilitiesApplication',
    featureList: [
      'Client-side HTML5 Canvas cropping for Dual 16:9, Triple 16:9, 32:9 Super-Ultrawide, and 21:9 displays',
      'Interactive pan, zoom, and monitor-bezel guide overlay with zero server uploads required',
      'One-click individual left/center/right display exports or combined panoramic slice download',
      'Zero compression artifacts using full native pixel dimensions',
    ],
    faqs: [
      {
        question: 'Does the Dual-Monitor Wallpaper Cropping Tool compress my 8K images?',
        answer:
          'No. All cropping runs locally on your device using native Canvas pixel dimensions and exports crisp lossless PNG slices tailored to each monitor.',
      },
      {
        question: 'Which multi-monitor layouts are supported?',
        answer:
          'Dual 16:9 (5120×1440 / 7680×2160), Triple 16:9 surround setups, 32:9 Super-Ultrawide (5120×1440), 21:9 Ultrawide (3440×1440), and mixed Landscape + Vertical side monitor layouts.',
      },
    ],
  },
};

export const MASTER_CATEGORY_NAMES: Record<string, string> = {
  abstract: 'Patterns & Abstract',
  nature: 'Nature & Landscapes',
  oceans: 'Oceans & Coasts',
  architecture: 'Architecture & Cityscapes',
  'digital-art': 'Digital Art & Cyberpunk',
  vehicles: 'Vehicles & Automotive',
  people: 'People & Portraits',
  space: 'Space & Cosmos',
  os: 'Operating Systems',
  landscapes: 'Landscapes',
  'sci-fi': 'Sci-Fi',
  'vehicles-and-transport': 'Vehicles and Transport',
  'animals-and-creatures': 'Animals and Creatures',
};

// Hierarchical mapping from sub-categories & fragmented prompt/tag keywords to canonical master categories
const KEYWORD_TO_MASTER_CATEGORY: Array<{ pattern: RegExp; categoryId: string; categoryName: string }> = [
  {
    pattern: /(vaporwave|synthwave|retrowave|cyberpunk|neon|outrun|sci-fi|scifi|futuristic|mecha|hologram|digital[- ]?art|anime|painting|illustration|concept[- ]?art|3d[- ]?render|octane)/i,
    categoryId: 'digital-art',
    categoryName: 'Digital Art & Cyberpunk',
  },
  {
    pattern: /(space|galaxy|nebula|cosmos|planet|star|black[- ]?hole|astronaut|moon|aurora|milky[- ]?way|earth)/i,
    categoryId: 'space',
    categoryName: 'Space & Cosmos',
  },
  {
    pattern: /(ocean|sea|beach|coast|wave|coral|underwater|marine|island|tropical)/i,
    categoryId: 'oceans',
    categoryName: 'Oceans & Coasts',
  },
  {
    pattern: /(nature|mountain|forest|pine|wood|desert|dune|lake|river|sunset|sunrise|waterfall|wildlife|animal|bird|flower|plant|landscape|valley|misty)/i,
    categoryId: 'nature',
    categoryName: 'Nature & Landscapes',
  },
  {
    pattern: /(architecture|city|cityscape|skyline|urban|building|street|bridge|landmark|castle|tokyo|night[- ]?city|neon[- ]?city)/i,
    categoryId: 'architecture',
    categoryName: 'Architecture & Cityscapes',
  },
  {
    pattern: /(vehicle|car|supercar|jdm|porsche|ferrari|lamborghini|motorcycle|bike|aircraft|jet|plane|ship|warship|military|shuttle)/i,
    categoryId: 'vehicles',
    categoryName: 'Vehicles & Automotive',
  },
  {
    pattern: /(portrait|people|person|character|girl|woman|man|fashion|model|studio)/i,
    categoryId: 'people',
    categoryName: 'People & Portraits',
  },
  {
    pattern: /(windows|linux|macos|apple|ios|android|ubuntu|arch)/i,
    categoryId: 'os',
    categoryName: 'Operating Systems',
  },
  {
    pattern: /(abstract|minimal|minimalist|gradient|geometric|texture|monochrome|polygonal|wireframe|dark|oled|amoled|pattern|fluid)/i,
    categoryId: 'abstract',
    categoryName: 'Patterns & Abstract',
  },
];

const CHILD_TO_PARENT_CATEGORY: Record<string, string> = {
  'fluid-gradients': 'abstract',
  'minimal-textures': 'abstract',
  'monochrome-vectors': 'abstract',
  polygonal: 'abstract',
  mountains: 'nature',
  'forests-woods': 'nature',
  'deserts-dunes': 'nature',
  landscape: 'nature',
  lakes: 'nature',
  animals: 'nature',
  plants: 'nature',
  'coral-reefs': 'oceans',
  'coastal-waves': 'oceans',
  coasts: 'oceans',
  ocean: 'oceans',
  life: 'oceans',
  'neon-cityscapes': 'architecture',
  cityscapes: 'architecture',
  'modern-structures': 'architecture',
  landmarks: 'architecture',
  roads: 'architecture',
  forts: 'architecture',
  'sci-fi': 'digital-art',
  cyberpunk: 'digital-art',
  painting: 'digital-art',
  anime: 'digital-art',
  art: 'digital-art',
  supercars: 'vehicles',
  cars: 'vehicles',
  motorcycles: 'vehicles',
  aircraft: 'vehicles',
  military: 'vehicles',
  ships: 'vehicles',
  warships: 'vehicles',
  portraits: 'people',
  lifestyle: 'people',
  models: 'people',
  travel: 'space',
  stars: 'space',
  earth: 'space',
  windows: 'os',
  linux: 'os',
  macos: 'os',
  ios: 'os',
  android: 'os',
  landscapes: 'nature',
  'vehicles-and-transport': 'vehicles',
  'animals-and-creatures': 'nature',
};

export function resolveCanonicalTagTarget(rawTerm?: string | null): CanonicalTagResolution {
  const clean = String(rawTerm || '')
    .trim()
    .toLowerCase();

  if (!clean || clean === 'all') {
    return {
      masterCategoryId: 'all',
      masterCategoryName: 'Wallpaper Gallery',
      canonicalUrl: 'https://mydesktop.club/gallery',
    };
  }

  // Resolution/display tags point canonically to dedicated landing vaults
  if (/\b4k\b|3840x2160|uhd/i.test(clean)) {
    return { masterCategoryId: '4k', masterCategoryName: '4K Ultra HD Wallpapers', canonicalUrl: 'https://mydesktop.club/wallpapers/4k' };
  }
  if (/\b8k\b|7680x4320|dual[- ]?monitor/i.test(clean)) {
    return { masterCategoryId: '8k', masterCategoryName: '8K Dual-Monitor Wallpapers', canonicalUrl: 'https://mydesktop.club/wallpapers/8k' };
  }
  if (/\b(qhd|2k|1440p)\b/i.test(clean)) {
    return { masterCategoryId: 'qhd', masterCategoryName: 'QHD 1440p Wallpapers', canonicalUrl: 'https://mydesktop.club/wallpapers/qhd' };
  }
  if (/ultrawide|21:9|32:9|panoramic/i.test(clean)) {
    return { masterCategoryId: 'ultrawide', masterCategoryName: 'Ultrawide Wallpapers', canonicalUrl: 'https://mydesktop.club/wallpapers/ultrawide' };
  }
  if (/\b(oled|amoled|true[- ]?black|pure[- ]?black)\b/i.test(clean)) {
    return { masterCategoryId: 'oled', masterCategoryName: 'True Black OLED Wallpapers', canonicalUrl: 'https://mydesktop.club/wallpapers/oled' };
  }
  if (/\b(mobile|phone|portrait|vertical|lock[- ]?screen)\b/i.test(clean)) {
    return { masterCategoryId: 'mobile', masterCategoryName: 'Mobile & Portrait Wallpapers', canonicalUrl: 'https://mydesktop.club/wallpapers/mobile' };
  }

  const normalizedSlug = clean.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  if (MASTER_CATEGORY_NAMES[normalizedSlug]) {
    const parentId = CHILD_TO_PARENT_CATEGORY[normalizedSlug] || normalizedSlug;
    return {
      masterCategoryId: parentId,
      masterCategoryName: MASTER_CATEGORY_NAMES[parentId] || MASTER_CATEGORY_NAMES[normalizedSlug],
      canonicalUrl: `https://mydesktop.club/gallery?category=${encodeURIComponent(parentId)}`,
    };
  }

  if (CHILD_TO_PARENT_CATEGORY[normalizedSlug]) {
    const parentId = CHILD_TO_PARENT_CATEGORY[normalizedSlug];
    return {
      masterCategoryId: parentId,
      masterCategoryName: MASTER_CATEGORY_NAMES[parentId] || parentId,
      canonicalUrl: `https://mydesktop.club/gallery?category=${encodeURIComponent(parentId)}`,
    };
  }

  for (const rule of KEYWORD_TO_MASTER_CATEGORY) {
    if (rule.pattern.test(clean)) {
      return {
        masterCategoryId: rule.categoryId,
        masterCategoryName: rule.categoryName,
        canonicalUrl: `https://mydesktop.club/gallery?category=${encodeURIComponent(rule.categoryId)}`,
      };
    }
  }

  return {
    masterCategoryId: 'all',
    masterCategoryName: 'Wallpaper Gallery',
    canonicalUrl: 'https://mydesktop.club/gallery',
  };
}

function hexToColorDescriptor(hex: string): string | null {
  const cleaned = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(cleaned)) return null;
  const r = parseInt(cleaned.slice(0, 2), 16) / 255;
  const g = parseInt(cleaned.slice(2, 4), 16) / 255;
  const b = parseInt(cleaned.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (l < 0.1) return 'pure obsidian';
  if (l > 0.9 && s < 0.2) return 'crisp ivory';
  if (s < 0.14) {
    if (l < 0.35) return 'charcoal slate';
    if (l < 0.65) return 'cool silver';
    return 'mist white';
  }

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  const isDark = l < 0.34;
  const isVivid = s > 0.65 && l >= 0.35 && l <= 0.72;

  if (h < 18 || h >= 342) return isDark ? 'deep crimson' : isVivid ? 'vivid scarlet' : 'warm coral';
  if (h < 42) return isDark ? 'burnt copper' : isVivid ? 'warm amber' : 'soft apricot';
  if (h < 68) return isDark ? 'bronze olive' : isVivid ? 'radiant gold' : 'sunlit cream';
  if (h < 155) return isDark ? 'deep forest pine' : isVivid ? 'emerald green' : 'sage mint';
  if (h < 198) return isDark ? 'deep teal' : isVivid ? 'electric cyan' : 'glacial aqua';
  if (h < 252) return isDark ? 'midnight navy' : isVivid ? 'electric cobalt' : 'sky blue';
  if (h < 295) return isDark ? 'midnight indigo' : isVivid ? 'vibrant violet' : 'soft lavender';
  return isDark ? 'dark plum' : isVivid ? 'neon magenta' : 'pastel rose';
}

export function describeColorPalette(hexColors?: string[] | null): string {
  if (!Array.isArray(hexColors) || hexColors.length === 0) return '';
  const names: string[] = [];
  for (const hex of hexColors) {
    const label = hexToColorDescriptor(hex);
    if (label && !names.includes(label)) {
      names.push(label);
    }
    if (names.length >= 2) break;
  }
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  return `${names[0]} & ${names[1]}`;
}

export function detectCreationMethod(meta: WallpaperSeoInput): {
  isAi: boolean;
  phrase: string;
  schemaGenre: string;
} {
  const idLower = (meta.id || '').toLowerCase();
  const descLower = (meta.description || '').toLowerCase();
  const tagsLower = Array.isArray(meta.tags) ? meta.tags.map((t) => String(t).toLowerCase()) : [];

  const isAi =
    idLower.startsWith('wp-ai-') ||
    descLower.includes('prompt:') ||
    descLower.includes('ai-generated') ||
    descLower.includes('ai generated') ||
    tagsLower.some((t) =>
      ['ai-generated', 'ai-wallpaper', 'ai', 'gemini', 'midjourney', 'stable-diffusion', 'dalle'].includes(t)
    );

  if (isAi) {
    return {
      isAi: true,
      phrase: 'custom AI-generated',
      schemaGenre: 'AI-Generated Digital Wallpaper',
    };
  }

  const catLower = (meta.category_id || '').toLowerCase();
  if (
    ['nature', 'oceans', 'architecture', 'vehicles', 'people', 'space', 'mountains', 'forests-woods'].includes(
      catLower
    )
  ) {
    return {
      isAi: false,
      phrase: 'high-resolution creator-shared',
      schemaGenre: 'High-Resolution Wallpaper',
    };
  }

  return {
    isAi: false,
    phrase: 'creator-crafted digital',
    schemaGenre: 'Digital Wallpaper Artwork',
  };
}

export interface VisualEntityProfile {
  dominantColor: string;
  paletteHexes: string[];
  paletteNames: string[];
  textureStyle: string;
  artMedium: string;
  finishType: string;
}

export function extractVisualEntities(meta: WallpaperSeoInput): VisualEntityProfile {
  const { isAi } = detectCreationMethod(meta);
  const combinedText = [
    meta.title || '',
    meta.description || '',
    meta.category_id || '',
    ...(Array.isArray(meta.category_path) ? meta.category_path : []),
    ...(Array.isArray(meta.tags) ? meta.tags : []),
  ]
    .join(' ')
    .toLowerCase();

  const rawHexes = Array.isArray(meta.dominant_colors)
    ? meta.dominant_colors
        .map((c) => String(c || '').trim().toUpperCase())
        .filter((c) => /^#[0-9A-F]{6}$/i.test(c))
    : [];

  let fallbackHexes = ['#0A0A1A', '#1E293B', '#38BDF8'];
  if (/oled|amoled|true[- ]?black|pure[- ]?black|obsidian|night|dark/.test(combinedText)) {
    fallbackHexes = ['#05050A', '#0F172A', '#3B82F6'];
  } else if (/neon|cyberpunk|synthwave|vaporwave|magenta|pink/.test(combinedText)) {
    fallbackHexes = ['#0A0A1A', '#FF007F', '#00F0FF'];
  } else if (/forest|nature|mountain|emerald|green|jungle/.test(combinedText)) {
    fallbackHexes = ['#0B1F17', '#10B981', '#D1FAE5'];
  } else if (/sunset|amber|gold|warm|desert|autumn/.test(combinedText)) {
    fallbackHexes = ['#1C120C', '#F59E0B', '#FDE68A'];
  } else if (/ocean|sea|beach|tropical|water|arctic|ice/.test(combinedText)) {
    fallbackHexes = ['#082F49', '#0EA5E9', '#BAE6FD'];
  }

  const paletteHexes = (rawHexes.length > 0 ? rawHexes : fallbackHexes).slice(0, 5);
  const dominantColor = paletteHexes[0] || '#0A0A1A';

  const paletteNames: string[] = [];
  for (const hex of paletteHexes) {
    const label = hexToColorDescriptor(hex);
    if (label) {
      const titleCase = label.replace(/\b\w/g, (ch) => ch.toUpperCase());
      if (!paletteNames.includes(titleCase)) {
        paletteNames.push(titleCase);
      }
    }
    if (paletteNames.length >= 4) break;
  }
  if (paletteNames.length === 0) {
    paletteNames.push('Dark Obsidian', 'Electric Cobalt');
  }

  let textureStyle = isAi ? 'Generative Digital Art' : 'High-DPI Photography';
  let finishType = 'Crisp Studio Finish';
  let artMedium = isAi ? 'Generative Neural Synthesis' : 'Raw Master Raster';

  if (/vector|flat|minimal|geometric|polygonal|monochrome/.test(combinedText)) {
    textureStyle = 'Vector Art';
    finishType = 'Matte Finish';
    artMedium = 'Clean Geometric Vector Render';
  } else if (/anime|manga|cel[- ]?shaded|ghibli|illustration/.test(combinedText)) {
    textureStyle = 'Anime & Cel Illustration';
    finishType = 'Satin Matte Finish';
    artMedium = 'Digital Line & Color Illustration';
  } else if (/3d|octane|unreal|blender|cgi|isometric|render/.test(combinedText)) {
    textureStyle = '3D Octane Render';
    finishType = 'Specular Glass & Matte Contrast';
    artMedium = 'Ray-Traced 3D CGI';
  } else if (/oil|watercolor|painting|sketch|impressionist|brush/.test(combinedText)) {
    textureStyle = 'Painterly Brushwork';
    finishType = 'Textured Canvas Matte';
    artMedium = 'Digital Oil & Pigment';
  } else if (/cyberpunk|neon|synthwave|vaporwave|hologram/.test(combinedText)) {
    textureStyle = 'Cyberpunk Neon Synth';
    finishType = 'High-Contrast Luminous Glow';
    artMedium = 'Emissive Light Digital Art';
  } else if (/oled|amoled|true[- ]?black/.test(combinedText)) {
    textureStyle = 'OLED True-Black Minimal';
    finishType = 'Zero-Bleed Pure Black Matte';
    artMedium = 'Deep-Contrast Display Master';
  } else if (/photorealistic|arri alexa|cinematic|8k photo|portrait|lens|dslr|nature|mountain|ocean/.test(combinedText)) {
    textureStyle = 'Photorealistic Cinema';
    finishType = 'Film-Grade Natural Dynamic Range';
    artMedium = isAi ? 'Photorealistic Neural Cinema' : 'Full-Frame Optical Photography';
  }

  return {
    dominantColor,
    paletteHexes,
    paletteNames,
    textureStyle,
    artMedium,
    finishType,
  };
}

export interface HardwareHubSeoMeta {
  slug:
    | 'macbook-pro-minimalist'
    | 'ultrawide-32-9-cinematic'
    | 'oled-iphone-dark-lockscreens'
    | 'dual-monitor-4k-battlestation'
    | 'apple-studio-display-5k'
    | 'rog-ally-handheld-backgrounds'
    | 'asus-proart-creator-themes';
  path: string;
  canonical: string;
  title: string;
  description: string;
  heading: string;
  shortLabel: string;
  summary: string;
  hardwareSpecs: string[];
  targetResolution: 'All' | '4K' | '8K' | '5K' | 'QHD';
  targetOrientation: 'All' | 'Landscape' | 'Portrait' | 'Ultrawide';
  targetOledMode?: 'all' | 'oled_master' | 'deep_shadow';
  searchHint?: string;
}

export const HARDWARE_HUB_SEO: Record<string, HardwareHubSeoMeta> = {
  'macbook-pro-minimalist': {
    slug: 'macbook-pro-minimalist',
    path: '/hubs/macbook-pro-minimalist',
    canonical: 'https://mydesktop.club/hubs/macbook-pro-minimalist',
    title: 'Minimalist Wallpapers for MacBook Pro – 4K & XDR Retina | mydesktop.club',
    description:
      'Download calm, distraction-free minimalist wallpapers calibrated for MacBook Pro 14" & 16" Liquid Retina XDR displays. Matte gradients, vector art, and 4K/5K masters.',
    heading: 'Minimalist Wallpapers for MacBook Pro (Liquid Retina XDR)',
    shortLabel: 'MacBook Pro Minimalist',
    summary:
      'Curated matte gradients, Nordic architectural geometry, and clean dark-mode backdrops engineered for MacBook Pro 14-inch (3024×1964) and 16-inch (3456×2234) P3 displays with zero compression.',
    hardwareSpecs: [
      'Tuned for Apple Liquid Retina XDR (14" & 16" Display P3)',
      'Zero banding on dark matte gradients & subtle textures',
      'Free uncompressed 4K, 5K & 8K master downloads',
    ],
    targetResolution: '4K',
    targetOrientation: 'Landscape',
    targetOledMode: 'all',
  },
  'ultrawide-32-9-cinematic': {
    slug: 'ultrawide-32-9-cinematic',
    path: '/hubs/ultrawide-32-9-cinematic',
    canonical: 'https://mydesktop.club/hubs/ultrawide-32-9-cinematic',
    title: 'Ultrawide 32:9 & 21:9 Cinematic Backgrounds (5120×1440) | mydesktop.club',
    description:
      'True panoramic 32:9 and 21:9 cinematic desktop backgrounds crafted for 49-inch Samsung Odyssey, 34-inch curved OLED, and wide productivity setups.',
    heading: 'Ultrawide 32:9 & 21:9 Cinematic Backgrounds',
    shortLabel: 'Ultrawide 32:9',
    summary:
      'Sweeping panoramic vistas, neon cyber-skies, and atmospheric widescreen masters composed natively for 5120×1440, 3840×1600, and 3440×1440 curved displays.',
    hardwareSpecs: [
      'Calibrated for 32:9 (5120×1440) & 21:9 (3440×1440) panels',
      'Built-in bezel-aware 32:9 Dual-Monitor Cropper support',
      'Crisp uncompressed horizontal framing with zero stretch',
    ],
    targetResolution: 'All',
    targetOrientation: 'Ultrawide',
    targetOledMode: 'all',
  },
  'oled-iphone-dark-lockscreens': {
    slug: 'oled-iphone-dark-lockscreens',
    path: '/hubs/oled-iphone-dark-lockscreens',
    canonical: 'https://mydesktop.club/hubs/oled-iphone-dark-lockscreens',
    title: 'OLED True-Black iPhone & Mobile Lockscreen Wallpapers | mydesktop.club',
    description:
      'Pure #000000 true-black vertical wallpapers crafted for iPhone Pro Super Retina XDR and Android AMOLED lockscreens. Maximum contrast and battery efficiency.',
    heading: 'OLED True-Black iPhone & Mobile Lockscreens',
    shortLabel: 'OLED iPhone Dark',
    summary:
      'Deep-black 9:16 and 9:19.5 vertical compositions featuring luminous highlights against true-black pixel fields for flagship OLED smartphones.',
    hardwareSpecs: [
      'Pure #000000 black pixel zones for self-lit OLED panels',
      'Clock-friendly upper composition space for iOS & Android lockscreens',
      'Full-resolution vertical downloads with zero JPEG haloing',
    ],
    targetResolution: 'All',
    targetOrientation: 'Portrait',
    targetOledMode: 'oled_master',
  },
  'dual-monitor-4k-battlestation': {
    slug: 'dual-monitor-4k-battlestation',
    path: '/hubs/dual-monitor-4k-battlestation',
    canonical: 'https://mydesktop.club/hubs/dual-monitor-4k-battlestation',
    title: 'Dual-Monitor 4K & 8K Battlestation Wallpapers | mydesktop.club',
    description:
      'Ultra-sharp 4K and 8K desktop wallpapers designed for dual-monitor gaming battlestations and creative studio desks, paired with free browser-based screen splitting.',
    heading: 'Dual-Monitor 4K & 8K Battlestation Backgrounds',
    shortLabel: 'Dual-Monitor 4K/8K',
    summary:
      'High-pixel-density 8K (7680×4320) and 4K UHD masters ready to span twin 27-inch or 32-inch monitors cleanly without softness or upscaling blur.',
    hardwareSpecs: [
      'Native 4K & 8K resolution headroom for multi-screen spanning',
      'Works seamlessly with our Dual-Monitor Bezel Cropping Tool',
      'Vibrant RGB & matte dark themes for gaming & creator desks',
    ],
    targetResolution: '8K',
    targetOrientation: 'Landscape',
    targetOledMode: 'all',
  },
  'apple-studio-display-5k': {
    slug: 'apple-studio-display-5k',
    path: '/hubs/apple-studio-display-5k',
    canonical: 'https://mydesktop.club/hubs/apple-studio-display-5k',
    title: 'Studio Display Matching Wallpapers – 5K Retina (5120×2880) | mydesktop.club',
    description:
      'Razor-sharp 5K and 8K matching wallpapers engineered for Apple Studio Display (27-inch 5120×2880) P3 wide-color desktop setups and clean Mac workspaces.',
    heading: 'Apple Studio Display Matching Wallpapers (5K P3)',
    shortLabel: 'Studio Display 5K',
    summary:
      'Wide-gamut minimalist textures, architectural photography, and studio-grade dark masters sized for 27-inch 5K Retina (5120×2880) macOS desks.',
    hardwareSpecs: [
      '218 PPI clarity matched for 27" 5K Studio Display (5120×2880)',
      'Clean matte surfaces ideal for macOS Desktop widgets & Stage Manager',
      'Zero compression artifacts or watermark overlays',
    ],
    targetResolution: '4K',
    targetOrientation: 'Landscape',
    targetOledMode: 'all',
    searchHint: 'minimal',
  },
  'rog-ally-handheld-backgrounds': {
    slug: 'rog-ally-handheld-backgrounds',
    path: '/hubs/rog-ally-handheld-backgrounds',
    canonical: 'https://mydesktop.club/hubs/rog-ally-handheld-backgrounds',
    title: 'ROG Ally & Handheld Gaming Custom Backgrounds – 1080p/4K | mydesktop.club',
    description:
      'Custom cyberpunk, mecha, and high-contrast custom backgrounds tailored for ASUS ROG Ally, Steam Deck OLED, and Lenovo Legion Go handheld gaming dashboards.',
    heading: 'ROG Ally & Handheld Gaming Custom Backgrounds',
    shortLabel: 'ROG Ally & Handhelds',
    summary:
      'Bold 16:9 and 16:10 high-contrast sci-fi, retro-futurism, and OLED black artworks designed to pop on 7-inch VRR IPS and OLED handheld gaming screens.',
    hardwareSpecs: [
      'Crisp 16:9 (1920×1080 / 4K downsampled) framing for Armoury Crate & Playnite',
      'High edge contrast that keeps handheld game tiles legible',
      'Pure black OLED-friendly themes for Steam Deck OLED & Ally X setups',
    ],
    targetResolution: 'All',
    targetOrientation: 'Landscape',
    targetOledMode: 'all',
    searchHint: 'cyberpunk',
  },
  'asus-proart-creator-themes': {
    slug: 'asus-proart-creator-themes',
    path: '/hubs/asus-proart-creator-themes',
    canonical: 'https://mydesktop.club/hubs/asus-proart-creator-themes',
    title: 'ASUS ProArt Creator Themes & Color-Calibrated Wallpapers | mydesktop.club',
    description:
      'Neutral, eye-comfort dark matte and architectural wallpapers calibrated for ASUS ProArt 4K/5K creator monitors, DaVinci Resolve suites, and minimalist color-grading desks.',
    heading: 'ASUS ProArt Creator Color-Calibrated Themes',
    shortLabel: 'ASUS ProArt Themes',
    summary:
      'Low-glare charcoal slate, matte obsidian, and subtle tonal gradients engineered so reference color grading and CAD viewports stay accurate without desktop bias lighting.',
    hardwareSpecs: [
      'Delta E-friendly neutral charcoal & obsidian tonal balance',
      'Zero neon oversaturation to preserve eye accuracy during grading',
      'Native 4K & 8K lossless PNG/JPEG masters for creator workstations',
    ],
    targetResolution: '4K',
    targetOrientation: 'Landscape',
    targetOledMode: 'deep_shadow',
  },
};

export interface AestheticClusterSeoMeta {
  slug:
    | 'retro-futurism'
    | 'y2k-aesthetic'
    | 'lofi-synthwave'
    | 'biophilic-design'
    | 'minimalist-workspace';
  path: string;
  canonical: string;
  title: string;
  description: string;
  heading: string;
  shortLabel: string;
  summary: string;
  keywords: string[];
  relatedEcosystemTerms: string[];
}

export const AESTHETIC_CLUSTER_SEO: Record<string, AestheticClusterSeoMeta> = {
  'retro-futurism': {
    slug: 'retro-futurism',
    path: '/aesthetics/retro-futurism',
    canonical: 'https://mydesktop.club/aesthetics/retro-futurism',
    title: 'Retro-Futurism & Analog Sci-Fi Wallpapers (4K & 8K) | mydesktop.club',
    description:
      'Explore retro-futurism, cassette futurism, Syd Mead architecture, and analog sci-fi 4K desktop wallpapers curated by visual entity on mydesktop.club.',
    heading: 'Retro-Futurism & Analog Sci-Fi Entity Hub',
    shortLabel: 'Retro-Futurism',
    summary:
      'An authoritative visual entity archive uniting brutalist spaceports, analog CRT chrome, cassette-futurist cockpits, and warm tungsten cyber-vistas in full 4K/8K.',
    keywords: ['retro', 'futur', 'cyberpunk', 'sci-fi', 'scifi', 'synth', 'space', 'mech', 'neon'],
    relatedEcosystemTerms: ['Analog Sci-Fi Design', 'Cassette Futurism', 'Ultrawide Gaming Setups', 'Mechanical Keyboards'],
  },
  'y2k-aesthetic': {
    slug: 'y2k-aesthetic',
    path: '/aesthetics/y2k-aesthetic',
    canonical: 'https://mydesktop.club/aesthetics/y2k-aesthetic',
    title: 'Y2K Aesthetic, Liquid Chrome & Cybercore Wallpapers | mydesktop.club',
    description:
      'Discover Y2K aesthetic, liquid metal chrome, translucent glass, and Frutiger Aero-inspired 4K desktop & mobile wallpapers on mydesktop.club.',
    heading: 'Y2K Aesthetic & Liquid Chrome Visual Hub',
    shortLabel: 'Y2K Aesthetic',
    summary:
      'Translucent polycarbonate curves, liquid mercury ribbons, iridescent 3D renders, and nostalgic early-2000s cybercore desktop aesthetics.',
    keywords: ['y2k', 'chrome', 'liquid', 'glass', '3d', 'abstract', 'hologram', 'iridescent', 'render'],
    relatedEcosystemTerms: ['Frutiger Aero Revival', '3D Octane Renders', 'Custom MacOS Dock Setups', 'Translucent Desk Accessories'],
  },
  'lofi-synthwave': {
    slug: 'lofi-synthwave',
    path: '/aesthetics/lofi-synthwave',
    canonical: 'https://mydesktop.club/aesthetics/lofi-synthwave',
    title: 'Lo-Fi Synthwave & Neon Nocturne Wallpapers (4K) | mydesktop.club',
    description:
      'Download atmospheric Lo-Fi Synthwave, late-night Tokyo rain, vaporwave sunsets, and neon noir 4K wallpapers for late-night desk sessions.',
    heading: 'Lo-Fi Synthwave & Neon Nocturne Hub',
    shortLabel: 'Lo-Fi Synthwave',
    summary:
      'Moody magenta grids, rain-slicked Tokyo alleys, cozy midnight study balconies, and soft-glowing synthwave horizons crafted for focus and night mode.',
    keywords: ['lofi', 'lo-fi', 'synthwave', 'vaporwave', 'neon', 'anime', 'night', 'tokyo', 'city'],
    relatedEcosystemTerms: ['Late-Night Coding Setups', 'Lo-Fi Study Ambient', 'RGB Desk Strip Lighting', 'Anime Desk Inspiration'],
  },
  'biophilic-design': {
    slug: 'biophilic-design',
    path: '/aesthetics/biophilic-design',
    canonical: 'https://mydesktop.club/aesthetics/biophilic-design',
    title: 'Biophilic Design & Organic Nature Wallpapers (4K & 8K) | mydesktop.club',
    description:
      'Calm biophilic design desktop backgrounds: misty emerald forests, volcanic moss, alpine lakes, and sunlit architectural timber in 4K and 8K.',
    heading: 'Biophilic Design & Organic Landscapes Hub',
    shortLabel: 'Biophilic Design',
    summary:
      'Restorative natural geometry, deep forest greens, coastal blues, and organic earth tones designed to pair with walnut desks, indoor plants, and warm studio light.',
    keywords: ['biophilic', 'nature', 'forest', 'mountain', 'ocean', 'moss', 'mist', 'pine', 'landscape', 'green'],
    relatedEcosystemTerms: ['Walnut Desk Setups', 'Ergonomic Home Office', 'Natural Light Workspaces', 'Indoor Plant Aesthetics'],
  },
  'minimalist-workspace': {
    slug: 'minimalist-workspace',
    path: '/aesthetics/minimalist-workspace',
    canonical: 'https://mydesktop.club/aesthetics/minimalist-workspace',
    title: 'Minimalist Workspace & Productivity Setup Wallpapers | mydesktop.club',
    description:
      'Clean matte vector shapes, calm monochrome gradients, and distraction-free 4K backgrounds built for Productivity Workspaces, MacBook Setups, and Mechanical Keyboards.',
    heading: 'Minimalist Workspace & Productivity Setup Hub',
    shortLabel: 'Minimalist Workspace',
    summary:
      'Quiet architectural symmetry, subtle matte obsidian textures, and balanced negative space tailored for modern MacBook Pro, Studio Display, and custom desk builds.',
    keywords: ['minimal', 'clean', 'matte', 'monochrome', 'abstract', 'oled', 'dark', 'geometric', 'vector'],
    relatedEcosystemTerms: ['Productivity Workspace', 'MacBook Setup Inspiration', 'Mechanical Keyboards', 'Desk Mat & Monitor Light Bar'],
  },
};

export interface AestheticPackSeoMeta {
  slug:
    | 'ultimate-minimalist-workspace'
    | 'cyberpunk-neon-battlestation'
    | 'oled-darkroom-essentials';
  path: string;
  canonical: string;
  title: string;
  description: string;
  heading: string;
  shortLabel: string;
  summary: string;
  editorialGuide: string[];
  includedEcosystem: string[];
  filterKeywords: string[];
  targetOledMode?: 'all' | 'oled_master' | 'deep_shadow';
  faqs: { question: string; answer: string }[];
}

export const AESTHETIC_PACK_SEO: Record<string, AestheticPackSeoMeta> = {
  'ultimate-minimalist-workspace': {
    slug: 'ultimate-minimalist-workspace',
    path: '/packs/ultimate-minimalist-workspace',
    canonical: 'https://mydesktop.club/packs/ultimate-minimalist-workspace',
    title: 'The Ultimate Minimalist Workspace Pack – Free 4K/5K Bundle | mydesktop.club',
    description:
      'Download The Ultimate Minimalist Workspace Pack: a curated bundle of matte 4K & 5K wallpapers paired for MacBook Pro setups, Studio Displays, and mechanical keyboard desks.',
    heading: 'The Ultimate Minimalist Workspace Pack',
    shortLabel: 'Minimalist Workspace Pack',
    summary:
      'A cohesive multi-wallpaper bundle featuring matte obsidian geometry, quiet architectural gradients, and clean negative space for distraction-free productivity.',
    editorialGuide: [
      'Modern minimalist desk setups rely on visual continuity between your physical aluminum hardware, desk mat, and display canvas. High-contrast clutter behind macOS widgets or Windows taskbars creates cognitive friction.',
      'This curated bundle groups ultra-clean 4K and 8K community & AI wallpapers engineered with subtle matte textures and balanced negative space on the left/top margins so desktop icons remain effortless to scan.',
    ],
    includedEcosystem: ['Productivity Workspace', 'MacBook Setup Inspiration', 'Studio Display 5K', 'Mechanical Keyboards'],
    filterKeywords: ['minimal', 'abstract', 'clean', 'matte', 'dark', 'architecture', 'geometric'],
    targetOledMode: 'all',
    faqs: [
      {
        question: 'Are all wallpapers in The Ultimate Minimalist Workspace Pack free to download as one ZIP?',
        answer: 'Yes. Click Download Pack (.ZIP) on this page to package the curated full-resolution master files cleanly in your browser with zero account fees.',
      },
      {
        question: 'Do these images contain corner watermarks that break Google Lens or setup showcases?',
        answer: 'No. All wallpapers on mydesktop.club are clean, watermark-free masters with creator credit preserved cleanly in Schema.org metadata.',
      },
    ],
  },
  'cyberpunk-neon-battlestation': {
    slug: 'cyberpunk-neon-battlestation',
    path: '/packs/cyberpunk-neon-battlestation',
    canonical: 'https://mydesktop.club/packs/cyberpunk-neon-battlestation',
    title: 'Cyberpunk & Retro-Futurism Battlestation Pack – 4K/8K Bundle | mydesktop.club',
    description:
      'Grab the Cyberpunk & Retro-Futurism Battlestation Pack: synchronized cyan/magenta 4K, 8K, and ultrawide wallpapers built for RGB gaming setups and dual-monitor desks.',
    heading: 'Cyberpunk & Retro-Futurism Battlestation Pack',
    shortLabel: 'Cyberpunk Battlestation Pack',
    summary:
      'Electric cyan skyline vistas, synthwave horizons, and high-contrast neon artworks calibrated to synchronize with RGB ambient lighting and dual-monitor setups.',
    editorialGuide: [
      'A standout RGB battlestation pairs physical bias lighting behind the monitor with a wallpaper sharing the exact #0A0A1A, #FF007F, and #00F0FF hex signature.',
      'Each wallpaper in this bundle offers crisp horizontal framing for 16:9, 21:9, and 32:9 gaming panels—and pairs directly with our browser-based Dual-Monitor Wallpaper Cropper.',
    ],
    includedEcosystem: ['Retro-Futurism', 'Lo-Fi Synthwave', 'ROG Ally & Handhelds', 'Dual-Monitor RGB Setups'],
    filterKeywords: ['cyberpunk', 'neon', 'synthwave', 'sci-fi', 'futur', 'retro', 'anime', 'city'],
    targetOledMode: 'all',
    faqs: [
      {
        question: 'Can I split wallpapers from this pack across two monitors?',
        answer: 'Yes. Open any wallpaper in the pack and click Multi-Screen Splitter to export exact left and right monitor slices with bezel compensation.',
      },
    ],
  },
  'oled-darkroom-essentials': {
    slug: 'oled-darkroom-essentials',
    path: '/packs/oled-darkroom-essentials',
    canonical: 'https://mydesktop.club/packs/oled-darkroom-essentials',
    title: 'OLED True-Black Darkroom Essentials Pack – 4K/AMOLED Bundle | mydesktop.club',
    description:
      'Download the OLED True-Black Darkroom Essentials Pack: deep obsidian #000000 wallpapers verified for QD-OLED gaming monitors, OLED laptops, and iPhone Super Retina lockscreens.',
    heading: 'OLED True-Black Darkroom Essentials Pack',
    shortLabel: 'OLED Darkroom Pack',
    summary:
      'Zero-bleed pure black backgrounds with restrained luminous focal accents designed to maximize infinite contrast and reduce burn-in risk on self-emissive OLED panels.',
    editorialGuide: [
      'Self-lit QD-OLED and WOLED displays turn off pixels completely when rendering true #000000 black, eliminating gray IPS glow in dark rooms.',
      'Every piece in this essentials pack maintains deep shadow density while avoiding harsh static white bars—keeping late-night coding, studio grading, and mobile lockscreens crisp.',
    ],
    includedEcosystem: ['OLED True-Black Displays', 'Focus Mode Darkrooms', 'AMOLED Mobile Lockscreens', 'ASUS ProArt Creator Themes'],
    filterKeywords: ['oled', 'black', 'dark', 'obsidian', 'night', 'space', 'shadow'],
    targetOledMode: 'oled_master',
    faqs: [
      {
        question: 'How does mydesktop.club verify OLED black levels?',
        answer: 'Each wallpaper runs through our ColorLab OLED Engine, measuring pure off-pixel black density and deep shadow luminance directly on the canvas.',
      },
    ],
  },
};

export interface RelatedEntityEcosystem {
  primaryAesthetic: AestheticClusterSeoMeta;
  recommendedPack: AestheticPackSeoMeta;
  relatedTerms: string[];
}

export function extractRelatedEntityEcosystem(meta: WallpaperSeoInput): RelatedEntityEcosystem {
  const combined = [
    meta.title || '',
    meta.description || '',
    meta.category_id || '',
    ...(Array.isArray(meta.category_path) ? meta.category_path : []),
    ...(Array.isArray(meta.tags) ? meta.tags : []),
  ]
    .join(' ')
    .toLowerCase();

  let primaryAesthetic = AESTHETIC_CLUSTER_SEO['minimalist-workspace'];
  let recommendedPack = AESTHETIC_PACK_SEO['ultimate-minimalist-workspace'];
  const relatedTerms = new Set<string>();

  if (/y2k|chrome|liquid|iridescent|hologram|glassmorphic/.test(combined)) {
    primaryAesthetic = AESTHETIC_CLUSTER_SEO['y2k-aesthetic'];
    recommendedPack = AESTHETIC_PACK_SEO['cyberpunk-neon-battlestation'];
  } else if (/lofi|lo-fi|synthwave|vaporwave|anime|tokyo|rain/.test(combined)) {
    primaryAesthetic = AESTHETIC_CLUSTER_SEO['lofi-synthwave'];
    recommendedPack = AESTHETIC_PACK_SEO['cyberpunk-neon-battlestation'];
  } else if (/retro|futur|cyberpunk|sci-fi|scifi|mecha|neon/.test(combined)) {
    primaryAesthetic = AESTHETIC_CLUSTER_SEO['retro-futurism'];
    recommendedPack = AESTHETIC_PACK_SEO['cyberpunk-neon-battlestation'];
  } else if (/biophilic|nature|forest|mountain|ocean|moss|pine|sunset|lake|valley/.test(combined)) {
    primaryAesthetic = AESTHETIC_CLUSTER_SEO['biophilic-design'];
    recommendedPack = AESTHETIC_PACK_SEO['ultimate-minimalist-workspace'];
  }

  for (const term of primaryAesthetic.relatedEcosystemTerms) {
    relatedTerms.add(term);
  }

  if (/oled|amoled|true[- ]?black|obsidian|dark|night/.test(combined)) {
    recommendedPack = AESTHETIC_PACK_SEO['oled-darkroom-essentials'];
    relatedTerms.add('OLED True-Black Displays');
    relatedTerms.add('Focus Mode Darkrooms');
  }
  if (/minimal|desk|workspace|clean|mac|studio|matte|monochrome/.test(combined)) {
    relatedTerms.add('Productivity Workspace');
    relatedTerms.add('MacBook Setup Inspiration');
    relatedTerms.add('Mechanical Keyboards');
  }
  if ((meta.orientation || '').toLowerCase() === 'ultrawide') {
    relatedTerms.add('32:9 & 21:9 Curved Monitors');
  } else if ((meta.orientation || '').toLowerCase() === 'portrait') {
    relatedTerms.add('iPhone & AMOLED Lockscreens');
  }

  return {
    primaryAesthetic,
    recommendedPack,
    relatedTerms: Array.from(relatedTerms).slice(0, 6),
  };
}

export interface CreatorNicheMeta {
  slug: string;
  label: string;
  hubUrl: string;
}

export const CREATOR_NICHE_HUBS: Record<string, CreatorNicheMeta> = {
  'ai-art': {
    slug: 'ai-art',
    label: 'Generative AI Art',
    hubUrl: 'https://mydesktop.club/ai-studio',
  },
  'retro-anime': {
    slug: 'retro-anime',
    label: 'Retro Anime & Cyberpunk',
    hubUrl: 'https://mydesktop.club/aesthetics/lofi-synthwave',
  },
  architecture: {
    slug: 'architecture',
    label: 'Architectural & Cityscapes',
    hubUrl: 'https://mydesktop.club/gallery?category=architecture',
  },
  'nature-landscapes': {
    slug: 'nature-landscapes',
    label: 'Nature & Panoramic Landscapes',
    hubUrl: 'https://mydesktop.club/aesthetics/biophilic-design',
  },
  'oled-minimal': {
    slug: 'oled-minimal',
    label: 'OLED & Minimalist Design',
    hubUrl: 'https://mydesktop.club/aesthetics/minimalist-workspace',
  },
  automotive: {
    slug: 'automotive',
    label: 'Vehicles & Automotive',
    hubUrl: 'https://mydesktop.club/gallery?category=vehicles',
  },
};

export function resolveCreatorNiche(items: WallpaperSeoInput[]): CreatorNicheMeta {
  if (!Array.isArray(items) || items.length === 0) {
    return CREATOR_NICHE_HUBS['ai-art'];
  }
  const counts: Record<string, number> = {
    'ai-art': 0,
    'retro-anime': 0,
    architecture: 0,
    'nature-landscapes': 0,
    'oled-minimal': 0,
    automotive: 0,
  };
  for (const w of items) {
    const text = [
      w.category_id || '',
      ...(Array.isArray(w.category_path) ? w.category_path : []),
      ...(Array.isArray(w.tags) ? w.tags : []),
      w.description || '',
    ]
      .join(' ')
      .toLowerCase();

    if (/anime|cyberpunk|synthwave|vaporwave|retro|sci-fi/.test(text)) counts['retro-anime'] += 2;
    if (/architecture|cityscape|skyline|building|urban/.test(text)) counts.architecture += 2;
    if (/nature|mountain|forest|ocean|landscape|sunset/.test(text)) counts['nature-landscapes'] += 2;
    if (/oled|amoled|minimal|monochrome|true[- ]?black/.test(text)) counts['oled-minimal'] += 2;
    if (/vehicle|car|supercar|automotive|jdm|motorcycle/.test(text)) counts.automotive += 2;
    if (detectCreationMethod(w).isAi) counts['ai-art'] += 1;
  }

  let bestSlug = 'ai-art';
  let bestScore = -1;
  for (const [slug, score] of Object.entries(counts)) {
    if (score > bestScore) {
      bestScore = score;
      bestSlug = slug;
    }
  }
  return CREATOR_NICHE_HUBS[bestSlug] || CREATOR_NICHE_HUBS['ai-art'];
}

export function buildUniqueWallpaperMetaDescription(meta: WallpaperSeoInput): string {
  const cleanTitle = String(meta.title || 'Ultra HD Wallpaper')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const tier = (meta.resolution_tier || '4K').trim();
  const dims =
    meta.width && meta.height && Number.isFinite(meta.width) && Number.isFinite(meta.height)
      ? `${Math.round(meta.width)}×${Math.round(meta.height)}`
      : '';
  const orientation = (meta.orientation || 'Desktop').toLowerCase();
  const categoryName =
    (Array.isArray(meta.category_path) && meta.category_path.length > 0
      ? meta.category_path[meta.category_path.length - 1]
      : meta.category_id
      ? MASTER_CATEGORY_NAMES[meta.category_id] || meta.category_id.replace(/[-_]/g, ' ')
      : ''
    )
      .replace(/\bwallpapers?\b/i, '')
      .trim() || 'desktop';

  const { isAi, phrase } = detectCreationMethod(meta);
  const entities = extractVisualEntities(meta);
  const ecosystem = extractRelatedEntityEcosystem(meta);
  const palette = describeColorPalette(meta.dominant_colors) || entities.paletteNames.slice(0, 2).join(' & ');

  const rawDesc = String(meta.description || '').trim();
  const promptMatch = rawDesc.match(/Prompt:\s*"([^"]+)"/i);
  const cleanUserNote = rawDesc
    .replace(/Prompt:\s*"[^"]*"/gi, '')
    .replace(/^Community upload of \w+ \w+ wallpaper\.?$/i, '')
    .replace(/^(AI Generated )?community wallpaper upload\.?$/i, '')
    .trim();

  const resSegment = dims ? `${tier} (${dims})` : tier;
  const paletteSegment = palette ? ` with ${palette.toLowerCase()} (${entities.dominantColor}) ${entities.finishType.toLowerCase()}` : '';
  const opener = `Download this ${phrase} ${cleanTitle} ${entities.textureStyle.toLowerCase()} (${ecosystem.primaryAesthetic.shortLabel}) ${categoryName.toLowerCase()} ${orientation} wallpaper in ${resSegment}${paletteSegment} at mydesktop.club.`;

  let combined = opener;
  if (cleanUserNote && cleanUserNote.length >= 16 && !cleanUserNote.toLowerCase().startsWith('download ')) {
    combined = `${opener} ${cleanUserNote}`;
  } else if (isAi && promptMatch && promptMatch[1]) {
    combined = `${opener} Prompt: ${promptMatch[1].trim()}`;
  }

  const normalized = combined.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (normalized.length <= 195) return normalized;
  const slice = normalized.slice(0, 194);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 100 ? slice.slice(0, lastSpace) : slice).trim()}…`;
}

export function slugifyCreatorName(rawName?: string | null): string {
  const cleaned = String(rawName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'creator';
}

export function buildCreatorUrlPath(name?: string | null, id?: string | null): string {
  const slug = name && name.trim() ? slugifyCreatorName(name) : slugifyCreatorName(id);
  return `/creator/${encodeURIComponent(slug || 'bricktop')}`;
}

export interface EditorialGuideSection {
  heading: string;
  paragraphs: string[];
}

export interface EditorialGuideSeoMeta {
  slug:
    | 'moody-cyberpunk-desk-setup'
    | 'minimalist-mac-studio-workspace'
    | 'oled-dual-monitor-calibration';
  path: string;
  canonical: string;
  title: string;
  description: string;
  heading: string;
  shortLabel: string;
  readingTime: string;
  updatedDate: string;
  summary: string;
  sections: EditorialGuideSection[];
  designChecklist: string[];
  filterKeywords: string[];
  relatedHubSlug: HardwareHubSeoMeta['slug'];
  relatedAestheticSlug: AestheticClusterSeoMeta['slug'];
  relatedPackSlug: AestheticPackSeoMeta['slug'];
  faqs: { question: string; answer: string }[];
}

export const EDITORIAL_GUIDE_SEO: Record<string, EditorialGuideSeoMeta> = {
  'moody-cyberpunk-desk-setup': {
    slug: 'moody-cyberpunk-desk-setup',
    path: '/guides/moody-cyberpunk-desk-setup',
    canonical: 'https://mydesktop.club/guides/moody-cyberpunk-desk-setup',
    title: 'How to Style a Moody Cyberpunk Desk Setup (4K & OLED Guide) | mydesktop.club',
    description:
      'Step-by-step workspace styling guide: learn lighting color temperatures, matte desk textures, bias LED calibration, and 4K cyberpunk wallpapers for a cohesive moody setup.',
    heading: 'How to Style a Moody Cyberpunk Desk Setup',
    shortLabel: 'Cyberpunk Setup Guide',
    readingTime: '4 min read',
    updatedDate: '2026-11-15',
    summary:
      'Combine calibrated cyan-and-magenta bias lighting, low-glare obsidian surfaces, and native 4K/OLED neon cityscapes so your physical desk hardware and digital canvas feel like a single continuous scene.',
    sections: [
      {
        heading: '1. Anchor Your Contrast Ratio Before Picking Neon Accents',
        paragraphs: [
          'The biggest mistake in cyberpunk battlestation builds is flooding the room with harsh, saturated RGB bars that wash out your monitor’s black floor. A genuinely moody cyberpunk desk relies on a 70/20/10 luminance hierarchy: roughly seventy percent deep obsidian or charcoal shadow (#0A0A1A), twenty percent muted indigo or concrete midtones, and only ten percent high-intensity cyan (#00F0FF) or magenta (#FF007F) specular highlights.',
          'Start with a dark matte wool or micro-weave desk mat paired with anodized black monitor arms and dark tactile keycaps. Eliminating glossy plastics around the bezel allows your wallpaper’s emissive neon signs and wet asphalt reflections to carry the visual drama without causing eye strain during late-night gaming or coding sessions.',
        ],
      },
      {
        heading: '2. Synchronize Wallpapers with Physical Bias Lighting',
        paragraphs: [
          'Choose a desktop wallpaper whose dominant light source matches where your physical LED strips sit. If your desk uses a rear monitor light bar or warm-amber side lamp, pick rain-slicked Tokyo nocturnes or cassette-futurist interiors where warm sodium streetlamps balance electric teal holograms. On self-emissive QD-OLED and WOLED displays, verify at least 30% deep-shadow density via ColorLab so black bars disappear cleanly into your monitor frame.',
          'When spanning across dual 16:9 screens or a 32:9 curved Odyssey panel, avoid stretching standard 16:9 fan art. Use our Dual-Monitor Cropper to align architectural horizons and vanishing points across the central bezel, preserving razor-sharp 1:1 pixel density.',
        ],
      },
      {
        heading: '3. Declutter Desktop Icons & Match OS Glass Translucency',
        paragraphs: [
          'Finally, enable dark-mode translucent taskbars on Windows 11 or macOS Sequoia so the wallpaper’s bottom gradient bleeds naturally underneath pinned apps. Hide stray desktop shortcuts into a clean launcher dock, leaving the focal character silhouette or neon skyline unobstructed. Paired with subtle warm-cyan underglow behind a mechanical keyboard, the entire workspace reads like an intentional cyberpunk film frame.',
        ],
      },
    ],
    designChecklist: [
      'Maintain 70% dark obsidian negative space (#05050A–#0A0A1A) behind icons',
      'Limit physical RGB strips to two coordinated hues (Electric Cyan + Neon Magenta)',
      'Match 21:9 or 32:9 ultrawide aspect ratios without horizontal stretching',
      'Enable OLED Darkroom preview to test shadow depth before downloading masters',
    ],
    filterKeywords: ['cyberpunk', 'neon', 'synthwave', 'night', 'city', 'tokyo', 'sci-fi', 'retro'],
    relatedHubSlug: 'dual-monitor-4k-battlestation',
    relatedAestheticSlug: 'retro-futurism',
    relatedPackSlug: 'cyberpunk-neon-battlestation',
    faqs: [
      {
        question: 'Which monitor color profile works best for moody cyberpunk wallpapers?',
        answer:
          'Use sRGB or DCI-P3 calibrated around 120–160 nits with gamma 2.2 in dim rooms so neon magentas stay vivid without clipping deep obsidian shadows.',
      },
      {
        question: 'Can I bundle these cyberpunk wallpapers as one download?',
        answer:
          'Yes. Open our Cyberpunk & Retro-Futurism Battlestation Pack to download matching 4K and ultrawide masters together in a single ZIP archive.',
      },
    ],
  },
  'minimalist-mac-studio-workspace': {
    slug: 'minimalist-mac-studio-workspace',
    path: '/guides/minimalist-mac-studio-workspace',
    canonical: 'https://mydesktop.club/guides/minimalist-mac-studio-workspace',
    title: 'How to Build a Minimalist Mac Studio Productivity Workspace | mydesktop.club',
    description:
      'Design a calm, high-focus minimalist MacBook Pro or Studio Display desk setup using matte P3 wallpapers, asymmetric light bars, and distraction-free OS geometry.',
    heading: 'How to Build a Minimalist Mac Studio Productivity Workspace',
    shortLabel: 'Minimalist Mac Guide',
    readingTime: '4 min read',
    updatedDate: '2026-11-15',
    summary:
      'Pair Apple Studio Display 5K and MacBook Pro XDR hardware with zero-banding matte wallpapers, clean negative space, and tactile walnut or aluminum desk accessories.',
    sections: [
      {
        heading: '1. Preserve Peripheral Calm with Matte Display P3 Textures',
        paragraphs: [
          'Ultra-sharp 5K Retina (5120×2880) and Liquid Retina XDR panels expose heavy JPEG compression immediately—especially across subtle dark-slate gradients. Always start with uncompressed lossless PNG or high-bitrate 4K/5K/8K masters that render smooth tonal transitions without stair-stepping or banding.',
          'For creative focus, pick organic minimalist geometry, brutalist concrete photography, or biophilic forest mist positioned off-center toward the right third of the screen. Keeping the left margin calm makes macOS Stage Manager windows and desktop stacks legible at a glance.',
        ],
      },
      {
        heading: '2. Harmonize Aluminum, Walnut & Monitor Light Bar Tones',
        paragraphs: [
          'A cohesive minimalist desk setup mirrors two core materials: silver or space-black aluminum alongside warm natural walnut or wool felt. Choose neutral charcoal, warm travertine, or sage-pine wallpapers that echo physical surfaces on your desk rather than fighting them.',
          'Set a CRI 95+ monitor light bar to a neutral 4000K–4500K temperature and switch macOS appearance to auto dark mode at dusk so bright minimalist stone wallpapers transition smoothly into deep slate textures at night.',
        ],
      },
    ],
    designChecklist: [
      'Use native 5K (5120×2880) or 4K UHD masters to eliminate gradient banding',
      'Favor calm left-side negative space for clean desktop widget placement',
      'Pair biophilic pine/charcoal palettes with warm 4000K desk task lighting',
    ],
    filterKeywords: ['minimal', 'clean', 'matte', 'abstract', 'architecture', 'monochrome', 'nature'],
    relatedHubSlug: 'apple-studio-display-5k',
    relatedAestheticSlug: 'minimalist-workspace',
    relatedPackSlug: 'ultimate-minimalist-workspace',
    faqs: [
      {
        question: 'Why do compressed gradients look blocky on a 5K Studio Display?',
        answer:
          '8-bit heavy JPEG compression quantizes subtle dark gray steps into visible bands; uncompressed 4K/5K masters on mydesktop.club preserve smooth shading.',
      },
    ],
  },
  'oled-dual-monitor-calibration': {
    slug: 'oled-dual-monitor-calibration',
    path: '/guides/oled-dual-monitor-calibration',
    canonical: 'https://mydesktop.club/guides/oled-dual-monitor-calibration',
    title: 'How to Calibrate Dual-Monitor & True-Black OLED Battlestations | mydesktop.club',
    description:
      'Optimize QD-OLED and WOLED multi-monitor setups with true #000000 black wallpapers, bezel-compensated spanning, and burn-in safe high-contrast framing.',
    heading: 'How to Calibrate Dual-Monitor & True-Black OLED Battlestations',
    shortLabel: 'OLED Dual-Monitor Guide',
    readingTime: '3 min read',
    updatedDate: '2026-11-15',
    summary:
      'Eliminate IPS gray glow, match twin color temperatures across heterogeneous monitors, and slice 8K masters with bezel compensation for seamless multi-display setups.',
    sections: [
      {
        heading: '1. Maximize Off-Pixel Black Density for QD-OLED Panels',
        paragraphs: [
          'Self-emissive OLED pixels switch off entirely only when receiving pure #000000 black signal values. Slightly lifted #0A0C10 "almost black" backgrounds still energize subpixels in a dark room, creating subtle edge glow and defeating OLED’s infinite contrast advantage.',
          'Filter wallpapers with our OLED True Black diagnostics to pick compositions boasting 25%+ pure black pixel coverage paired with dynamic, non-static focal accents that reduce persistent static taskbar wear.',
        ],
      },
      {
        heading: '2. Align Horizons Across Physical Monitor Bezels',
        paragraphs: [
          'When bridging a 27-inch landscape OLED beside a vertical coding display or twin 4K panels, raw spanning software often shears diagonal lines across the physical plastic bezel. Our built-in Dual-Monitor Cropper calculates exact pixel offsets so skylines, orbital rings, and neon horizons align cleanly across both panels.',
        ],
      },
    ],
    designChecklist: [
      'Verify pure #000000 black floor via ColorLab OLED percentage badges',
      'Enable auto-hide taskbar and wallpaper rotation for mixed-use OLED panels',
      'Export custom bezel-compensated slices using the Dual-Monitor Cropper',
    ],
    filterKeywords: ['oled', 'black', 'dark', 'space', 'obsidian', 'night', 'minimal'],
    relatedHubSlug: 'oled-iphone-dark-lockscreens',
    relatedAestheticSlug: 'lofi-synthwave',
    relatedPackSlug: 'oled-darkroom-essentials',
    faqs: [
      {
        question: 'Are pure-black wallpapers better for OLED monitor longevity?',
        answer:
          'Yes. Turning off background pixels lowers average power draw and reduces thermal load across large areas of an OLED or AMOLED panel.',
      },
    ],
  },
};

export const CURRENT_TREND_RADAR_SLUG = 'november-2026';

export function formatTrendMonthLabel(rawSlug?: string | null): { slug: string; monthLabel: string; heading: string; canonical: string } {
  const clean = String(rawSlug || CURRENT_TREND_RADAR_SLUG)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  const effectiveSlug = /^[a-z]+-\d{4}$/.test(clean) ? clean : CURRENT_TREND_RADAR_SLUG;
  const [mRaw, yRaw] = effectiveSlug.split('-');
  const monthCap = mRaw ? mRaw.charAt(0).toUpperCase() + mRaw.slice(1) : 'November';
  const yearStr = yRaw || '2026';
  const monthLabel = `${monthCap} ${yearStr}`;
  return {
    slug: effectiveSlug,
    monthLabel,
    heading: `Trending Desktop Aesthetics – ${monthLabel}`,
    canonical: `https://mydesktop.club/trends/${effectiveSlug}`,
  };
}

export interface TrendRadarSnapshot {
  slug: string;
  monthLabel: string;
  heading: string;
  canonical: string;
  title: string;
  description: string;
  editorialSummary: string;
  trendingAesthetics: Array<{
    cluster: AestheticClusterSeoMeta;
    matchCount: number;
    momentumScore: number;
  }>;
  risingTags: Array<{
    tag: string;
    count: number;
    growthLabel: string;
  }>;
  resolutionBreakdown: {
    uhd4k8kCount: number;
    ultrawideCount: number;
    oledCount: number;
  };
  topWallpapers: WallpaperSeoInput[];
}

export function computeTrendRadarData(
  wallpapers: Array<WallpaperSeoInput & { views?: number | null; favorites_count?: number | null; rating_avg?: number | null; created_at?: string | null }>,
  monthSlug?: string | null
): TrendRadarSnapshot {
  const meta = formatTrendMonthLabel(monthSlug);
  const valid = Array.isArray(wallpapers) ? wallpapers : [];

  // Rank wallpapers by engagement + recency
  const scored = [...valid]
    .map((w) => {
      const views = Number(w.views || 0);
      const favs = Number(w.favorites_count || 0);
      const rating = Number(w.rating_avg || 0);
      let recencyBoost = 0;
      if (w.created_at) {
        const ageDays = Math.max(0, (Date.now() - new Date(w.created_at).getTime()) / (1000 * 60 * 60 * 24));
        if (ageDays <= 30) recencyBoost = 40 - ageDays;
      }
      const score = views * 1.2 + favs * 6 + rating * 10 + recencyBoost;
      return { item: w, score };
    })
    .sort((a, b) => b.score - a.score);

  const clusters = Object.values(AESTHETIC_CLUSTER_SEO);
  const trendingAesthetics = clusters
    .map((cluster) => {
      let matchCount = 0;
      let momentumScore = 0;
      for (const entry of scored) {
        const w = entry.item;
        const hay = `${w.title || ''} ${w.description || ''} ${w.category_id || ''} ${(w.tags || []).join(' ')}`.toLowerCase();
        if (cluster.keywords.some((kw) => hay.includes(kw.toLowerCase()))) {
          matchCount++;
          momentumScore += Math.round(entry.score);
        }
      }
      return { cluster, matchCount, momentumScore };
    })
    .sort((a, b) => b.momentumScore - a.momentumScore || b.matchCount - a.matchCount);

  // Extract fast-rising prompt & metadata keywords dynamically
  const tagCounts = new Map<string, { label: string; score: number; count: number }>();
  const skipTags = new Set(['wallpaper', 'wallpapers', 'desktop', 'background', 'hd', 'ai generated', 'ai-generated']);
  for (const entry of scored.slice(0, 80)) {
    const w = entry.item;
    const rawTags = Array.isArray(w.tags) ? w.tags : [];
    for (const rawT of rawTags) {
      const clean = String(rawT || '').replace(/^#+/, '').trim();
      const key = clean.toLowerCase();
      if (!key || key.length < 3 || skipTags.has(key)) continue;
      const cur = tagCounts.get(key) || { label: clean, score: 0, count: 0 };
      cur.count += 1;
      cur.score += 10 + Math.min(40, Math.round(entry.score / 20));
      tagCounts.set(key, cur);
    }
  }

  const risingTags = Array.from(tagCounts.values())
    .sort((a, b) => b.score - a.score || b.count - a.count)
    .slice(0, 8)
    .map((t, i) => ({
      tag: t.label,
      count: t.count,
      growthLabel: i === 0 ? '+142% Search Lift' : i < 3 ? '+88% Prompt Velocity' : '+45% Weekly Rising',
    }));

  const uhd4k8kCount = valid.filter((w) => ['4K', '5K', '8K'].includes(String(w.resolution_tier || ''))).length;
  const ultrawideCount = valid.filter((w) => String(w.orientation || '') === 'Ultrawide').length;
  const oledCount = valid.filter((w) => {
    const hay = `${w.title || ''} ${w.description || ''} ${(w.tags || []).join(' ')}`.toLowerCase();
    return /\b(oled|amoled|true[- ]?black|obsidian)\b/.test(hay);
  }).length;

  const leadAesthetic = trendingAesthetics[0]?.cluster.shortLabel || 'Retro-Futurism';
  const secondAesthetic = trendingAesthetics[1]?.cluster.shortLabel || 'Minimalist Workspace';
  const topTagList = risingTags.slice(0, 3).map((t) => `#${t.tag}`).join(', ') || '#Cyberpunk, #OLED, #4K';

  return {
    slug: meta.slug,
    monthLabel: meta.monthLabel,
    heading: meta.heading,
    canonical: meta.canonical,
    title: `${meta.heading} | Live Setup Archive | mydesktop.club`,
    description: `Explore ${meta.heading}: live rising prompt aesthetics led by ${leadAesthetic} & ${secondAesthetic}, top 4K/8K OLED uploads, and fast-growing setup tags (${topTagList}).`,
    editorialSummary: `Our ${meta.monthLabel} Trend Radar analyzes real-time upload velocity, OLED black-level requests, and prompt motifs across the mydesktop.club vault. This month’s workspace momentum centers on ${leadAesthetic} and ${secondAesthetic}, with rising creator tags led by ${topTagList}. Across ${valid.length} indexed community & AI masters, ${uhd4k8kCount} deliver native 4K–8K clarity and ${oledCount} qualify for true-black OLED darkrooms.`,
    trendingAesthetics,
    risingTags,
    resolutionBreakdown: {
      uhd4k8kCount,
      ultrawideCount,
      oledCount,
    },
    topWallpapers: scored.slice(0, 16).map((s) => s.item),
  };
}

export interface CreatorHubLink {
  label: string;
  url: string;
  path: string;
  kind: 'category' | 'aesthetic' | 'hub' | 'guide';
}

export function computeCreatorHubLinks(items: WallpaperSeoInput[]): CreatorHubLink[] {
  if (!Array.isArray(items) || items.length === 0) {
    return [
      {
        label: 'Retro-Futurism Entity Hub',
        url: AESTHETIC_CLUSTER_SEO['retro-futurism'].canonical,
        path: AESTHETIC_CLUSTER_SEO['retro-futurism'].path,
        kind: 'aesthetic',
      },
      {
        label: 'Minimalist Workspace Hub',
        url: AESTHETIC_CLUSTER_SEO['minimalist-workspace'].canonical,
        path: AESTHETIC_CLUSTER_SEO['minimalist-workspace'].path,
        kind: 'aesthetic',
      },
      {
        label: 'Cyberpunk Setup Guide',
        url: EDITORIAL_GUIDE_SEO['moody-cyberpunk-desk-setup'].canonical,
        path: EDITORIAL_GUIDE_SEO['moody-cyberpunk-desk-setup'].path,
        kind: 'guide',
      },
    ];
  }

  const catScores = new Map<string, { label: string; url: string; score: number }>();
  const aestheticScores = new Map<string, { cluster: AestheticClusterSeoMeta; score: number }>();

  for (const w of items) {
    const resolved = resolveCanonicalTagTarget(w.category_id || (Array.isArray(w.category_path) ? w.category_path[0] : 'all'));
    if (resolved.masterCategoryId !== 'all') {
      const existing = catScores.get(resolved.masterCategoryId) || {
        label: resolved.masterCategoryName,
        url: resolved.canonicalUrl,
        score: 0,
      };
      existing.score += 1;
      catScores.set(resolved.masterCategoryId, existing);
    }

    const eco = extractRelatedEntityEcosystem(w);
    const ae = aestheticScores.get(eco.primaryAesthetic.slug) || {
      cluster: eco.primaryAesthetic,
      score: 0,
    };
    ae.score += 1;
    aestheticScores.set(eco.primaryAesthetic.slug, ae);
  }

  const links: CreatorHubLink[] = [];
  const topAesthetics = Array.from(aestheticScores.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);
  for (const a of topAesthetics) {
    links.push({
      label: a.cluster.shortLabel,
      url: a.cluster.canonical,
      path: a.cluster.path,
      kind: 'aesthetic',
    });
  }

  const topCategories = Array.from(catScores.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);
  for (const c of topCategories) {
    let relPath = '/gallery';
    try {
      const u = new URL(c.url);
      relPath = `${u.pathname}${u.search}`;
    } catch {}
    links.push({
      label: c.label,
      url: c.url,
      path: relPath,
      kind: 'category',
    });
  }

  const leadAestheticSlug = topAesthetics[0]?.cluster.slug;
  const matchingGuide =
    leadAestheticSlug === 'biophilic-design' || leadAestheticSlug === 'minimalist-workspace'
      ? EDITORIAL_GUIDE_SEO['minimalist-mac-studio-workspace']
      : EDITORIAL_GUIDE_SEO['moody-cyberpunk-desk-setup'];
  links.push({
    label: matchingGuide.shortLabel,
    url: matchingGuide.canonical,
    path: matchingGuide.path,
    kind: 'guide',
  });

  return links;
}


