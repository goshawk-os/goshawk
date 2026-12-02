import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Orientation, ResolutionTier } from '../types';
import { buildFlatCategories } from '../data/categoriesData';
import { detectAiFromImageFile, detectAiFromMetadataText } from '../utils/aiDetection';
import { uploadWallpaperFile, buildSeoUploadFilename } from '../services/storageService';
import { buildUniqueWallpaperMetaDescription } from '../../shared/seoMetadata';
import { UnderMaintenancePage } from './UnderMaintenancePage';
import {
  X,
  Upload,
  Image as ImageIcon,
  CheckCircle,
  ShieldAlert,
  ShieldCheck,
  Link as LinkIcon,
  Layers,
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  CloudUpload,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';

interface QueuedItem {
  id: string;
  file?: File;
  title: string;
  description: string;
  url: string;
  original_filename: string;
  width: number;
  height: number;
  file_size: number;
  file_size_formatted: string;
  orientation: Orientation;
  resolution_tier: ResolutionTier;
  category_id: string;
  tags: string[];
  is_nsfw: boolean;
  aiDetected?: boolean;
  aiReason?: string;
  userDeclaredAi?: boolean;
  dominant_colors?: string[];
}

const extractDominantHexColors = (img: HTMLImageElement): string[] => {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    if (!ctx) return ['#0A2A5E', '#05070D', '#3B82F6'];
    ctx.drawImage(img, 0, 0, 16, 16);
    const data = ctx.getImageData(0, 0, 16, 16).data;
    const buckets = new Map<string, number>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      // Quantize to 32-step buckets to group nearby shades cleanly
      const r = Math.min(255, Math.round(data[i] / 32) * 32);
      const g = Math.min(255, Math.round(data[i + 1] / 32) * 32);
      const b = Math.min(255, Math.round(data[i + 2] / 32) * 32);
      const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      buckets.set(hex, (buckets.get(hex) || 0) + 1);
    }
    const sorted = Array.from(buckets.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([hex]) => hex);
    return sorted.length > 0 ? sorted : ['#0A2A5E', '#05070D', '#3B82F6'];
  } catch {
    return ['#0A2A5E', '#05070D', '#3B82F6'];
  }
};

const AI_PRESET_UPLOADS = [
  {
    title: 'Neon Cyberpunk Shibuya Rain 4K',
    filename: 'midjourney_shibuya_neon_rain_4k.png',
    url: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=3840&q=90',
    category_id: 'sci-fi',
    tags: ['ai-generated', 'midjourney', 'sci-fi', '4k'],
    isAiSample: true,
  },
  {
    title: 'Minimalist Titanium Monolith 32:9',
    filename: 'flux_titanium_monolith_5120x1440.png',
    url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=5120&q=90',
    category_id: 'landscapes',
    tags: ['ai-generated', 'flux', 'landscapes', '5k'],
    isAiSample: true,
  },
  {
    title: 'Cyber Portrait AMOLED Concept',
    filename: 'stable_diffusion_cyber_portrait.jpg',
    url: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=2160&q=90',
    category_id: 'people',
    tags: ['ai-generated', 'people', '4k'],
    isAiSample: true,
  },
];

const CLASSIC_PRESET_UPLOADS = [
  {
    title: 'Alpine Dolomites Golden Hour Photo',
    filename: 'dolomites_canon_r5_raw_4k.jpg',
    url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=3840&q=90',
    category_id: 'nature',
    tags: ['photography', 'mountains', 'nature', '4k'],
    isAiSample: false,
  },
  {
    title: 'Nordic Glass Architecture Twilight',
    filename: 'oslo_opera_architecture_4k.jpg',
    url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=3840&q=90',
    category_id: 'architecture',
    tags: ['architecture', 'minimal', 'photography', '4k'],
    isAiSample: false,
  },
  {
    title: 'Midjourney Cyber Concept',
    filename: 'midjourney_v6_cyber_city_upscaled.png',
    url: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=3840&q=90',
    category_id: 'digital-art',
    tags: ['midjourney', 'ai-generated', 'cyberpunk'],
    isAiSample: true,
  },
];

export const UploadModal: React.FC = () => {
  const {
    isUploadModalOpen,
    setIsUploadModalOpen,
    setIsAiStudioOpen,
    isAiOnlyMode,
    setIsAiOnlyMode,
    aiCategoriesTree,
    classicCategoriesTree,
    submitUpload,
    submitBatchUpload,
    showToast,
    formSettings,
    categoriesTree,
    droppedFilesToUpload,
    setDroppedFilesToUpload,
    currentUser,
    isAdmin,
    isStaff,
    isSectionUnderMaintenance,
    theme,
  } = useApp();

  const [queue, setQueue] = useState<QueuedItem[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragCounterRef = useRef<number>(0);

  // Consume any files dropped from window level
  useEffect(() => {
    if (droppedFilesToUpload && droppedFilesToUpload.length > 0) {
      handleFiles(droppedFilesToUpload);
      setDroppedFilesToUpload([]);
    }
  }, [droppedFilesToUpload]);

  // Fallback direct URL input
  const [directUrl, setDirectUrl] = useState<string>('');
  const [tagsInput, setTagsInput] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Batch synchronization toggles ("All images are the same category" / "All images share the same tags")
  const [syncCategoryAll, setSyncCategoryAll] = useState<boolean>(false);
  const [syncTagsAll, setSyncTagsAll] = useState<boolean>(false);

  const activeItem = queue[activeIndex] || null;

  // Uploading state & controls
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadStatusText, setUploadStatusText] = useState<string>('');
  const [autoPublish, setAutoPublish] = useState<boolean>(true);
  const uploadAbortRef = useRef<boolean>(false);

  const getDefaultCategoryId = (aiMode: boolean) => {
    if (aiMode) {
      return aiCategoriesTree.find((c) => c.id === 'landscapes')?.id || aiCategoriesTree[0]?.id || 'landscapes';
    }
    return classicCategoriesTree[0]?.id || 'abstract';
  };

  // Evaluate whether a queued item is an AI creation (via file metadata, filename, text/tags, or user declaration)
  const evaluateItemAiStatus = (item: QueuedItem): { isAi: boolean; reason: string } => {
    if (item.userDeclaredAi) {
      return {
        isAi: true,
        reason: 'Marked as an AI-created wallpaper',
      };
    }
    if (item.aiDetected) {
      return {
        isAi: true,
        reason: item.aiReason || 'AI generator signature detected in image file',
      };
    }
    const textCheck = detectAiFromMetadataText(
      item.title,
      item.description,
      item.tags,
      `${item.original_filename} ${item.url}`
    );
    if (textCheck.isAi) {
      return {
        isAi: true,
        reason: textCheck.reason || 'AI generator reference detected in title, tags, or filename',
      };
    }
    return { isAi: false, reason: '' };
  };

  // Process a single File object into QueuedItem without Base64 strings + scan for AI metadata
  const parseImageFile = async (file: File): Promise<QueuedItem> => {
    const aiScan = await detectAiFromImageFile(file);
    return new Promise((resolve) => {
      // Use lightweight Object URL for instant preview without 1MB+ base64 bloat
      const previewUrl = URL.createObjectURL(file);
      const img = new Image();
      img.src = previewUrl;
      img.onload = () => {
        const w = img.naturalWidth || 3840;
        const h = img.naturalHeight || 2160;
        const ratio = w / h;

        let ori: Orientation = 'Landscape';
        if (Math.abs(w - h) < 60) {
          ori = 'Square';
        } else if (ratio >= 2.0) {
          ori = 'Ultrawide';
        } else if (ratio < 0.9) {
          ori = 'Portrait';
        } else {
          ori = 'Landscape';
        }

        let tier: ResolutionTier = 'HD';
        const maxDim = Math.max(w, h);
        if (maxDim >= 7680) tier = '8K';
        else if (maxDim >= 5120 || (ori === 'Ultrawide' && w >= 5120)) tier = '5K';
        else if (maxDim >= 3840 || (ori === 'Ultrawide' && w >= 3440)) tier = '4K';
        else if (maxDim >= 2560) tier = 'QHD';
        else tier = 'HD';

        const mb = (file.size / (1024 * 1024)).toFixed(1);
        const rawName = file.name.replace(/\.[^/.]+$/, '');
        const cleanTitle = rawName
          .replace(/[-_]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase())
          .trim();

        const defaultCat = getDefaultCategoryId(isAiOnlyMode);
        const defaultTags = isAiOnlyMode
          ? ['ai-generated', 'ai-wallpaper', tier.toLowerCase()]
          : [tier.toLowerCase(), ori.toLowerCase()];

        const extractedPalette = extractDominantHexColors(img);
        const autoSeoDesc = buildUniqueWallpaperMetaDescription({
          id: isAiOnlyMode || aiScan.isAi ? 'wp-ai-draft' : 'wp-draft',
          title: cleanTitle || 'Untitled Wallpaper',
          resolution_tier: tier,
          width: w,
          height: h,
          orientation: ori,
          category_id:
            syncCategoryAll && queue.length > 0
              ? activeItem?.category_id || queue[0].category_id
              : defaultCat,
          tags:
            syncTagsAll && queue.length > 0
              ? [...(activeItem?.tags || queue[0].tags)]
              : defaultTags,
          dominant_colors: extractedPalette,
        });

        resolve({
          id: 'item-' + Math.random().toString(36).substring(2, 9),
          file,
          title: cleanTitle || 'Untitled Wallpaper',
          description: autoSeoDesc,
          url: previewUrl,
          original_filename: file.name,
          width: w,
          height: h,
          file_size: parseFloat(mb) || 5.0,
          file_size_formatted: `${mb} MB`,
          orientation: ori,
          resolution_tier: tier,
          category_id:
            syncCategoryAll && queue.length > 0
              ? activeItem?.category_id || queue[0].category_id
              : defaultCat,
          tags:
            syncTagsAll && queue.length > 0
              ? [...(activeItem?.tags || queue[0].tags)]
              : defaultTags,
          is_nsfw: false,
          aiDetected: aiScan.isAi,
          aiReason: aiScan.reason,
          userDeclaredAi: false,
          dominant_colors: extractedPalette,
        });
      };

      img.onerror = () => {
        const mb = (file.size / (1024 * 1024)).toFixed(1);
        const defaultCat = getDefaultCategoryId(isAiOnlyMode);
        const defaultTags = isAiOnlyMode
          ? ['ai-generated', 'ai-wallpaper', '4k']
          : ['4k', 'wallpaper'];
        resolve({
          id: 'item-' + Math.random().toString(36).substring(2, 9),
          file,
          title: file.name.replace(/\.[^/.]+$/, ''),
          description: isAiOnlyMode
            ? 'AI Generated community wallpaper upload.'
            : 'Community wallpaper upload.',
          url: previewUrl,
          original_filename: file.name,
          width: 3840,
          height: 2160,
          file_size: parseFloat(mb) || 5.0,
          file_size_formatted: `${mb} MB`,
          orientation: 'Landscape',
          resolution_tier: '4K',
          category_id:
            syncCategoryAll && queue.length > 0
              ? activeItem?.category_id || queue[0].category_id
              : defaultCat,
          tags:
            syncTagsAll && queue.length > 0
              ? [...(activeItem?.tags || queue[0].tags)]
              : defaultTags,
          is_nsfw: false,
          aiDetected: aiScan.isAi,
          aiReason: aiScan.reason,
          userDeclaredAi: false,
        });
      };
    });
  };

  const handleFiles = async (files: File[]) => {
    const imageFiles = Array.from(files).filter(
      (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|gif)$/i.test(f.name)
    );

    if (imageFiles.length === 0) {
      showToast({
        type: 'warning',
        title: 'No Supported Images Found',
        message: 'Please drop PNG, JPG, WEBP, or AVIF wallpaper images.',
      });
      return;
    }

    try {
      const newItems = await Promise.all(imageFiles.map(parseImageFile));
      setQueue((prev) => {
        let updated = [...prev, ...newItems];
        if (syncCategoryAll && updated.length > 0) {
          const targetCat = updated[0].category_id;
          updated = updated.map((item) => ({ ...item, category_id: targetCat }));
        }
        if (syncTagsAll && updated.length > 0) {
          const targetTags = [...updated[0].tags];
          updated = updated.map((item) => ({ ...item, tags: [...targetTags] }));
        }
        if (prev.length === 0) {
          setActiveIndex(0);
        }
        return updated;
      });

      const detectedAiCount = newItems.filter((i) => i.aiDetected).length;
      if (!isAiOnlyMode && detectedAiCount > 0) {
        showToast({
          type: 'warning',
          title: 'AI Creation Detected in Classic Upload',
          message: `${detectedAiCount} file${detectedAiCount > 1 ? 's were' : ' was'} flagged as AI-created. Switch to the AI-Only section to upload AI wallpapers.`,
        });
      } else {
        showToast({
          type: 'success',
          title: imageFiles.length > 1 ? `${imageFiles.length} Images Loaded` : 'Image Loaded',
          message: imageFiles.length > 1
            ? `${imageFiles.length} wallpapers added to the upload batch.`
            : `Auto-detected specifications for "${newItems[0].title}".`,
        });
      }
    } catch (e) {
      showToast({
        type: 'error',
        title: 'File Read Error',
        message: 'Failed to process one or more dropped image files.',
      });
    }
  };

  // Listen for window-level drag-drop custom event
  useEffect(() => {
    const handleDroppedEvent = (e: Event) => {
      const custom = e as CustomEvent<File[]>;
      if (custom.detail && custom.detail.length > 0) {
        handleFiles(custom.detail);
      }
    };

    window.addEventListener('mywp-dropped-files', handleDroppedEvent);
    return () => {
      window.removeEventListener('mywp-dropped-files', handleDroppedEvent);
    };
  }, []);

  if (!isUploadModalOpen) return null;

  // Drop zone events
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);

    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(Array.from(e.target.files));
      e.target.value = '';
    }
  };

  const updateActiveItem = (patch: Partial<QueuedItem>) => {
    if (!activeItem) return;
    setQueue((prev) =>
      prev.map((item, idx) => (idx === activeIndex ? { ...item, ...patch } : item))
    );
  };

  const handleToggleSyncCategory = (checked: boolean) => {
    setSyncCategoryAll(checked);
    if (checked && activeItem) {
      setQueue((prev) => prev.map((item) => ({ ...item, category_id: activeItem.category_id })));
      showToast({
        type: 'info',
        title: 'Category Auto-Fill Enabled',
        message: 'All wallpapers in this upload group now share the same category.',
      });
    }
  };

  const handleCategoryChange = (newCatId: string) => {
    if (syncCategoryAll) {
      setQueue((prev) => prev.map((item) => ({ ...item, category_id: newCatId })));
    } else {
      updateActiveItem({ category_id: newCatId });
    }
  };

  const handleToggleSyncTags = (checked: boolean) => {
    setSyncTagsAll(checked);
    if (checked && activeItem) {
      setQueue((prev) => prev.map((item) => ({ ...item, tags: [...activeItem.tags] })));
      showToast({
        type: 'info',
        title: 'Tags Auto-Fill Enabled',
        message: 'All wallpapers in this upload group now share the same tags.',
      });
    }
  };

  const removeItem = (idxToRemove: number) => {
    setQueue((prev) => {
      const next = prev.filter((_, idx) => idx !== idxToRemove);
      if (activeIndex >= next.length) {
        setActiveIndex(Math.max(0, next.length - 1));
      }
      return next;
    });
  };

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!activeItem) return;
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const clean = tagsInput.trim().replace(/^#/, '').toLowerCase();
      if (clean) {
        if (syncTagsAll) {
          setQueue((prev) =>
            prev.map((item) =>
              item.tags.includes(clean) ? item : { ...item, tags: [...item.tags, clean] }
            )
          );
        } else if (!activeItem.tags.includes(clean)) {
          updateActiveItem({ tags: [...activeItem.tags, clean] });
        }
        setTagsInput('');
      }
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (!activeItem) return;
    if (syncTagsAll) {
      setQueue((prev) =>
        prev.map((item) => ({
          ...item,
          tags: item.tags.filter((t) => t !== tagToRemove),
        }))
      );
    } else {
      updateActiveItem({ tags: activeItem.tags.filter((t) => t !== tagToRemove) });
    }
  };

  const handlePresetSelect = (preset: (typeof AI_PRESET_UPLOADS)[0]) => {
    const newItem: QueuedItem = {
      id: 'preset-' + Math.random().toString(36).substring(2, 9),
      title: preset.title,
      description: `Community upload of ${preset.title}.`,
      url: preset.url,
      original_filename: preset.filename,
      width: 3840,
      height: 2160,
      file_size: 11.5,
      file_size_formatted: '11.5 MB',
      orientation: 'Landscape',
      resolution_tier: '4K',
      category_id: preset.category_id,
      tags: [...preset.tags],
      is_nsfw: false,
      aiDetected: preset.isAiSample,
      aiReason: preset.isAiSample
        ? 'AI generator signature detected in filename & metadata (Midjourney)'
        : undefined,
      userDeclaredAi: false,
    };
    setQueue((prev) => [...prev, newItem]);
    setActiveIndex(queue.length);
  };

  const handleDirectUrlLoad = (url: string) => {
    setDirectUrl(url);
    if (!url.trim()) return;
    const cleanUrl = url.trim();
    const urlAiCheck = detectAiFromMetadataText('Web Wallpaper Import', '', [], cleanUrl);
    const img = new Image();
    img.src = cleanUrl;
    img.onload = () => {
      const w = img.naturalWidth || 3840;
      const h = img.naturalHeight || 2160;
      const ratio = w / h;
      let ori: Orientation = 'Landscape';
      if (Math.abs(w - h) < 60) ori = 'Square';
      else if (ratio >= 2.0) ori = 'Ultrawide';
      else if (ratio < 0.9) ori = 'Portrait';

      let tier: ResolutionTier = 'HD';
      const maxDim = Math.max(w, h);
      if (maxDim >= 7680) tier = '8K';
      else if (maxDim >= 5120) tier = '5K';
      else if (maxDim >= 3840) tier = '4K';
      else if (maxDim >= 2560) tier = 'QHD';

      const newItem: QueuedItem = {
        id: 'url-' + Math.random().toString(36).substring(2, 9),
        title: 'Web Wallpaper Import',
        description: `Imported ${tier} ${ori} wallpaper.`,
        url: cleanUrl,
        original_filename: 'web_wallpaper_import.png',
        width: w,
        height: h,
        file_size: 8.5,
        file_size_formatted: '8.5 MB',
        orientation: ori,
        resolution_tier: tier,
        category_id: getDefaultCategoryId(isAiOnlyMode),
        tags: isAiOnlyMode
          ? ['web-import', 'ai-generated', tier.toLowerCase()]
          : ['web-import', tier.toLowerCase()],
        is_nsfw: false,
        aiDetected: urlAiCheck.isAi,
        aiReason: urlAiCheck.reason,
        userDeclaredAi: false,
      };
      setQueue((prev) => [...prev, newItem]);
      setActiveIndex(queue.length);
      setDirectUrl('');
    };
  };

  // Redirect Classic queue with AI items over to the AI-Only section seamlessly
  const handleRedirectQueueToAiOnly = () => {
    const defaultAiCat = aiCategoriesTree.find((c) => c.id === 'landscapes')?.id || aiCategoriesTree[0]?.id || 'landscapes';
    const validAiIds = new Set(aiCategoriesTree.map((c) => c.id));
    setQueue((prev) =>
      prev.map((item) => {
        let mappedCat = item.category_id;
        if (!validAiIds.has(mappedCat)) {
          const text = `${item.title} ${item.description} ${item.tags.join(' ')}`.toLowerCase();
          if (/\b(space|galaxy|nebula|planet|cosmos|astronaut)\b/.test(text) && validAiIds.has('space')) {
            mappedCat = 'space';
          } else if (/\b(cyberpunk|sci-fi|scifi|robot|mech|neon|futuristic)\b/.test(text) && validAiIds.has('sci-fi')) {
            mappedCat = 'sci-fi';
          } else if (/\b(car|vehicle|supercar|motorcycle|ship|plane|train)\b/.test(text) && validAiIds.has('vehicles-and-transport')) {
            mappedCat = 'vehicles-and-transport';
          } else if (/\b(animal|wolf|cat|dog|dragon|tiger|bird|creature)\b/.test(text) && validAiIds.has('animals-and-creatures')) {
            mappedCat = 'animals-and-creatures';
          } else if (/\b(portrait|girl|woman|man|warrior|person|character)\b/.test(text) && validAiIds.has('people')) {
            mappedCat = 'people';
          } else {
            mappedCat = defaultAiCat;
          }
        }
        const mergedTags = Array.from(new Set([...item.tags, 'ai-generated', 'ai-wallpaper']));
        return {
          ...item,
          category_id: mappedCat,
          tags: mergedTags,
        };
      })
    );
    setIsAiOnlyMode(true);
    showToast({
      type: 'success',
      title: 'Switched to AI-Only Section',
      message: 'Your AI wallpaper queue is ready! Choose an AI category and upload to the AI-Only gallery.',
    });
  };

  const handleRemoveAiItemsFromClassicQueue = () => {
    setQueue((prev) => {
      const remaining = prev.filter((item) => !evaluateItemAiStatus(item).isAi);
      setActiveIndex(0);
      return remaining;
    });
    showToast({
      type: 'info',
      title: 'AI Files Removed from Classic Queue',
      message: 'Removed AI-flagged files so you can continue uploading non-AI Classic wallpapers.',
    });
  };

  const flaggedClassicAiItems = !isAiOnlyMode
    ? queue
        .map((item, idx) => ({ item, idx, status: evaluateItemAiStatus(item) }))
        .filter((entry) => entry.status.isAi)
    : [];

  const hasClassicAiBlock = !isAiOnlyMode && flaggedClassicAiItems.length > 0;

  const handleCloseModal = () => {
    uploadAbortRef.current = true;
    setIsUploading(false);
    setIsUploadModalOpen(false);
    setQueue([]);
    setActiveIndex(0);
    setDirectUrl('');
    setTagsInput('');
    setUploadStatusText('');
    setSyncCategoryAll(false);
    setSyncTagsAll(false);
  };

  const handleCancelUpload = () => {
    uploadAbortRef.current = true;
    setIsUploading(false);
    setUploadStatusText('');
    showToast({
      type: 'warning',
      title: 'Upload Cancelled',
      message: 'Upload process was cancelled.',
    });
  };

  const flatActiveCategories = buildFlatCategories(isAiOnlyMode ? aiCategoriesTree : classicCategoriesTree);

  const handleSubmitAll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (queue.length === 0) {
      showToast({
        type: 'error',
        title: 'No Wallpapers Selected',
        message: 'Please choose or drag & drop wallpaper image files to upload.',
      });
      return;
    }

    if (!isAiOnlyMode) {
      const blocked = queue.find((item) => evaluateItemAiStatus(item).isAi);
      if (blocked) {
        showToast({
          type: 'warning',
          title: 'AI Creations Go in the AI-Only Section',
          message: `"${blocked.title}" was detected as an AI creation. Switch to the AI-Only section to upload it.`,
        });
        return;
      }
    }

    uploadAbortRef.current = false;
    setIsUploading(true);
    setUploadStatusText('Preparing raw image files for local server storage...');

    try {
      const payload = [];
      for (let i = 0; i < queue.length; i++) {
        if (uploadAbortRef.current) break;

        const item = queue[i];
        let finalUrl = item.url;
        let finalThumbnail = item.url;

        const categoryNode = flatActiveCategories.find((c) => c.id === item.category_id);
        const category_path = categoryNode
          ? categoryNode.path
          : [isAiOnlyMode ? 'Landscapes' : 'Patterns & Abstract'];
        const categoryLabel = category_path[category_path.length - 1] || 'Desktop';

        if (item.file) {
          const seoName = buildSeoUploadFilename(item.title, item.resolution_tier, item.original_filename || item.file.name);
          setUploadStatusText(`Uploading "${item.title}" to local /uploads/ storage (${i + 1}/${queue.length})...`);
          const uploadRes = await uploadWallpaperFile(item.file, undefined, seoName);
          finalUrl = uploadRes.url;
          finalThumbnail = uploadRes.thumbnailUrl;
        }

        if (finalUrl.startsWith('blob:')) {
          throw new Error(`Upload of "${item.title}" failed to save to server disk. Please try again.`);
        }

        const cleanClassicTags = item.tags.filter(
          (t) => !['ai', 'ai-generated', 'ai-wallpaper'].includes(t.toLowerCase())
        );
        const finalTags = isAiOnlyMode
          ? Array.from(new Set([...item.tags, 'ai-generated', 'ai-wallpaper']))
          : cleanClassicTags.length > 0
          ? cleanClassicTags
          : ['wallpaper', item.resolution_tier.toLowerCase()];

        const cleanTitleVal = item.title.trim() || (isAiOnlyMode ? 'Untitled AI Wallpaper' : 'Untitled Wallpaper');
        const seoDefaultDesc = buildUniqueWallpaperMetaDescription({
          id: isAiOnlyMode ? 'wp-ai-upload' : 'wp-upload',
          title: cleanTitleVal,
          resolution_tier: item.resolution_tier,
          width: item.width,
          height: item.height,
          orientation: item.orientation,
          category_id: item.category_id,
          category_path,
          tags: finalTags,
          dominant_colors: item.dominant_colors,
        });

        payload.push({
          title: cleanTitleVal,
          description: item.description.trim() || seoDefaultDesc,
          url: finalUrl,
          thumbnail: finalThumbnail,
          rawFile: item.file,
          original_filename: item.original_filename || 'wallpaper.png',
          width: item.width,
          height: item.height,
          file_size: item.file_size,
          file_size_formatted: item.file_size_formatted,
          orientation: item.orientation,
          resolution_tier: item.resolution_tier,
          category_id: item.category_id,
          category_path,
          tags: finalTags,
          is_nsfw: item.is_nsfw,
          dominant_colors: item.dominant_colors,
        });
      }

      if (uploadAbortRef.current) return;

      const statusOverride = (isAdmin || isStaff) && autoPublish ? 'Approved' : 'Pending';
      submitBatchUpload(payload, true, statusOverride);

      setQueue([]);
      setActiveIndex(0);
      setDirectUrl('');
      setTagsInput('');
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Upload Notice',
        message: err?.message || 'Error occurred during server media upload.',
      });
    } finally {
      setIsUploading(false);
      setUploadStatusText('');
    }
  };

  const handleSubmitActiveOnly = async () => {
    if (!activeItem) return;
    if (!isAiOnlyMode && evaluateItemAiStatus(activeItem).isAi) {
      showToast({
        type: 'warning',
        title: 'AI Creations Go in the AI-Only Section',
        message: `"${activeItem.title}" was detected as an AI creation. Switch to the AI-Only section to upload it.`,
      });
      return;
    }

    const categoryNode = flatActiveCategories.find((c) => c.id === activeItem.category_id);
    const category_path = categoryNode
      ? categoryNode.path
      : [isAiOnlyMode ? 'Landscapes' : 'Patterns & Abstract'];
    const cleanClassicTags = activeItem.tags.filter(
      (t) => !['ai', 'ai-generated', 'ai-wallpaper'].includes(t.toLowerCase())
    );
    const finalTags = isAiOnlyMode
      ? Array.from(new Set([...activeItem.tags, 'ai-generated', 'ai-wallpaper']))
      : cleanClassicTags.length > 0
      ? cleanClassicTags
      : ['wallpaper', activeItem.resolution_tier.toLowerCase()];
    const willClose = queue.length <= 1;

    uploadAbortRef.current = false;
    setIsUploading(true);
    setUploadStatusText(`Uploading "${activeItem.title}" to local /uploads/ storage...`);

    try {
      const categoryLabel = category_path[category_path.length - 1] || 'Desktop';
      let finalUrl = activeItem.url;
      let finalThumbnail = activeItem.url;
      if (activeItem.file) {
        const seoName = buildSeoUploadFilename(activeItem.title, activeItem.resolution_tier, activeItem.original_filename || activeItem.file.name);
        const uploadRes = await uploadWallpaperFile(activeItem.file, undefined, seoName);
        finalUrl = uploadRes.url;
        finalThumbnail = uploadRes.thumbnailUrl;
      }

      if (finalUrl.startsWith('blob:')) {
        throw new Error(`Upload of "${activeItem.title}" failed to save to server disk. Please try again.`);
      }

      if (uploadAbortRef.current) return;

      const statusOverride = (isAdmin || isStaff) && autoPublish ? 'Approved' : 'Pending';
      const cleanActiveTitle = activeItem.title.trim() || (isAiOnlyMode ? 'Untitled AI Wallpaper' : 'Untitled Wallpaper');
      const seoDefaultActiveDesc = buildUniqueWallpaperMetaDescription({
        id: isAiOnlyMode ? 'wp-ai-upload' : 'wp-upload',
        title: cleanActiveTitle,
        resolution_tier: activeItem.resolution_tier,
        width: activeItem.width,
        height: activeItem.height,
        orientation: activeItem.orientation,
        category_id: activeItem.category_id,
        category_path,
        tags: finalTags,
        dominant_colors: activeItem.dominant_colors,
      });

      submitUpload(
        {
          title: cleanActiveTitle,
          description: activeItem.description.trim() || seoDefaultActiveDesc,
          url: finalUrl,
          thumbnail: finalThumbnail,
          rawFile: activeItem.file,
          original_filename: activeItem.original_filename || 'wallpaper.png',
          width: activeItem.width,
          height: activeItem.height,
          file_size: activeItem.file_size,
          file_size_formatted: activeItem.file_size_formatted,
          orientation: activeItem.orientation,
          resolution_tier: activeItem.resolution_tier,
          category_id: activeItem.category_id,
          category_path,
          tags: finalTags,
          is_nsfw: activeItem.is_nsfw,
          dominant_colors: activeItem.dominant_colors,
        },
        willClose,
        statusOverride
      );

      if (willClose) {
        setQueue([]);
        setActiveIndex(0);
        setDirectUrl('');
        setTagsInput('');
      } else {
        removeItem(activeIndex);
      }
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Upload Notice',
        message: err?.message || 'Error occurred during server media upload.',
      });
    } finally {
      setIsUploading(false);
      setUploadStatusText('');
    }
  };

  if (!isUploadModalOpen) return null;

  if (isSectionUnderMaintenance('uploads')) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
        <div className="fixed inset-0 -z-10" onClick={handleCloseModal} />
        <UnderMaintenancePage section="uploads" isModal={true} onCloseModal={handleCloseModal} />
      </div>
    );
  }

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
    >
      <div
        className="fixed inset-0 -z-10"
        onClick={handleCloseModal}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDrop={handleDrop}
        className="relative w-full max-w-3xl vault-panel rounded-[12px] overflow-hidden shadow-2xl text-[#F5F5F7] border border-[#3A3A3C]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-[10px] bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>{isAiOnlyMode ? 'Upload AI Wallpapers' : 'Upload Classic Wallpapers'}</span>
                  {isAiOnlyMode ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      AI ONLY
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      CLASSIC · NON-AI ONLY
                    </span>
                  )}
                </h2>
                {queue.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                    {queue.length} file{queue.length > 1 ? 's' : ''} queued
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300">
                {isAiOnlyMode
                  ? 'Only AI-created wallpapers are accepted here (Midjourney, Flux, Stable Diffusion, DALL-E, Imagen).'
                  : 'Photography, digital painting, 3D renders & graphic art only. AI creations are filtered and directed to the AI-Only section.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAiOnlyMode ? (
              <button
                type="button"
                onClick={() => {
                  setIsUploadModalOpen(false);
                  setIsAiStudioOpen(true);
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate in AI Studio</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRedirectQueueToAiOnly}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 text-xs font-bold transition-all cursor-pointer"
                title="Switch to the AI-Only section to upload AI creations"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Uploading AI? Go to AI-Only →</span>
              </button>
            )}
            <button
              onClick={handleCloseModal}
              className="vault-btn !h-8.5 !w-8.5 !p-0"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Classic Mode AI Filter Alert & Redirect Callout */}
          {hasClassicAiBlock && (
            <div className="p-4 rounded-[12px] bg-gradient-to-r from-amber-500/15 via-purple-600/15 to-indigo-600/15 border-2 border-amber-500/50 shadow-lg space-y-3">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0 mt-0.5">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                    <span>AI Creation Detected — Classic Section Is Non-AI Only</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-500/30 text-purple-200 border border-purple-400/40">
                      {flaggedClassicAiItems.length} AI file{flaggedClassicAiItems.length > 1 ? 's' : ''} filtered
                    </span>
                  </h3>
                  <p className="text-xs text-slate-200 mt-1 leading-relaxed">
                    Classic mode only accepts non-AI photography, digital art, and 3D renders. AI-generated wallpapers belong in our dedicated{' '}
                    <strong className="text-purple-300">AI-Only</strong> section.
                  </p>
                  <div className="mt-2 space-y-1">
                    {flaggedClassicAiItems.map(({ item, status }) => (
                      <div
                        key={item.id}
                        className="text-[11px] font-mono text-amber-200/95 bg-black/35 border border-white/10 rounded-md px-2.5 py-1 flex items-center justify-between gap-2"
                      >
                        <span className="truncate font-semibold">{item.original_filename || item.title}</span>
                        <span className="text-amber-300 shrink-0">{status.reason}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleRedirectQueueToAiOnly}
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Go to AI-Only Section &amp; Upload There</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRemoveAiItemsFromClassicQueue}
                  className="vault-btn !h-8.5 text-xs text-slate-200 hover:text-white"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                  <span>Remove AI File{flaggedClassicAiItems.length > 1 ? 's' : ''} from Classic Queue</span>
                </button>
              </div>
            </div>
          )}
          {/* File Picker & Drop Zone Area */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#0A84FF]" />
                Drag & Drop Wallpaper Files
              </label>
              <span className="text-[11px] text-slate-400">
                Multiple files supported
              </span>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`vault-card border-2 border-dashed rounded-[10px] p-6 text-center cursor-pointer transition-all group ${
                isDragging
                  ? 'border-[#0A84FF] bg-[#0A84FF]/20 ring-4 ring-[#0A84FF]/40 scale-[1.01]'
                  : 'border-white/20 hover:border-[#0A84FF] hover:bg-white/5'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/avif,image/jpg"
                onChange={handleFileInputChange}
                className="hidden"
              />

              <div className="flex flex-col items-center justify-center pointer-events-none">
                <div
                  className={`p-3 rounded-full mb-2 transition-transform duration-200 ${
                    isDragging
                      ? 'bg-[#0A84FF] text-white scale-110 animate-bounce'
                      : 'bg-white/5 text-slate-400 group-hover:text-[#409CFF] group-hover:bg-[#0A84FF]/10'
                  }`}
                >
                  <Upload className="w-8 h-8" />
                </div>

                <p className="text-sm font-bold text-white">
                  {isDragging ? 'Release to drop your wallpaper images here!' : 'Click to browse or drag & drop wallpaper files here'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Supports multiple files: PNG, JPG, WEBP, AVIF (Lossless recommended)
                </p>
              </div>
            </div>

            {/* Quick URL or preset sample */}
            <div className="mt-3 flex items-center gap-2 flex-wrap">
              <div className="relative flex-1 min-w-[220px]">
                <LinkIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="url"
                  value={directUrl}
                  onChange={(e) => setDirectUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleDirectUrlLoad(directUrl);
                    }
                  }}
                  placeholder="Or paste direct image URL and press Enter..."
                  className="vault-input w-full pl-10 pr-4 py-2 text-xs"
                />
              </div>

              {/* Presets */}
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[11px] text-slate-400 mr-1 hidden sm:inline">Samples:</span>
                {(isAiOnlyMode ? AI_PRESET_UPLOADS : CLASSIC_PRESET_UPLOADS).map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handlePresetSelect(preset)}
                    className={`vault-btn !h-8 text-[11px] ${
                      !isAiOnlyMode && preset.isAiSample
                        ? 'text-purple-300 border-purple-500/40 hover:text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {!isAiOnlyMode && preset.isAiSample ? 'AI Sample' : `Demo ${idx + 1}`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Always-Visible Batch Group Auto-Fill Settings */}
          <div className="p-3.5 sm:p-4 rounded-[10px] bg-gradient-to-r from-[#0A84FF]/10 via-purple-500/5 to-transparent border border-[#0A84FF]/30 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#409CFF] shrink-0" />
                <span className="text-xs font-bold text-white tracking-wide">
                  Batch Upload Options
                </span>
                {queue.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                    {queue.length} wallpaper{queue.length > 1 ? 's' : ''} in upload group
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-400">
                Choose auto-fill rules for your wallpaper upload group:
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {/* Option 1: All images are the same category */}
              <label
                className={`flex items-start gap-3 p-2.5 rounded-[8px] border cursor-pointer transition-all select-none ${
                  syncCategoryAll
                    ? 'bg-[#0A84FF]/15 border-[#0A84FF]/50 ring-1 ring-[#0A84FF]/30'
                    : 'bg-white/[0.04] border-white/10 hover:border-white/20 hover:bg-white/[0.07]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={syncCategoryAll}
                  onChange={(e) => handleToggleSyncCategory(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded border-white/30 bg-black/50 text-[#0A84FF] focus:ring-0 cursor-pointer accent-[#0A84FF] shrink-0"
                />
                <div className="min-w-0">
                  <span className={`text-xs font-bold block ${syncCategoryAll ? 'text-[#409CFF]' : 'text-white'}`}>
                    All images are the same category
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5 leading-snug">
                    When a category is set for any wallpaper in this upload group, the rest auto-fill to match.
                  </span>
                </div>
              </label>

              {/* Option 2: All images share the same tags */}
              <label
                className={`flex items-start gap-3 p-2.5 rounded-[8px] border cursor-pointer transition-all select-none ${
                  syncTagsAll
                    ? 'bg-[#0A84FF]/15 border-[#0A84FF]/50 ring-1 ring-[#0A84FF]/30'
                    : 'bg-white/[0.04] border-white/10 hover:border-white/20 hover:bg-white/[0.07]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={syncTagsAll}
                  onChange={(e) => handleToggleSyncTags(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded border-white/30 bg-black/50 text-[#0A84FF] focus:ring-0 cursor-pointer accent-[#0A84FF] shrink-0"
                />
                <div className="min-w-0">
                  <span className={`text-xs font-bold block ${syncTagsAll ? 'text-[#409CFF]' : 'text-white'}`}>
                    All images share the same tags
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5 leading-snug">
                    When tags are added or removed for any wallpaper in this upload group, the rest auto-fill to match.
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Batch Queue Strip (Shown when 2+ files are queued) */}
          {queue.length > 1 && (
            <div className="space-y-2 p-3.5 rounded-[10px] bg-black/40 border border-white/10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#409CFF]" />
                  <span className="text-xs font-bold text-white">
                    Batch Upload Queue ({queue.length} wallpapers)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="vault-btn !h-7 text-[11px] flex items-center gap-1 text-[#409CFF] hover:text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add more files</span>
                </button>
              </div>

              {/* Batch sync toggles banner */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-1.5 px-2.5 rounded-[6px] bg-white/[0.03] border border-white/5">
                <span className="text-[11px] text-slate-400 font-medium">Batch Sync:</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-300 hover:text-white select-none">
                  <input
                    type="checkbox"
                    checked={syncCategoryAll}
                    onChange={(e) => handleToggleSyncCategory(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-white/20 bg-black/40 text-[#0A84FF] focus:ring-[#0A84FF] focus:ring-offset-0 cursor-pointer accent-[#0A84FF]"
                  />
                  <span className={syncCategoryAll ? 'text-[#409CFF] font-semibold' : ''}>
                    All images are the same category
                  </span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-300 hover:text-white select-none">
                  <input
                    type="checkbox"
                    checked={syncTagsAll}
                    onChange={(e) => handleToggleSyncTags(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-white/20 bg-black/40 text-[#0A84FF] focus:ring-[#0A84FF] focus:ring-offset-0 cursor-pointer accent-[#0A84FF]"
                  />
                  <span className={syncTagsAll ? 'text-[#409CFF] font-semibold' : ''}>
                    All images share the same tags
                  </span>
                </label>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar pt-1">
                {queue.map((item, idx) => (
                  <div
                    key={item.id}
                    onClick={() => setActiveIndex(idx)}
                    className={`relative shrink-0 w-36 rounded-[8px] overflow-hidden border p-1.5 cursor-pointer transition-all ${
                      idx === activeIndex
                        ? 'border-[#0A84FF] bg-[#0A84FF]/20 ring-2 ring-[#0A84FF]/40'
                        : 'border-white/10 bg-white/5 hover:border-white/30'
                    }`}
                  >
                    <div className="aspect-[16/10] rounded-[6px] overflow-hidden bg-black/60 relative">
                      <img
                        src={item.url}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-black/80 text-white">
                        {item.resolution_tier}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1 mt-1.5 px-0.5">
                      <span className="text-[11px] font-semibold text-white truncate max-w-[95px]">
                        {item.title}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeItem(idx);
                        }}
                        className="text-slate-400 hover:text-rose-400 p-0.5"
                        title="Remove from queue"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active Item Editor & Specifications */}
          {activeItem ? (
            <div className="space-y-4 pt-1 border-t border-white/10">
              {/* Auto-detected metadata card */}
              <div className="p-3.5 rounded-[10px] vault-card border-[#0A84FF]/40 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={activeItem.url}
                    alt={activeItem.title}
                    className="w-14 h-14 rounded-[8px] object-cover border border-white/20 shrink-0"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">
                        Auto-Detected Specifications
                      </span>
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                      <span className="font-mono font-bold text-[#409CFF]">
                        {activeItem.width} × {activeItem.height} px
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        {activeItem.resolution_tier} Tier
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/10 text-slate-200">
                        {activeItem.orientation}
                      </span>
                      <span className="font-mono text-slate-400">
                        {activeItem.file_size_formatted}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="text-[10px] font-mono text-slate-400 truncate max-w-[180px]">
                    {activeItem.original_filename}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(activeIndex)}
                    className="vault-btn !h-7 !px-2 text-rose-400 hover:text-rose-300 hover:border-rose-500/40"
                    title="Remove this item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Form Fields: Title & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    Wallpaper Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={activeItem.title}
                    onChange={(e) => updateActiveItem({ title: e.target.value })}
                    placeholder="e.g. Midnight Cyber Shinjuku"
                    className="vault-input w-full px-3.5 py-2 text-xs"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Category *
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-slate-300 hover:text-white select-none">
                      <input
                        type="checkbox"
                        checked={syncCategoryAll}
                        onChange={(e) => handleToggleSyncCategory(e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-white/20 bg-black/40 text-[#0A84FF] focus:ring-[#0A84FF] focus:ring-offset-0 cursor-pointer accent-[#0A84FF]"
                      />
                      <span className={syncCategoryAll ? 'text-[#409CFF] font-semibold' : ''}>
                        All images are the same category
                      </span>
                    </label>
                  </div>
                  <select
                    value={activeItem.category_id}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="vault-input w-full px-3.5 py-2 text-xs cursor-pointer"
                  >
                    {categoriesTree.map((cat) =>
                      cat.children && cat.children.length > 0 ? (
                        <optgroup key={cat.id} label={cat.name} className="bg-[#070B14] text-sky-300 font-bold">
                          <option value={cat.id} className="bg-[#070B14] text-white font-semibold">
                            {cat.name} (General)
                          </option>
                          {cat.children.map((sub) => (
                            <option key={sub.id} value={sub.id} className="bg-[#070B14] text-white">
                              ↳ {sub.name}
                            </option>
                          ))}
                        </optgroup>
                      ) : (
                        <option key={cat.id} value={cat.id} className="bg-[#070B14] text-white">
                          {cat.name}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              {/* Classic Mode Image Origin Filter Check */}
              {!isAiOnlyMode && (
                <div className="p-3.5 rounded-[10px] vault-card border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-white block">
                        Was this wallpaper created with AI?
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Classic uploads are exclusively for non-AI creations. Selecting AI-Created directs you to the AI-Only section.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateActiveItem({ userDeclaredAi: false })}
                      className={`vault-btn !h-7 !px-3 text-xs ${
                        !evaluateItemAiStatus(activeItem).isAi
                          ? 'vault-btn-active bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'text-slate-400'
                      }`}
                    >
                      Non-AI Original
                    </button>
                    <button
                      type="button"
                      onClick={() => updateActiveItem({ userDeclaredAi: true })}
                      className={`vault-btn !h-7 !px-3 text-xs ${
                        evaluateItemAiStatus(activeItem).isAi
                          ? 'bg-purple-600/30 text-purple-200 border-purple-400/50 font-bold'
                          : 'text-slate-400'
                      }`}
                    >
                      AI-Created
                    </button>
                  </div>
                </div>
              )}

              {/* Description / Story / AI Prompt */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                    {isAiOnlyMode ? 'Description & AI Prompt' : 'Description / Story'}
                  </label>
                  <span className="text-[10px] text-slate-400">
                    Recommended: 1–2 sentences for better search discovery
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={activeItem.description}
                  onChange={(e) => updateActiveItem({ description: e.target.value })}
                  placeholder={
                    isAiOnlyMode
                      ? 'Share the AI prompt, lighting, style, or mood behind this wallpaper...'
                      : 'Tell the community about this shot, location, camera, or inspiration...'
                  }
                  className="vault-input w-full px-3.5 py-2 text-xs resize-y"
                />
              </div>

              {/* Tags */}
              <div>
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Tags (Press Enter or comma to add)
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-slate-300 hover:text-white select-none">
                    <input
                      type="checkbox"
                      checked={syncTagsAll}
                      onChange={(e) => handleToggleSyncTags(e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-white/20 bg-black/40 text-[#0A84FF] focus:ring-[#0A84FF] focus:ring-offset-0 cursor-pointer accent-[#0A84FF]"
                    />
                    <span className={syncTagsAll ? 'text-[#409CFF] font-semibold' : ''}>
                      All images share the same tags
                    </span>
                  </label>
                </div>
                <div className="vault-input flex flex-wrap items-center gap-1.5 p-2">
                  {activeItem.tags.map((tag) => (
                    <span
                      key={tag}
                      className="flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#0A84FF]/20 text-[#409CFF] text-xs font-mono border border-[#0A84FF]/30"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="hover:text-rose-400 ml-0.5 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    onKeyDown={handleAddTag}
                    placeholder="Type tag and press enter..."
                    className="bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none flex-1 min-w-[120px]"
                  />
                </div>
              </div>

              {/* NSFW (Yes / No) Toggle */}
              <div className="p-3.5 rounded-[10px] vault-card flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-rose-500" />
                  <div>
                    <span className="text-xs font-bold text-white block">
                      NSFW (Not Safe For Work)
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Does this wallpaper contain artistic adult or sensitive content?
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateActiveItem({ is_nsfw: false })}
                    className={`vault-btn !h-7 !px-3 text-xs ${
                      !activeItem.is_nsfw ? 'vault-btn-active bg-white/20 text-white' : 'text-slate-400'
                    }`}
                  >
                    No (SFW)
                  </button>
                  <button
                    type="button"
                    onClick={() => updateActiveItem({ is_nsfw: true })}
                    className={`vault-btn !h-7 !px-3 text-xs ${
                      activeItem.is_nsfw ? 'vault-btn-danger text-white' : 'text-slate-400'
                    }`}
                  >
                    Yes (18+)
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-[10px] bg-white/5 border border-dashed border-white/10 text-center text-xs text-slate-400">
              No files currently selected. Choose or drag & drop image files above to get started.
            </div>
          )}

          {/* Submission Notice & Guidelines */}
          <div className="p-3.5 rounded-[10px] vault-card border-amber-500/30 text-xs text-amber-200 space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-amber-300">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>Submission Guidelines & Rules:</span>
            </div>
            <p className="leading-relaxed text-[11px] text-slate-300">
              {formSettings.guidelinesText}
            </p>
            <div className="pt-1 text-[10px] text-amber-400/80 font-mono">
              Status: Pending • Minimum dimensions: {formSettings.minWidth}×{formSettings.minHeight} • Max size: {formSettings.maxFileSizeMb}MB
            </div>
          </div>

          {/* Administrator Auto-Publish Direct Toggle */}
          {(isAdmin || isStaff) && (
            <div className={`p-3.5 rounded-[10px] border flex items-center justify-between text-xs ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-blue-50/80 border-blue-200 text-slate-800'
                : 'bg-[#0A84FF]/10 border-[#0A84FF]/30 text-white'
            }`}>
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[#0A84FF] shrink-0" />
                <div>
                  <span className={`font-bold block ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                    Auto-Publish Direct to Live Gallery
                  </span>
                  <span className={`text-[11px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`}>
                    Administrator privilege: Immediately publish to the live gallery &amp; database without moderation pause.
                  </span>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                <input
                  type="checkbox"
                  checked={autoPublish}
                  onChange={(e) => setAutoPublish(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-300 dark:bg-white/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#0A84FF]"></div>
              </label>
            </div>
          )}

          {/* Action Buttons & Upload Progress */}
          {isUploading && (
            <div className="p-3.5 rounded-[10px] bg-sky-500/10 border border-sky-500/30 flex items-center justify-between gap-3 text-xs text-sky-200">
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 text-sky-400 animate-spin shrink-0" />
                <div>
                  <span className="font-bold text-white block">Uploading Raw File to the Club...</span>
                  <span className="text-[11px] text-sky-300 font-mono">{uploadStatusText}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelUpload}
                className="vault-btn !h-7 !px-2.5 text-rose-300 hover:text-white border-rose-500/40 text-xs shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/10">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isUploading}
                onClick={handleCloseModal}
                className="vault-btn w-full sm:w-auto disabled:opacity-50"
              >
                Cancel
              </button>
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-[#0A84FF]/10 text-[#409CFF] border border-[#0A84FF]/25">
                <CloudUpload className="w-3 h-3 text-[#0A84FF]" />
                Club Storage
              </span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {queue.length > 1 && !hasClassicAiBlock && (
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={handleSubmitActiveOnly}
                  className="vault-btn text-xs text-slate-300 hover:text-white w-full sm:w-auto disabled:opacity-50"
                >
                  Submit Active ({activeIndex + 1}/{queue.length})
                </button>
              )}

              {hasClassicAiBlock ? (
                <button
                  type="button"
                  onClick={handleRedirectQueueToAiOnly}
                  className="px-4 py-2.5 rounded-[9px] bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold w-full sm:w-auto flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Switch to AI-Only Section to Upload</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={queue.length === 0 || isUploading}
                  onClick={() => handleSubmitAll()}
                  className="vault-btn-primary w-full sm:w-auto flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Uploading to the Club...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>
                        {queue.length > 1
                          ? `Upload All (${queue.length}) to ${isAiOnlyMode ? 'AI-Only' : 'Classic'}`
                          : `Upload to ${isAiOnlyMode ? 'AI-Only' : 'Classic'}`}
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
