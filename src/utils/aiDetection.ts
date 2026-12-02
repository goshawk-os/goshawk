import { CategoryItem, Wallpaper } from '../types';

const AI_TAG_KEYWORDS = [
  'ai',
  'ai-generated',
  'ai_generated',
  'ai-wallpaper',
  'ai generated',
  'ai created',
  'ai creation',
  'ai art',
  'a.i.',
  'gemini',
  'imagen',
  'midjourney',
  'flux',
  'stable diffusion',
  'stablediffusion',
  'dall-e',
  'dalle',
  'comfyui',
  'leonardo.ai',
  'ideogram',
  'adobe firefly',
  'novelai',
  'synthid',
];

const BINARY_AI_SIGNATURES: { pattern: RegExp; label: string }[] = [
  { pattern: /Midjourney/i, label: 'Midjourney metadata signature' },
  { pattern: /Negative prompt:\s*/i, label: 'Stable Diffusion / Automatic1111 prompt parameters' },
  { pattern: /Steps:\s*\d+,\s*Sampler:/i, label: 'Stable Diffusion generation parameters' },
  { pattern: /CFG scale:\s*[\d.]+/i, label: 'Diffusion CFG scale metadata' },
  { pattern: /ComfyUI/i, label: 'ComfyUI workflow metadata' },
  { pattern: /DALL[·-]E/i, label: 'OpenAI DALL-E metadata' },
  { pattern: /trainedAlgorithmicMedia/i, label: 'C2PA / IPTC AI-Generated DigitalSourceType' },
  { pattern: /compositeWithTrainedAlgorithmicMedia/i, label: 'C2PA AI-Assisted DigitalSourceType' },
  { pattern: /SynthID/i, label: 'Google SynthID AI watermark metadata' },
  { pattern: /Google Imagen|Imagen 3/i, label: 'Google Imagen metadata' },
  { pattern: /Adobe Firefly/i, label: 'Adobe Firefly AI metadata' },
  { pattern: /Black Forest Labs|FLUX\.1/i, label: 'FLUX AI model metadata' },
  { pattern: /Leonardo\.Ai/i, label: 'Leonardo.Ai metadata' },
  { pattern: /Ideogram/i, label: 'Ideogram AI metadata' },
  { pattern: /NovelAI/i, label: 'NovelAI metadata' },
  { pattern: /InvokeAI/i, label: 'InvokeAI metadata' },
];

const FILENAME_AI_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /(^|[-_\s])(midjourney|mj)(-|_|\s|$)/i, label: 'Midjourney filename convention' },
  { pattern: /--ar\s*\d+[:x]\d+/i, label: 'Midjourney aspect-ratio prompt filename' },
  { pattern: /(dall-?e|openai)/i, label: 'DALL-E filename pattern' },
  { pattern: /(comfyui|stablediffusion|stable[-_]diffusion|sdxl)/i, label: 'Stable Diffusion / ComfyUI filename' },
  { pattern: /(^|[-_\s])(ai[-_]?generated|ai[-_]?art|ai[-_]?wallpaper|wp-ai)(-|_|\s|\.|$)/i, label: 'AI-generated filename tag' },
  { pattern: /(gemini[-_]ai|imagen[-_]3|firefly[-_]ai|ideogram|leonardo[-_]ai|flux[-_]dev|flux[-_]pro)/i, label: 'AI generator filename' },
];

const EXCLUSIVE_AI_CATEGORY_IDS = new Set([
  'ai',
  'vehicles-and-transport',
  'animals-and-creatures',
  'landscapes',
  'nature-landscapes',
]);

/**
 * Canonical check whether an existing Wallpaper record is an AI creation.
 */
export function isWallpaperAiCreated(w: Partial<Wallpaper> | null | undefined): boolean {
  if (!w) return false;

  if (w.id && w.id.startsWith('wp-ai-')) return true;

  if (w.category_id && EXCLUSIVE_AI_CATEGORY_IDS.has(w.category_id.toLowerCase().trim())) {
    return true;
  }

  if (
    Array.isArray(w.category_path) &&
    w.category_path.some((p) => {
      const lower = (p || '').toLowerCase().trim();
      return (
        lower === 'ai' ||
        lower === 'ai gallery' ||
        lower === 'ai studio' ||
        lower.includes('a.i.') ||
        lower.includes('ai creation')
      );
    })
  ) {
    return true;
  }

  if (
    Array.isArray(w.tags) &&
    w.tags.some((t) => {
      const s = (t || '').toLowerCase().trim();
      return AI_TAG_KEYWORDS.some((kw) => s === kw || (kw.length > 3 && s.includes(kw)));
    })
  ) {
    return true;
  }

  if (
    w.watermark_note &&
    (w.watermark_note.includes('AI Generated') ||
      w.watermark_note.includes('AI Studio') ||
      w.watermark_note.includes('AI Creation'))
  ) {
    return true;
  }

  if (w.description) {
    const desc = w.description.toLowerCase();
    if (
      desc.includes('ai generated') ||
      desc.includes('ai-generated') ||
      desc.includes('prompt:') ||
      desc.includes('generated with gemini') ||
      desc.includes('midjourney') ||
      desc.includes('stable diffusion')
    ) {
      return true;
    }
  }

  if (w.title) {
    const title = w.title.toLowerCase();
    if (/\bai\b/.test(title) || title.includes('a.i.')) {
      return true;
    }
  }

  return false;
}

/**
 * Determines whether a wallpaper was generated inside the site's AI Wallpaper Studio
 * (as opposed to an externally generated AI image uploaded via the Upload Modal).
 */
export function isAiStudioCreation(w: Partial<Wallpaper> | null | undefined): boolean {
  if (!w) return false;
  if (w.id && w.id.startsWith('wp-ai-')) return true;
  if (w.description && w.description.includes('Created in AI Wallpaper Studio')) return true;
  if (w.watermark_note === 'AI Generated Original') return true;
  if (w.uploader_name === 'Club AI Studio' || w.uploader_id === 'user-ai-creator') return true;
  return false;
}

/**
 * Builds normalized metadata updates that permanently assign a wallpaper to the AI Gallery
 * under the chosen AI category (preserving AI origin even if category IDs overlap with Classic).
 */
export function buildAiSectionUpdates(
  wp: Partial<Wallpaper>,
  targetAiCategoryId: string,
  aiCategoriesTree: CategoryItem[]
): Partial<Wallpaper> {
  const parent = aiCategoriesTree.find((p) => p.id === targetAiCategoryId);
  let catName = parent?.name;
  if (!catName) {
    for (const p of aiCategoriesTree) {
      const child = p.children?.find((c) => c.id === targetAiCategoryId);
      if (child) {
        catName = child.name;
        break;
      }
    }
  }
  const finalCatName = catName || targetAiCategoryId;
  const rootPrefix = isAiStudioCreation(wp) ? 'AI Studio' : 'AI Gallery';
  const existingTags = Array.isArray(wp.tags) ? wp.tags : ['wallpaper'];
  const hasAiTag = existingTags.some((t) => {
    const s = (t || '').toLowerCase().trim();
    return s === 'ai-generated' || s === 'ai generated' || s === 'ai-wallpaper';
  });
  const nextTags = hasAiTag ? existingTags : [...existingTags, 'ai-generated'];

  return {
    category_id: targetAiCategoryId,
    category_path: [rootPrefix, finalCatName],
    tags: nextTags,
  };
}

/**
 * Builds normalized metadata updates that move/save an uploaded wallpaper into the Classic Gallery,
 * stripping AI-only tags and AI Gallery path markers so it displays in Classic mode.
 */
export function buildClassicSectionUpdates(
  wp: Partial<Wallpaper>,
  targetClassicCategoryId: string,
  classicCategoriesTree: CategoryItem[]
): Partial<Wallpaper> {
  let classicPath: string[] = [targetClassicCategoryId];
  for (const p of classicCategoriesTree) {
    if (p.id === targetClassicCategoryId) {
      classicPath = [p.name];
      break;
    }
    const child = p.children?.find((c) => c.id === targetClassicCategoryId);
    if (child) {
      classicPath = [p.name, child.name];
      break;
    }
  }

  const existingTags = Array.isArray(wp.tags) ? wp.tags : ['wallpaper'];
  const cleanedTags = existingTags.filter((t) => {
    const s = (t || '').toLowerCase().trim();
    return !AI_TAG_KEYWORDS.some((kw) => s === kw || (kw.length > 3 && s.includes(kw)));
  });

  const updates: Partial<Wallpaper> = {
    category_id: targetClassicCategoryId,
    category_path: classicPath,
    tags: cleanedTags.length > 0 ? cleanedTags : ['wallpaper'],
  };

  if (wp.watermark_note && wp.watermark_note.includes('AI')) {
    updates.watermark_note = 'Verified by Administrator.';
  }

  return updates;
}

/**
 * Resolves the effective AI-Only category ID for an AI wallpaper,
 * gracefully mapping legacy `category_id === 'ai'` items to the 6 AI categories.
 */
export function getEffectiveAiCategoryId(
  w: Partial<Wallpaper>,
  validAiCatIds: string[] | Set<string> = [
    'people',
    'vehicles-and-transport',
    'animals-and-creatures',
    'landscapes',
    'space',
    'sci-fi',
  ]
): string {
  const rawId = (w.category_id || '').trim();
  const isValid = validAiCatIds instanceof Set ? validAiCatIds.has(rawId) : validAiCatIds.includes(rawId);
  if (rawId && rawId !== 'ai' && isValid) {
    return rawId;
  }

  const haystack = [
    w.title || '',
    w.description || '',
    ...(Array.isArray(w.tags) ? w.tags : []),
  ]
    .join(' ')
    .toLowerCase();

  if (/(cyborg|cyberpunk|mecha|robot|android|sci-fi|scifi|futuristic|neon city)/.test(haystack)) {
    return 'sci-fi';
  }
  if (/(galaxy|nebula|planet|cosmos|astronaut|starship|black hole|orbit|solar)/.test(haystack)) {
    return 'space';
  }
  if (/(car|supercar|motorcycle|bike|aircraft|jet|train|ship|vehicle|racing)/.test(haystack)) {
    return 'vehicles-and-transport';
  }
  if (/(wolf|cat|dog|tiger|lion|dragon|bird|eagle|fox|creature|monster|animal|wildlife)/.test(haystack)) {
    return 'animals-and-creatures';
  }
  if (/(sunset|sunrise|mountain|forest|ocean|lake|desert|valley|landscape|cliff|waterfall)/.test(haystack) && !/(woman|women|girl|man|portrait|bikini|model)/.test(haystack)) {
    return 'landscapes';
  }

  return 'people';
}

/**
 * Strips any A.I. Creations category/subcategory from a Classic category tree.
 */
export function stripAiFromClassicCategories(tree: CategoryItem[]): CategoryItem[] {
  const isAiCatNode = (c: CategoryItem) => {
    const id = (c.id || '').toLowerCase();
    const slug = (c.slug || '').toLowerCase();
    const name = (c.name || '').toLowerCase();
    return (
      id === 'ai' ||
      slug === 'ai' ||
      name === 'ai' ||
      name.includes('a.i. creation') ||
      name.includes('ai creation') ||
      name.includes('ai art') ||
      name.includes('a.i. art')
    );
  };

  return tree
    .filter((parent) => !isAiCatNode(parent))
    .map((parent) => ({
      ...parent,
      description: parent.description
        ? parent.description.replace(/,?\s*A\.?I\.?\s*Art,?/gi, ',').replace(/^,\s*/, '').replace(/,\s*,/g, ',')
        : parent.description,
      children: Array.isArray(parent.children)
        ? parent.children.filter((child) => !isAiCatNode(child))
        : [],
    }));
}

/**
 * Inspects a local image File's binary metadata chunks (PNG tEXt/iTXt, EXIF, XMP, C2PA)
 * and filename for AI generation signatures when uploading in Classic Mode.
 */
export async function detectAiFromImageFile(file: File): Promise<{ isAi: boolean; reason: string }> {
  // 1. Check filename conventions
  for (const rule of FILENAME_AI_PATTERNS) {
    if (rule.pattern.test(file.name)) {
      return { isAi: true, reason: `Detected ${rule.label} ("${file.name}")` };
    }
  }

  // 2. Inspect binary header & trailer slices (non-blocking, fast ArrayBuffer slice)
  try {
    const headSize = Math.min(file.size, 196 * 1024); // First 196 KB covers PNG tEXt/iTXt, JPEG EXIF/XMP/C2PA
    const headBuf = await file.slice(0, headSize).arrayBuffer();
    const decoder = new TextDecoder('latin1');
    let combinedText = decoder.decode(headBuf);

    if (file.size > headSize) {
      const tailSize = Math.min(file.size - headSize, 64 * 1024);
      const tailBuf = await file.slice(file.size - tailSize, file.size).arrayBuffer();
      combinedText += '\n' + decoder.decode(tailBuf);
    }

    for (const sig of BINARY_AI_SIGNATURES) {
      if (sig.pattern.test(combinedText)) {
        return { isAi: true, reason: `Detected embedded ${sig.label} in image file` };
      }
    }
  } catch {
    // Ignore binary read fallback errors
  }

  return { isAi: false, reason: '' };
}

/**
 * Inspects user-entered title, description, tags, or URL for AI indicators in Classic Upload.
 */
export function detectAiFromMetadataText(
  title: string,
  description: string,
  tags: string[],
  url?: string
): { isAi: boolean; reason: string } {
  if (url) {
    const lowerUrl = url.toLowerCase();
    if (
      lowerUrl.includes('midjourney') ||
      lowerUrl.includes('oaidalle') ||
      lowerUrl.includes('civitai.com') ||
      lowerUrl.includes('lexica.art') ||
      lowerUrl.includes('ideogram.ai') ||
      lowerUrl.includes('leonardo.ai')
    ) {
      return { isAi: true, reason: 'URL points to an AI image generation service' };
    }
  }

  for (const rawTag of tags) {
    const t = (rawTag || '').toLowerCase().trim();
    if (AI_TAG_KEYWORDS.some((kw) => t === kw || (kw.length > 3 && t.includes(kw)))) {
      return { isAi: true, reason: `Tag "#${rawTag}" indicates an AI creation` };
    }
  }

  const combined = `${title} ${description}`.toLowerCase();
  if (
    /\b(ai[- ]generated|ai[- ]created|ai[- ]art|a\.i\.|midjourney|stable diffusion|dall-?e|comfyui|flux\.1|adobe firefly|google imagen)\b/i.test(
      combined
    )
  ) {
    return { isAi: true, reason: 'Title or description references AI generation' };
  }

  return { isAi: false, reason: '' };
}
