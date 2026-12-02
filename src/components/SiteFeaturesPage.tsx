import React from 'react';
import { useApp } from '../context/AppContext';
import { FeatureSectionKey } from '../types';
import {
  Monitor,
  Compass,
  MessagesSquare,
  Crop,
  Bookmark,
  BookOpen,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  ChevronRight,
  Search,
  Filter,
  Sliders,
  Download,
  Layers,
  Lock,
  Palette,
} from 'lucide-react';

interface FeatureGuide {
  id: FeatureSectionKey;
  title: string;
  shortName: string;
  tagline: string;
  category: string;
  icon: React.ElementType;
  accentColor: string;
  bgGlow: string;
  description: string;
  instructions: { step: string; detail: string }[];
  featureList: { title: string; desc: string }[];
  proTip: string;
  actionText: string;
  actionTarget: () => void;
}

export const SiteFeaturesPage: React.FC = () => {
  const {
    selectedFeatureSection,
    setSelectedFeatureSection,
    setActiveTab,
    setIsUploadModalOpen,
    setIsAiStudioOpen,
    setIsRulesModalOpen,
    setIsCollectionsModalOpen,
    setMockupWallpaper,
    setCropperWallpaper,
    openMultiDisplaySplitter,
    openPhotopeaStudio,
    wallpapers,
    isAdmin,
    theme,
    isAiOnlyMode,
  } = useApp();

  const rawActiveSection: FeatureSectionKey = selectedFeatureSection || 'gallery';
  const activeSection: FeatureSectionKey =
    (isAiOnlyMode && rawActiveSection === 'wallscan') || (!isAiOnlyMode && rawActiveSection === 'aistudio')
      ? 'gallery'
      : rawActiveSection;

  const demoWallpaper = wallpapers[0] || null;

  const features: Record<FeatureSectionKey, FeatureGuide> = {
    gallery: {
      id: 'gallery',
      title: 'Wallpaper Gallery & Curation Vault',
      shortName: 'Gallery',
      tagline: 'High-resolution wallpaper catalog with smart aspect ratio and color filtering',
      category: 'Core Catalog',
      icon: Monitor,
      accentColor: 'text-[#409CFF] border-[#0A84FF]/40 bg-[#0A84FF]/10',
      bgGlow: 'from-[#0A84FF]/20 to-transparent',
      description:
        'The Gallery is the heart of mydesktop.club. It displays thousands of curated, community-tested desktop and mobile wallpapers in native 4K, 5K, 8K, and ultrawide resolutions. Every wallpaper is verified for clarity, watermark-free presentation, and optimal desktop contrast.',
      instructions: [
        {
          step: 'Filter & Search',
          detail: 'Use the top filter bar to narrow wallpapers by resolution tier (4K, 5K, 8K), display aspect ratio (16:9, 21:9, 32:9, Phone), or color theme.',
        },
        {
          step: 'Inspect Details & Palettes',
          detail: 'Click any wallpaper thumbnail to view extracted hex color palettes, author credentials, file weight, and original dimensions.',
        },
        {
          step: 'Preview or Download',
          detail: 'Click "Test Setup" to simulate how it looks under Windows or macOS, or tap "Download Original" to get the raw uncompressed image directly.',
        },
      ],
      featureList: [
        { title: 'True Resolution Badges', desc: 'Accurate indicators for 4K UHD, 5K Retina, and 8K Dual-monitor displays.' },
        { title: 'Extracted Color Palettes', desc: 'Clickable hex swatches for every wallpaper to match your keyboard and desk lighting.' },
        { title: 'Instant Content Ratings', desc: 'Strict SFW / NSFW 18+ content filters toggleable right from the header.' },
        { title: 'Community Star Ratings', desc: 'Vote and sort by top-rated community favorites across the club.' },
      ],
      proTip: 'Hover over any thumbnail to preview its native resolution and dimension tags before opening.',
      actionText: 'Explore Wallpaper Gallery',
      actionTarget: () => setActiveTab('gallery'),
    },

    aistudio: {
      id: 'aistudio',
      title: 'AI Wallpaper Studio',
      shortName: 'AI Studio',
      tagline: 'Generate native 4K wallpapers tailored to your exact display ratio with Gemini AI',
      category: 'Generative Studio',
      icon: Sparkles,
      accentColor: 'text-purple-400 border-purple-500/40 bg-purple-950/20',
      bgGlow: 'from-purple-500/20 to-transparent',
      description:
        'The AI Wallpaper Studio turns any prompt into a high-resolution desktop wallpaper. Engineered specifically for desktop displays, it locks into standard aspect ratios (16:9 4K, 21:9 Ultrawide, 9:16 Mobile), applies dedicated aesthetic presets like OLED True Black and 3D Octane Render, and offers 1-click testing in the OS Simulator.',
      instructions: [
        {
          step: 'Describe Your Wallpaper Idea',
          detail: 'Type any aesthetic, concept, or scene into the prompt box (e.g. "Bioluminescent crystal cavern in foggy twilight").',
        },
        {
          step: 'Enhance with AI or Pick a Style',
          detail: 'Tap "Enhance with AI" to let Gemini expand your idea into 3 distinct wallpaper art directions (Cinematic, OLED Dark, Minimalist), or choose a preset.',
        },
        {
          step: 'Lock Display Aspect Ratio',
          detail: 'Select 16:9 Landscape (3840×2160 UHD), 21:9 Ultrawide, or 9:16 Mobile lockscreen.',
        },
        {
          step: 'Generate, Test & Export',
          detail: 'Click "Generate 4K Wallpaper". Once rendered, immediately test how icons look over it in the Simulator, fine-tune framing in the Cropper, or download the full uncompressed file.',
        },
      ],
      featureList: [
        { title: 'True Display Ratio Locks', desc: 'Generates directly in 16:9, 21:9, and 9:16 aspect ratios without stretching.' },
        { title: 'AI Prompt Director', desc: '1-click prompt expansion tailored for desktop composition and icon legibility.' },
        { title: '8 Aesthetic Presets', desc: 'Instant tuning for OLED Pure Black, Cyberpunk, Minimalist, Anime, and 3D Octane.' },
        { title: 'Pay-As-You-Go Credits', desc: 'Free 5/day for members, with optional non-expiring credit packs from $2.99 for heavy creators.' },
        { title: 'Instant Simulator Workflow', desc: 'Seamlessly jumps into the OS Simulator to preview before setting as your background.' },
      ],
      proTip: 'Use the "OLED Pure Black" preset with an OLED monitor to ensure zero light bleed and maximum contrast for your taskbar. Members get 5 free creations daily, and purchased credits never expire.',
      actionText: 'Launch AI Wallpaper Studio',
      actionTarget: () => setIsAiStudioOpen(true),
    },

    wallscan: {
      id: 'wallscan',
      title: 'WallScan Bulk Scanner Engine',
      shortName: 'WallScan',
      tagline: 'Automated multi-source wallpaper discovery and one-click bulk mass downloader',
      category: 'Power Utility',
      icon: Compass,
      accentColor: 'text-cyan-400 border-cyan-500/40 bg-cyan-500/10',
      bgGlow: 'from-cyan-500/20 to-transparent',
      description:
        'WallScan is our automated media search and harvesting engine. It searches across verified high-resolution online repositories and photographer feeds simultaneously, allowing you to preview, cherry-pick, and download entire thematic sets in a single ZIP archive.',
      instructions: [
        {
          step: 'Enter Your Search Query',
          detail: 'Type any aesthetic or subject (e.g. "cyberpunk rain", "minimalist landscape", "space") into the WallScan search bar.',
        },
        {
          step: 'Filter Source Feeds',
          detail: 'Select your preferred feeds, minimum resolution tiers, and aspect ratios to filter out low-quality thumbnails.',
        },
        {
          step: 'Preview & Mass Download',
          detail: 'Inspect discovered images with instant zooming, click individual download buttons, or hit "Download All as ZIP" for bulk archiving.',
        },
      ],
      featureList: [
        { title: 'Multi-Feed Aggregation', desc: 'Crawls online feeds simultaneously without visiting multiple disparate sites.' },
        { title: 'Client-Side ZIP Bundler', desc: 'Packs dozens of high-res wallpapers into a single download archive.' },
        { title: 'One-Click Club Ingestion', desc: 'Import any discovered gem directly into the main mydesktop.club gallery.' },
        { title: 'Subdomain Integration', desc: 'Available directly at wallscan.mydesktop.club for streamlined workstation scraping.' },
      ],
      proTip: 'Use WallScan when setting up a fresh multi-monitor battlestation to grab 10-20 matching thematic backgrounds in seconds.',
      actionText: 'Launch WallScan Engine',
      actionTarget: () => setActiveTab('wallscan'),
    },

    clubhouse: {
      id: 'clubhouse',
      title: 'Clubhouse Community Forum',
      shortName: 'Clubhouse',
      tagline: 'Community forum with desk setup showcases, subjects, and discussion channels',
      category: 'Community Hub',
      icon: MessagesSquare,
      accentColor: 'text-indigo-400 border-indigo-500/40 bg-indigo-500/10',
      bgGlow: 'from-indigo-500/20 to-transparent',
      description:
        'The Clubhouse is where desktop enthusiasts gather. It brings together organized forum channels for member introductions, desk battlestation showcases, wallpaper requests, and site feedback with fellow members.',
      instructions: [
        {
          step: 'Choose a Channel',
          detail: 'Browse dedicated forum channels including The Lobby, The Main Hall, The Kitchen, and The Garage.',
        },
        {
          step: 'Start or Join a Discussion',
          detail: 'Post setup photos, ask for wallpaper pairing suggestions, or reply to existing member threads.',
        },
        {
          step: 'Share Direct Wallpaper Links',
          detail: 'Paste any mydesktop.club wallpaper ID or URL or attach images directly inside your replies.',
        },
      ],
      featureList: [
        { title: 'Organized Channels & Subjects', desc: 'Clean channel structure with admin-curated subjects, pinned threads, and instant updates.' },
        { title: 'Setup Photo Sharing', desc: 'Upload pictures of your real-world desk lighting, monitors, and cable management.' },
        { title: 'Creator Signatures', desc: 'Display your custom badge, role, and favorite desk specs below your replies.' },
        { title: 'Dedicated Help & Requests', desc: 'Request customized resolution crops, report bugs, or suggest new features.' },
      ],
      proTip: 'Check The Main Hall channel for inspiration on matching ambient RGB lighting with specific wallpaper palettes.',
      actionText: 'Enter Clubhouse Forum',
      actionTarget: () => setActiveTab('clubhouse'),
    },

    simulator: {
      id: 'simulator',
      title: 'Desktop & OS Setup Simulator',
      shortName: 'OS Simulator',
      tagline: 'Realistic previews under Windows 11, macOS, Mobile, and Dual-Monitor hardware',
      category: 'Visual Diagnostic',
      icon: Monitor,
      accentColor: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10',
      bgGlow: 'from-emerald-500/20 to-transparent',
      description:
        'The OS Setup Simulator tests how any wallpaper behaves in the real world before you set it as your background. It renders realistic Windows 11 acrylic taskbars, macOS Sonoma frosted docks, smartphone lock screens, and dual-monitor spanning bezels to ensure icons remain 100% legible.',
      instructions: [
        {
          step: 'Open the Simulator',
          detail: 'Click "Test Setup" on any wallpaper card or within the wallpaper detail modal.',
        },
        {
          step: 'Switch Operating Systems',
          detail: 'Toggle between Windows 11, macOS, Mobile Lock Screen, and Dual Battlestation at the top of the screen.',
        },
        {
          step: 'Activate the Noise Heatmap',
          detail: 'Click "Show Noise Heatmap" to reveal a real-time legibility score and highlight busy zones that could camouflage desktop icons.',
        },
        {
          step: 'Test Room Lighting',
          detail: 'Switch ambient lighting between RGB Bias Glow, Natural Daylight, Cosy Warm Lamp, and Pure display modes.',
        },
      ],
      featureList: [
        { title: 'Real-Time Icon Legibility Score', desc: 'Calculates perceived contrast, luminance variance, and text readability from 0 to 100.' },
        { title: 'Windows 11 Acrylic Taskbar & Start Menu', desc: 'Interactive Start Menu and centered icon tray simulation.' },
        { title: 'macOS Sonoma Frosted Glass Dock', desc: 'Dock icons with realistic magnification hover curves and menu bar.' },
        { title: 'Dual-Monitor 32:9 Spanning', desc: 'Tests how artwork handles central monitor hardware bezels and splits.' },
      ],
      proTip: 'Press "H" on your keyboard inside the simulator to instantly toggle the noise heatmap on and off.',
      actionText: 'Test in Desktop Simulator',
      actionTarget: () => {
        if (demoWallpaper) {
          setMockupWallpaper(demoWallpaper);
        } else {
          setActiveTab('gallery');
        }
      },
    },

    cropper: {
      id: 'cropper',
      title: 'Resolution Cropper & Touch Resizer',
      shortName: 'Cropper',
      tagline: 'Client-side canvas re-framing with touch pinch-to-zoom and multi-monitor ratios',
      category: 'Canvas Tool',
      icon: Crop,
      accentColor: 'text-purple-400 border-purple-500/40 bg-purple-950/20',
      bgGlow: 'from-purple-500/20 to-transparent',
      description:
        'The Resolution Cropper allows you to re-frame, zoom, and re-export any wallpaper to your exact display specifications. Built with HTML5 Canvas, it runs entirely on your device with touch screen gesture support for zooming, dragging, and panning on phones, tablets, and touchscreen monitors.',
      instructions: [
        {
          step: 'Launch Cropper on Any Wallpaper',
          detail: 'Click "Customize Crop" on any wallpaper detail page or inside the desktop simulator.',
        },
        {
          step: 'Select Target Aspect Ratio',
          detail: 'Pick from standard 16:9 (QHD/4K), 21:9 Ultrawide, 32:9 Super Ultrawide, 16:10 MacBook, or 9:19.5 Mobile portrait.',
        },
        {
          step: 'Position & Zoom the Crop Area',
          detail: 'Drag the frame to choose your composition. On touchscreens, use two-finger pinch to zoom in and out smoothly.',
        },
        {
          step: 'Export Custom Image',
          detail: 'Click "Download Cropped Wallpaper" to instantly render and save your custom resolution file.',
        },
      ],
      featureList: [
        { title: 'Touch Screen Gesture Engine', desc: 'Full pinch-to-zoom, two-finger pan, and touch drag support for modern touch screens.' },
        { title: 'Preset Aspect Ratio Locks', desc: 'Pre-configured dimensions for ultrawides, dual screens, MacBooks, and smartphones.' },
        { title: 'Zero Compression Loss', desc: 'Renders at full native source resolution for razor-sharp monitor backdrops.' },
        { title: 'Instant Client-Side Processing', desc: 'No server upload required — images are cropped and saved directly in your browser.' },
      ],
      proTip: 'Use the 32:9 Ultrawide preset to crop a 4K wallpaper so it fits seamlessly across dual 1080p or 1440p displays.',
      actionText: 'Open Resolution Cropper',
      actionTarget: () => {
        if (demoWallpaper) {
          setCropperWallpaper(demoWallpaper);
        } else {
          setActiveTab('gallery');
        }
      },
    },

    colorlab: {
      id: 'colorlab',
      title: 'ColorLab & OLED Pure Black Engine',
      shortName: 'ColorLab',
      tagline: '5-swatch palette extraction, OLED true-black purity scoring, and battlestation lighting match',
      category: 'Aesthetic Engine',
      icon: Palette,
      accentColor: 'text-amber-400 border-amber-500/40 bg-amber-500/10',
      bgGlow: 'from-amber-500/20 to-transparent',
      description:
        'The ColorLab & OLED Engine calculates exact off-pixel percentages (#000000) for OLED and QD-OLED monitors, ensuring zero power draw in black regions and infinite contrast. It extracts a 5-color harmonious chord and allows you to filter the entire gallery to match your mechanical keyboard, mousepad, and room ambient lighting.',
      instructions: [
        {
          step: 'Check OLED Purity & Darkroom Mode',
          detail: 'Open any wallpaper to view its OLED True Black score. Tap "OLED Mode" on the viewer to preview seamless bezel blending on true black backgrounds.',
        },
        {
          step: 'Extract 5-Color Harmonic Swatches',
          detail: 'Every wallpaper displays its dominant, shadow, accent, highlight, and ambient hex colors. Click any swatch to copy its Hex code.',
        },
        {
          step: 'Match Your Battlestation Gear',
          detail: 'Tap "Match" on any swatch — or use the ColorLab dropdown in the gallery — to surface wallpapers complementing your exact desk setup.',
        },
      ],
      featureList: [
        { title: 'OLED Pure Black Meter', desc: 'Measures exact zero-draw pixel percentage for OLED and mini-LED monitor owners.' },
        { title: 'OLED Darkroom Simulation', desc: 'Previews infinite contrast and physical bezel blending with true pitch-black backing.' },
        { title: 'Setup Chromatic Search', desc: 'Filter by Cyberpunk Cyan, Synthwave Violet, Amber Glow, Stealth Titanium, or custom Hex.' },
        { title: 'Color Distance Harmony', desc: 'Matches wallpapers within perceptual Euclidean color distance to your desk gear.' },
      ],
      proTip: 'Tap "OLED Master" in the gallery filter bar to instantly isolate wallpapers with >30% pure black for maximum contrast.',
      actionText: 'Explore ColorLab in Gallery',
      actionTarget: () => {
        setActiveTab('gallery');
      },
    },

    multimonitor: {
      id: 'multimonitor',
      title: 'Multi-Display Panoramic Studio',
      shortName: 'Multi-Screen',
      tagline: 'Panoramic multi-screen slicing with hardware bezel gap compensation and 1-click zip setup',
      category: 'Hardware Battlestations',
      icon: Layers,
      accentColor: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10',
      bgGlow: 'from-emerald-500/20 to-transparent',
      description:
        'The Multi-Display Studio slices ultrawide and high-resolution wallpapers across dual and triple monitors. Crucially, its Bezel Gap Compensation hides pixels behind physical monitor borders, ensuring diagonal horizons and perspective lines continue seamlessly across screens without jumping.',
      instructions: [
        {
          step: 'Choose Your Battlestation Layout',
          detail: 'Select Dual 16:9, Triple 16:9 Panoramic, 21:9 Ultrawide + Vertical 9:16 Discord screen, or Super 32:9 Split.',
        },
        {
          step: 'Adjust Bezel Gap Compensation',
          detail: 'Slide the Bezel Gap slider (0 to 30mm) to match your monitor frame borders. The Horizon Continuity Guide verifies seamless perspective.',
        },
        {
          step: 'Position & Scale',
          detail: 'Drag the live canvas to pan the focal point across screens, and adjust zoom to fit your display aspect ratio.',
        },
        {
          step: '1-Click Master Zip Download',
          detail: 'Click "Download Complete Setup (.zip)" to get all numbered monitor slices plus a setup guide for Windows 11 and macOS.',
        },
      ],
      featureList: [
        { title: 'Physical Bezel Compensation', desc: 'Hides pixels behind plastic monitor borders for continuous perspective across screens.' },
        { title: 'Laser Horizon Continuity Guide', desc: 'Visual alignment rays verify that straight lines never jump across display borders.' },
        { title: 'Dual & Triple Screen Presets', desc: 'Supports Dual 16:9, Triple panoramic, vertical streamer layouts, and 32:9 splits.' },
        { title: '1-Click Zip Setup Package', desc: 'Bundles all numbered screens and setup instructions into a single download.' },
      ],
      proTip: 'For asymmetric setups where one monitor is slightly higher on a monitor arm, use the Y Pan slider to align horizontal horizons.',
      actionText: 'Launch Multi-Display Studio',
      actionTarget: () => {
        if (demoWallpaper) {
          openMultiDisplaySplitter(demoWallpaper);
        } else {
          setActiveTab('gallery');
        }
      },
    },

    collections: {
      id: 'collections',
      title: 'Collections & Moodboards',
      shortName: 'Collections',
      tagline: 'Personal wallpaper albums, private moodboards, and shareable public collections',
      category: 'Curation System',
      icon: Bookmark,
      accentColor: 'text-amber-400 border-amber-500/40 bg-amber-500/10',
      bgGlow: 'from-amber-500/20 to-transparent',
      description:
        'Collections let you organize wallpapers into customized themed albums. Whether you are assembling aesthetic desktop moodboards for day vs. night, organizing dual-screen wallpapers, or curating sets to share with friends, collections keep your library organized.',
      instructions: [
        {
          step: 'Create a Collection',
          detail: 'Click "Collections" in the header and tap "+ New Collection". Enter a title and select whether it is Public or Private.',
        },
        {
          step: 'Add Wallpapers',
          detail: 'On any wallpaper card, click "+ Manage & Add" to assign it to one or multiple of your collections.',
        },
        {
          step: 'Share Your Moodboard',
          detail: 'Public collections receive a unique share link you can send to colleagues or post in the Clubhouse forum.',
        },
      ],
      featureList: [
        { title: 'Public & Private Visibility', desc: 'Keep personal setups private or publish curated collections to the community.' },
        { title: 'One-Click Quick Save', desc: 'Add wallpapers directly from the gallery or the detail modal with a single tap.' },
        { title: 'Direct Shareable URLs', desc: 'Send direct collection links that open cleanly in any web browser.' },
        { title: 'Offline Local Sync', desc: 'Your collection metadata is saved and synchronized with your account.' },
      ],
      proTip: 'Create separate moodboards for "Dark Office", "Minimalist Work", and "Gaming RGB" to match your changing desk vibes.',
      actionText: 'View My Collections',
      actionTarget: () => setIsCollectionsModalOpen(true),
    },

    rules: {
      id: 'rules',
      title: 'Club Rules & Quality Standards',
      shortName: 'Rules',
      tagline: 'Submission guidelines, resolution criteria, and community moderation policies',
      category: 'Club Standards',
      icon: BookOpen,
      accentColor: 'text-rose-400 border-rose-500/40 bg-rose-500/10',
      bgGlow: 'from-rose-500/20 to-transparent',
      description:
        'mydesktop.club is dedicated to top-tier wallpaper quality. Our rules ensure that every image uploaded meets minimum resolution thresholds (1920x1080 minimum, 4K preferred), remains free of intrusive commercial watermarks, and is correctly classified for content safety.',
      instructions: [
        {
          step: 'Resolution Checks',
          detail: 'All submissions must meet minimum HD/4K resolution standards. Upscaled blurry images will be rejected by moderators.',
        },
        {
          step: 'No Distracting Watermarks',
          detail: 'Small discrete artist signatures in corners are welcome; heavy commercial banners, URLs, or logo overlays are prohibited.',
        },
        {
          step: 'Content Rating Compliance',
          detail: 'Mark all mature or adult wallpapers as NSFW (18+). Accurately tagged content protects the community experience.',
        },
      ],
      featureList: [
        { title: 'Automated Dimension Verification', desc: 'Uploads are checked instantly upon file selection for valid width and height.' },
        { title: 'SFW & NSFW Classification', desc: 'Clear boundaries keeping family-safe browsing and mature artwork cleanly segregated.' },
        { title: 'Creator Credit Protection', desc: 'Preserves original artist credits, portfolios, and attribution metadata.' },
        { title: 'Respectful Community Standards', desc: 'Zero tolerance for harassment, spam, or broken links in discussions.' },
      ],
      proTip: 'Review the rules before your first upload to ensure your wallpaper is swiftly approved for public gallery display.',
      actionText: 'Read Full Club Rules',
      actionTarget: () => setIsRulesModalOpen(true),
    },

    admin: {
      id: 'admin',
      title: 'Site Admin & Management Panel',
      shortName: 'Admin Panel',
      tagline: 'Comprehensive back-office suite for moderation, user roles, system maintenance, and host migration',
      category: 'Administration',
      icon: ShieldCheck,
      accentColor: 'text-[#409CFF] border-[#0A84FF]/40 bg-[#0A84FF]/10',
      bgGlow: 'from-[#0A84FF]/20 to-transparent',
      description:
        'The Site Admin Panel is accessible exclusively to administrators via the user profile dropdown. It offers full back-office control over the moderation queue, community user roles, forum threads, dynamic sitemaps, system health, and 1-click standalone host migration.',
      instructions: [
        {
          step: 'Access via User Dropdown',
          detail: 'Logged-in administrators can click their profile avatar in the top right and select "Site Admin Panel".',
        },
        {
          step: 'Manage the Moderation Queue',
          detail: 'Approve, tag, or reject incoming wallpaper submissions with built-in watermark scanning and duplicate detection.',
        },
        {
          step: 'Control Maintenance & Migration',
          detail: 'Activate section-by-section maintenance banners, manage SQLite/Postgres databases, or export standalone update bundles.',
        },
      ],
      featureList: [
        { title: 'Real-Time Moderation Queue', desc: 'Inspect pending submissions with resolution verification and instant approve/reject actions.' },
        { title: 'User & Role Management', desc: 'Promote members to Creator, Moderator, or Admin roles and manage ban lists.' },
        { title: 'Dynamic Sitemap Generator', desc: 'Generates and rewrites live sitemap.xml files with canonical domain URLs.' },
        { title: 'Host Migration & Bundler', desc: 'Packages self-contained update bundles for cPanel, Passenger, or standalone VPS hosting.' },
      ],
      proTip: 'Admins can selectively bypass active maintenance screens to safely configure and test settings before opening to the public.',
      actionText: isAdmin ? 'Open Admin Panel' : 'Sign in as Admin',
      actionTarget: () => {
        if (isAdmin) {
          setActiveTab('moderation');
        } else {
          setActiveTab('gallery');
        }
      },
    },

    photopea: {
      id: 'photopea',
      title: 'MyDesktop Studio (Native Multi-Layer & PSD Studio)',
      shortName: 'MyDesktop Studio',
      tagline: 'Built-in layered image studio with PSD import/export, blend modes, filters & full 3-theme integration',
      category: 'Creative Tools',
      icon: Sliders,
      accentColor: 'text-cyan-400 border-cyan-500/40 bg-cyan-500/10',
      bgGlow: 'from-cyan-500/20 to-transparent',
      description:
        'MyDesktop Studio is mydesktop.club’s built-in, zero-ad digital image studio modeled on command-driven creative editors. It natively matches Dark, Passive, and Light modes while offering multi-layer compositing, 16 blend modes, native layered PSD import/export, live RGB histograms, non-destructive color grading, brushes, shapes, typography, and a searchable Ctrl+K command palette.',
      instructions: [
        {
          step: 'Launch from Any Wallpaper or Studio Bar',
          detail: 'Click "MyDesktop Studio" on any wallpaper preview or from the quick tools bar to open the image straight onto the artboard.',
        },
        {
          step: 'Edit with Layers, Tools & Command Palette',
          detail: 'Work with raster, text, shape, and color fill layers, non-destructive tone adjustments, pixel filters, and press Ctrl+K anytime to dispatch commands.',
        },
        {
          step: 'Export Lossless or Layered PSD',
          detail: 'Save directly to your device as PNG, JPG, WebP, or a multi-layer PSD file, or copy a full-resolution PNG straight to your clipboard.',
        },
      ],
      featureList: [
        { title: 'Native Layered PSD Support', desc: 'Import and export multi-layer PSD files preserving layer names, opacity, visibility, and blend modes.' },
        { title: 'Three-Theme Branding', desc: 'Matches mydesktop.club Dark, Passive, and Light modes seamlessly with a live studio switcher.' },
        { title: 'Command-Driven Workflow', desc: 'Instant Ctrl+K Command Palette plus familiar Photoshop/PhotoCraft hotkeys (V, M, C, B, E, G, L, T, U, I).' },
        { title: '100% Local & Ad-Free', desc: 'Runs completely inside your browser with zero external iframes, zero ads, and full privacy.' },
      ],
      proTip: 'Drag and drop any PNG, JPG, WebP, or layered PSD right onto the MyDesktop Studio viewport, or press Ctrl+K to search all tools, filters, and layer actions.',
      actionText: 'Launch MyDesktop Studio',
      actionTarget: () => openPhotopeaStudio(demoWallpaper),
    },
  };

  const currentGuide = features[activeSection] || features.gallery;
  const ActiveIcon = currentGuide.icon;

  const sectionKeys: FeatureSectionKey[] = ([
    'gallery',
    ...(isAiOnlyMode ? (['aistudio'] as FeatureSectionKey[]) : []),
    'photopea',
    ...(!isAiOnlyMode ? (['wallscan'] as FeatureSectionKey[]) : []),
    'clubhouse',
    'simulator',
    'cropper',
    'collections',
    'rules',
    'admin',
  ]);

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200 text-[#F5F5F7]">
      {/* Top Hero Banner */}
      <div className="relative overflow-hidden rounded-[16px] vault-panel border border-white/15 p-6 sm:p-8 lg:p-10 shadow-2xl">
        <div className={`absolute -right-20 -top-20 w-96 h-96 rounded-full bg-gradient-to-br ${currentGuide.bgGlow} blur-[100px] pointer-events-none transition-all duration-500`} />

        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-[6px] text-xs font-mono font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Feature Directory &amp; User Guides</span>
            </span>
            <span className="text-xs text-slate-400 font-mono hidden sm:inline-block">
              · Plain English documentation
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
            Explore What mydesktop.club Can Do
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            A quick-reference guide explaining each section of the platform in plain English, with concise step-by-step instructions so you can get the most out of your desktop setups.
          </p>
        </div>
      </div>

      {/* Feature Section Navigation Tabs (Horizontal on mobile, sleek cards) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
        {sectionKeys.map((key) => {
          const item = features[key];
          const ItemIcon = item.icon;
          const isActive = activeSection === key;

          return (
            <button
              key={key}
              onClick={() => setSelectedFeatureSection(key)}
              className={`px-3.5 py-2.5 rounded-[10px] text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer border ${
                isActive
                  ? 'bg-[#0A84FF] !text-white border-[#0A84FF] shadow-lg shadow-[#0A84FF]/25'
                  : (theme === 'light' || theme === 'passive')
                  ? 'bg-white text-slate-800 border-slate-300 hover:border-[#0A84FF] hover:text-[#0066CC] hover:bg-blue-50/50 shadow-xs'
                  : 'bg-[#070D1B]/80 text-slate-300 border-white/10 hover:border-white/20 hover:text-white hover:bg-white/5'
              }`}
            >
              <ItemIcon className={`w-4 h-4 shrink-0 ${isActive ? '!text-white' : (theme === 'light' || theme === 'passive') ? 'text-[#0A84FF]' : 'text-[#409CFF]'}`} />
              <span className={isActive ? '!text-white' : (theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-200'}>{item.shortName}</span>
            </button>
          );
        })}
      </div>

      {/* Main Feature Guide Detail Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Overview, Step-by-Step Instructions, and Feature List */}
        <div className="lg:col-span-8 space-y-6">
          {/* Section Overview Card */}
          <div className="p-6 sm:p-7 rounded-[14px] vault-panel border border-white/15 space-y-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className={`p-3 rounded-[10px] border ${currentGuide.accentColor} shrink-0`}>
                  <ActiveIcon className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-white/10 text-slate-300">
                      {currentGuide.category}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-1">
                    {currentGuide.title}
                  </h2>
                </div>
              </div>

              <button
                onClick={currentGuide.actionTarget}
                className="vault-btn-primary !h-9 text-xs font-bold flex items-center gap-2 shrink-0 shadow-md"
              >
                <span>{currentGuide.actionText}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-sm sm:text-base text-slate-200 leading-relaxed font-normal">
              {currentGuide.description}
            </p>
          </div>

          {/* How to Use This Section (Step-by-step plain English instructions) */}
          <div className="p-6 sm:p-7 rounded-[14px] vault-panel border border-white/15 space-y-5 shadow-xl">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <h3 className="text-base font-bold text-white tracking-tight">
                How to Use This Section
              </h3>
              <span className="text-xs text-slate-400 font-mono">
                · Step-by-step instructions
              </span>
            </div>

            <div className="space-y-3.5">
              {currentGuide.instructions.map((inst, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3.5 p-3.5 rounded-[10px] bg-black/40 border border-white/10 hover:border-white/20 transition-colors"
                >
                  <div className="w-7 h-7 rounded-full bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/40 font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {index + 1}
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-white">
                      {inst.step}
                    </h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {inst.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Feature List (Highlights) */}
          <div className="p-6 sm:p-7 rounded-[14px] vault-panel border border-white/15 space-y-5 shadow-xl">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <h3 className="text-base font-bold text-white tracking-tight">
                Key Features &amp; Capabilities
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {currentGuide.featureList.map((f, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-[10px] bg-black/40 border border-white/10 space-y-1 hover:border-[#0A84FF]/40 transition-colors"
                >
                  <div className="text-xs font-bold text-[#409CFF] flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0A84FF]" />
                    <span>{f.title}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 4 Cols: Quick Access Card, Pro Tip & Jump to Other Features */}
        <div className="lg:col-span-4 space-y-6">
          {/* Quick Action Card */}
          <div className="p-5 sm:p-6 rounded-[14px] vault-panel border border-white/15 space-y-4 shadow-xl text-center">
            <div className={`w-14 h-14 mx-auto rounded-[14px] border flex items-center justify-center ${currentGuide.accentColor}`}>
              <ActiveIcon className="w-7 h-7" />
            </div>

            <div>
              <h4 className="text-base font-bold text-white">{currentGuide.shortName}</h4>
              <p className="text-xs text-slate-300 mt-1">{currentGuide.tagline}</p>
            </div>

            <button
              onClick={currentGuide.actionTarget}
              className="vault-btn-primary w-full !h-10 text-xs font-bold flex items-center justify-center gap-2 shadow-lg"
            >
              <span>{currentGuide.actionText}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Pro Tip Card */}
          <div className={`p-5 rounded-[14px] space-y-2 shadow-md ${
            (theme === 'light' || theme === 'passive')
              ? 'bg-amber-50 border border-amber-300 text-amber-950'
              : 'bg-amber-950/20 border border-amber-500/30'
          }`}>
            <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
              (theme === 'light' || theme === 'passive') ? 'text-amber-900' : 'text-amber-300'
            }`}>
              <Lightbulb className={`w-4 h-4 ${(theme === 'light' || theme === 'passive') ? 'text-amber-700' : 'text-amber-400'}`} />
              <span>Community Pro Tip</span>
            </div>
            <p className={`text-xs leading-relaxed font-semibold ${
              (theme === 'light' || theme === 'passive') ? 'text-amber-950' : 'text-amber-100/90'
            }`}>
              &quot;{currentGuide.proTip}&quot;
            </p>
          </div>

          {/* Quick Jump Sidebar to other sections */}
          <div className="p-5 rounded-[14px] vault-panel border border-white/15 space-y-3 shadow-xl">
            <h4 className={`text-xs font-bold uppercase tracking-wider font-mono ${
              (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'
            }`}>
              All Sections
            </h4>
            <div className="space-y-1">
              {sectionKeys.map((key) => {
                const s = features[key];
                const SIcon = s.icon;
                const isSelected = activeSection === key;

                return (
                  <button
                    key={key}
                    onClick={() => setSelectedFeatureSection(key)}
                    className={`w-full text-left px-3 py-2 rounded-[8px] text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                      isSelected
                        ? (theme === 'light' || theme === 'passive')
                          ? 'bg-blue-50 text-[#0066CC] font-bold border border-blue-300'
                          : 'bg-[#0A84FF]/20 text-white font-bold border border-[#0A84FF]/40'
                        : (theme === 'light' || theme === 'passive')
                        ? 'text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                        : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <SIcon className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-[#0A84FF]' : (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                      }`} />
                      <span className="truncate">{s.title}</span>
                    </div>
                    <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${(theme === 'light' || theme === 'passive') ? 'text-slate-400' : 'text-slate-500'}`} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
