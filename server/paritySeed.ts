import type Database from 'better-sqlite3';

export const TARGET_APP_VERSION = 'v3.0.21';

// Authoritative parity seed captured from production before removing Firebase/Firestore.
// Embedded directly inside server code so clean deployments include all collections,
// clubhouse subjects, forum topics, and classic categories even when /data is excluded.

export const PARITY_COLLECTIONS = [
  {
    id: 'col-1793620957673-69mu',
    name: 'AI Creations',
    description: '',
    user_id: 'usr-admin-rtuckwell',
    user_name: 'Bricktop',
    user_avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    cover_image: '/uploads/thumbnails/thumb_1793620860651_ai_the_sun_and_all_the_plants_all_1793620860651.jpg',
    is_public: true,
    created_at: '2026-11-02T12:02:37.673Z',
    updated_at: '2026-11-09T09:21:42.789Z',
    wallpaper_ids: [
      'wp-1794215207192-0',
      'wp-ai-1794085382341',
      'wp-ai-1794063014119',
      'wp-ai-1794083154120',
      'wp-ai-1794083739628',
      'wp-ai-1793703673458',
      'wp-1793649424437-0',
      'wp-ai-1793648997228',
      'wp-ai-1793622022533',
    ],
    items: [
      {
        id: 'wp-1794215207192-0',
        title: 'Samantha',
        url: '/uploads/wallpapers/1794215203138_samantha.png',
        thumbnail: '/uploads/thumbnails/thumb_1794215203138_samantha.png',
        source: 'Gallery',
        author: 'Bricktop',
        width: 5120,
        height: 2880,
        resolution: '5120×2880',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-09T09:21:42.789Z',
      },
      {
        id: 'wp-ai-1794085382341',
        title: 'Cinematic wide-angle desktop wallpaper of a B',
        url: '/uploads/wallpapers/1794085382338_ai_cinematic_wide_angle_desktop_w_1794085382338.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1794085382338_ai_cinematic_wide_angle_desktop_w_1794085382338.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 1376,
        height: 768,
        resolution: '1376×768',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-08T07:46:44.179Z',
      },
      {
        id: 'wp-ai-1794063014119',
        title: 'An expansive panoramic wide-angle photograph ',
        url: '/uploads/wallpapers/1794063014116_ai_an_expansive_panoramic_wide_an_1794063014116.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1794063014116_ai_an_expansive_panoramic_wide_an_1794063014116.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 3840,
        height: 2160,
        resolution: '3840×2160',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-07T20:53:58.046Z',
      },
      {
        id: 'wp-ai-1794083154120',
        title: 'An ultra-photorealistic wide cinematic shot o',
        url: '/uploads/wallpapers/1794083154117_ai_an_ultra_photorealistic_wide_c_1794083154116.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1794083154117_ai_an_ultra_photorealistic_wide_c_1794083154116.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 1376,
        height: 768,
        resolution: '1376×768',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-07T20:53:25.395Z',
      },
      {
        id: 'wp-ai-1794083739628',
        title: 'Extreme macro photography of an iridescent em',
        url: '/uploads/wallpapers/1794083739624_ai_extreme_macro_photography_of_a_1794083739624.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1794083739624_ai_extreme_macro_photography_of_a_1794083739624.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 1376,
        height: 768,
        resolution: '1376×768',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-07T20:53:12.729Z',
      },
      {
        id: 'wp-ai-1793703673458',
        title: 'An ultra-wide cinematic 8k photorealistic des',
        url: '/uploads/wallpapers/1793703673455_ai_an_ultra_wide_cinematic_8k_pho_1793703673455.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793703673455_ai_an_ultra_wide_cinematic_8k_pho_1793703673455.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 3840,
        height: 2160,
        resolution: '3840×2160',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-03T11:05:35.813Z',
      },
      {
        id: 'wp-1793649424437-0',
        title: 'AI Cyborg Beaulty',
        url: '/uploads/wallpapers/1793649424443_ai_cyborg_beaulty.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793649424443_ai_cyborg_beaulty.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 2048,
        height: 1144,
        resolution: '2048×1144',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-02T19:57:40.880Z',
      },
      {
        id: 'wp-ai-1793648997228',
        title: 'Retrowave Lamborghini Countach driving toward',
        url: '/uploads/wallpapers/1793648997226_ai_retrowave_lamborghini_countach_1793648997226.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793648997226_ai_retrowave_lamborghini_countach_1793648997226.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 3840,
        height: 2160,
        resolution: '3840×2160',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-02T19:55:19.086Z',
      },
    ],
  },
  {
    id: 'col-1794046020790-bamu',
    name: 'Insects',
    description: '',
    user_id: 'user-rob',
    user_name: 'Bricktop',
    user_avatar: '/uploads/wallpapers/1793910348991_avatar_1793910348883.jpg',
    cover_image: '/uploads/thumbnails/thumb_1793987639923_insects_5_.jpg',
    is_public: true,
    created_at: '2026-11-07T10:07:00.790Z',
    updated_at: '2026-11-07T10:07:00.792Z',
    wallpaper_ids: ['wp-1793987639947-4'],
    items: [
      {
        id: 'wp-1793987639947-4',
        title: 'Insects (5)',
        url: '/uploads/wallpapers/1793987639923_insects_5_.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793987639923_insects_5_.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 1922,
        height: 1080,
        resolution: '1922×1080',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-07T10:07:00.791Z',
      },
    ],
  },
  {
    id: 'col-1794419877200-2yma',
    name: 'Beautiful Ladies',
    description: '',
    user_id: 'usr-1794419033165-ohzu',
    user_name: 'Bob',
    user_avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=256&q=80',
    cover_image: '/uploads/thumbnails/thumb_1794217988985_ai_an_eye_level_first_person_pers_1794217988985.jpg',
    is_public: false,
    created_at: '2026-11-11T17:57:57.200Z',
    updated_at: '2026-11-11T17:59:50.797Z',
    wallpaper_ids: [
      'wp-1793533096402-2',
      'wp-1793711624606-0',
      'wp-1793909225229-4',
      'wp-1794126152078-1',
      'wp-1794126152078-2',
      'wp-1794215207192-0',
      'wp-ai-1794220095049',
      'wp-ai-1794217988989',
    ],
    items: [
      {
        id: 'wp-1793533096402-2',
        title: 'Alexandra Daddario (15)',
        url: '/uploads/wallpapers/1793533095422_alexandra_daddario_15_.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793533095422_alexandra_daddario_15_.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 1755,
        height: 2175,
        resolution: '1755×2175',
        orientation: 'Portrait',
        is_external: false,
        added_at: '2026-11-11T17:59:50.797Z',
      },
      {
        id: 'wp-1793711624606-0',
        title: 'Brooklyn Decker (1)',
        url: '/uploads/wallpapers/1793711624163_brooklyn_decker_1_.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793711624163_brooklyn_decker_1_.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 2560,
        height: 1600,
        resolution: '2560×1600',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T17:59:38.729Z',
      },
      {
        id: 'wp-1793909225229-4',
        title: 'Brooklyn Decker (14)',
        url: '/uploads/wallpapers/1793909225199_brooklyn_decker_14_.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793909225199_brooklyn_decker_14_.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 1920,
        height: 1080,
        resolution: '1920×1080',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T17:59:29.925Z',
      },
      {
        id: 'wp-1794126152078-1',
        title: 'Eliza Dushku (2)',
        url: '/uploads/wallpapers/1794126151723_eliza_dushku_2_.png',
        thumbnail: '/uploads/thumbnails/thumb_1794126151723_eliza_dushku_2_.png',
        source: 'Gallery',
        author: 'Bricktop',
        width: 1920,
        height: 1200,
        resolution: '1920×1200',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T17:59:18.626Z',
      },
      {
        id: 'wp-1794126152078-2',
        title: 'Eliza Dushku (3)',
        url: '/uploads/wallpapers/1794126151892_eliza_dushku_3_.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1794126151892_eliza_dushku_3_.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 1920,
        height: 1080,
        resolution: '1920×1080',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T17:59:12.869Z',
      },
      {
        id: 'wp-1794215207192-0',
        title: 'Samantha',
        url: '/uploads/wallpapers/1794215203138_samantha.png',
        thumbnail: '/uploads/thumbnails/thumb_1794215203138_samantha.png',
        source: 'Gallery',
        author: 'Bricktop',
        width: 5120,
        height: 2880,
        resolution: '5120×2880',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T17:58:56.029Z',
      },
      {
        id: 'wp-ai-1794220095049',
        title: 'Cinematic 8k photorealistic extreme close-up ',
        url: '/uploads/wallpapers/1794220095046_ai_cinematic_8k_photorealistic_ex_1794220095046.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1794220095046_ai_cinematic_8k_photorealistic_ex_1794220095046.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 1376,
        height: 768,
        resolution: '1376×768',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T17:58:46.321Z',
      },
      {
        id: 'wp-ai-1794217988989',
        title: 'An eye-level first-person perspective walking',
        url: '/uploads/wallpapers/1794217988985_ai_an_eye_level_first_person_pers_1794217988985.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1794217988985_ai_an_eye_level_first_person_pers_1794217988985.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 1376,
        height: 768,
        resolution: '1376×768',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T17:58:40.460Z',
      },
    ],
  },
  {
    id: 'col-1794420021463-43c5',
    name: 'Bikes',
    description: '',
    user_id: 'usr-1794419033165-ohzu',
    user_name: 'Bob',
    user_avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=256&q=80',
    cover_image: '/uploads/thumbnails/thumb_1793909130027_ducati_testaretta.jpg',
    is_public: true,
    created_at: '2026-11-11T18:00:21.463Z',
    updated_at: '2026-11-11T18:01:15.767Z',
    wallpaper_ids: [
      'wp-1793532759865-3',
      'wp-1793532759865-2',
      'wp-1793479269112-3',
      'wp-1793813711793-1',
      'wp-1793813711793-0',
      'wp-1793813711793-2',
      'wp-1793909130595-0',
    ],
    items: [
      {
        id: 'wp-1793532759865-3',
        title: 'Ducati Desmosedici RR',
        url: '/uploads/wallpapers/1793532759463_ducati_desmosedici_rr.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793532759463_ducati_desmosedici_rr.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 2560,
        height: 1600,
        resolution: '2560×1600',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T18:01:15.766Z',
      },
      {
        id: 'wp-1793532759865-2',
        title: 'Ducati 1199s Fighter',
        url: '/uploads/wallpapers/1793532759318_ducati_1199s_fighter.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793532759318_ducati_1199s_fighter.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 2560,
        height: 1600,
        resolution: '2560×1600',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T18:01:09.920Z',
      },
      {
        id: 'wp-1793479269112-3',
        title: 'Kawasaki ZX 6R Black',
        url: '/uploads/wallpapers/1793479268902_kawasaki_zx-6r_black.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793479268902_kawasaki_zx-6r_black.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 2560,
        height: 1600,
        resolution: '2560×1600',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T18:01:00.372Z',
      },
      {
        id: 'wp-1793813711793-1',
        title: 'Kawasaki ZX 10R Red',
        url: '/uploads/wallpapers/1793813711556_kawasaki_zx-10r_red.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793813711556_kawasaki_zx-10r_red.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 2560,
        height: 1600,
        resolution: '2560×1600',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T18:00:50.138Z',
      },
      {
        id: 'wp-1793813711793-0',
        title: 'Kawasaki ZX 10R Ninja Green',
        url: '/uploads/wallpapers/1793813711312_kawasaki_zx-10r_ninja_green.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793813711312_kawasaki_zx-10r_ninja_green.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 2560,
        height: 1600,
        resolution: '2560×1600',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T18:00:37.934Z',
      },
      {
        id: 'wp-1793813711793-2',
        title: 'Kawasaki ZX 12R Ninja Blue',
        url: '/uploads/wallpapers/1793813711768_kawasaki_zx-12r_ninja_blue.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793813711768_kawasaki_zx-12r_ninja_blue.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 2560,
        height: 1600,
        resolution: '2560×1600',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T18:00:32.475Z',
      },
      {
        id: 'wp-1793909130595-0',
        title: 'Ducati Testaretta',
        url: '/uploads/wallpapers/1793909130027_ducati_testaretta.jpg',
        thumbnail: '/uploads/thumbnails/thumb_1793909130027_ducati_testaretta.jpg',
        source: 'Gallery',
        author: 'Bricktop',
        width: 2560,
        height: 1600,
        resolution: '2560×1600',
        orientation: 'Landscape',
        is_external: false,
        added_at: '2026-11-11T18:00:21.463Z',
      },
    ],
  },
];

export const PARITY_FORUM_SUBJECTS = [
  {
    id: 'subj-1793014453109',
    room_id: 'lobby',
    title: 'Welcome to the clubhouse.',
    description:
      'Introducing mydesktop.club\'s clubhouse.  You are currently in the lobby, where you can introduce yourself and access the rest of the clubhouse.\n\nWe currently have three other rooms.  Main Hall for any Wallpaper related topics.  A Kitchen where this get cooked up.  Desktop customisation, Tweaks, Tips and Tricks.  With the Garge being the final room, where things get fixed.  Site related matters, such as bug reports and feature suggestions.',
    author_id: 'user-rob',
    author_name: 'Bricktop',
    author_avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
    author_role: 'admin',
    icon: 'Sparkles',
    is_pinned: false,
    allow_replies: false,
    order: 1,
    created_at: '2026-10-26T11:34:13.109Z',
  },
  {
    id: 'subj-1793713224751',
    room_id: 'lobby',
    title: 'News and Announcements',
    description: 'All site news and announcements will be posted here.',
    author_id: 'user-rob',
    author_name: 'Bricktop',
    author_avatar: '/uploads/wallpapers/1793453787500_avatar_1793453787273.jpg',
    author_role: 'admin',
    icon: 'Sparkles',
    is_pinned: false,
    allow_replies: false,
    order: 2,
    created_at: '2026-11-03T13:40:24.751Z',
  },
  {
    id: 'subj-apexos-support',
    room_id: 'main-hall',
    title: 'Goshawk OS Support & Help Desk',
    description:
      'Official community support desk for Goshawk OS (goshawk-os.com). Ask questions about USB installation, NVIDIA & AMD gaming, switching between Goshawk Dark, Soft Dove Light, and Goshawk Coast Dark & Light themes, Condor, Merlin Assistant, Vulture, Lyrebird, updates, or share your Goshawk OS desktop setup.',
    author_id: 'user-rob',
    author_name: 'Bricktop',
    author_avatar: '/uploads/wallpapers/1793453787500_avatar_1793453787273.jpg',
    author_role: 'admin',
    icon: 'Wrench',
    is_pinned: true,
    allow_replies: true,
    order: 0,
    created_at: '2026-11-22T10:00:00.000Z',
  },
  {
    id: 'subj-1793014905143',
    room_id: 'main-hall',
    title: 'Wallpaper Talk',
    description: 'The home of all desktop wallpaper related topics',
    author_id: 'user-rob',
    author_name: 'Bricktop',
    author_avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
    author_role: 'admin',
    icon: 'Monitor',
    is_pinned: false,
    allow_replies: false,
    order: 1,
    created_at: '2026-10-26T11:41:45.143Z',
  },
  {
    id: 'subj-1793015740674',
    room_id: 'main-hall',
    title: 'Desktop Screenshots',
    description:
      'Share a screenshot of your desktop.  let us see what you like.  \n\nShare wallpaper source if you know it.\nWhat widgets and theme are you using.\nWhich version of the operating system are you running.\n\nTo help with members with a slower connection speed, link your image to an external URL if you csn.',
    author_id: 'user-rob',
    author_name: 'Bricktop',
    author_avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
    author_role: 'admin',
    icon: 'Monitor',
    is_pinned: false,
    allow_replies: false,
    order: 2,
    created_at: '2026-10-26T11:55:40.674Z',
  },
  {
    id: 'subj-1793016674363',
    room_id: 'kitchen',
    title: 'Site Design Related Posts - Members have a say.',
    description:
      'mydesktop.club is a brand new community website, where the members get a say in how the site looks, functions and what content we want to see.',
    author_id: 'user-rob',
    author_name: 'Bricktop',
    author_avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
    author_role: 'admin',
    icon: 'Utensils',
    is_pinned: false,
    allow_replies: false,
    order: 1,
    created_at: '2026-10-26T12:11:14.363Z',
  },
  {
    id: 'subj-1793042088013',
    room_id: 'kitchen',
    title: 'Category Requests',
    description: 'Missing categories can be requested here.',
    author_id: 'user-rob',
    author_name: 'Bricktop',
    author_avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
    author_role: 'admin',
    icon: 'Utensils',
    is_pinned: false,
    allow_replies: true,
    order: 2,
    created_at: '2026-10-26T19:14:48.013Z',
  },
  {
    id: 'subj-1793017928969',
    room_id: 'garage',
    title: 'Site maintenance.',
    description:
      'The Garge is for Site Maintenance.  Bugs and errors can be reported.  Site news and general site announcements.',
    author_id: 'user-rob',
    author_name: 'Bricktop',
    author_avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
    author_role: 'admin',
    icon: 'Wrench',
    is_pinned: false,
    allow_replies: false,
    order: 1,
    created_at: '2026-10-26T12:32:08.969Z',
  },
];

export const PARITY_FORUM_TOPICS = [
  {
    id: 'clubhouse-main',
    name: 'Clubhouse',
    description: 'Join Clubhouse discussions with the mydesktop.club community.',
    icon: 'MessagesSquare',
    display_order: 0,
    subtopics: [],
  },
];

export const PARITY_CLASSIC_CATEGORIES_TREE = [
  {
    id: 'abstract',
    slug: 'abstract',
    name: 'Patterns & Abstract',
    description: 'Minimalist fluid gradients, 3D abstract forms, and digital textures',
    parentId: null,
    children: [
      { id: 'fluid-gradients', name: 'Fluid Gradients', slug: 'fluid-gradients', parentId: 'abstract' },
      { id: 'minimal-textures', name: 'Minimal Textures', slug: 'minimal-textures', parentId: 'abstract' },
      { id: 'monochrome-vectors', name: 'Monochrome Vectors', slug: 'monochrome-vectors', parentId: 'abstract', description: '' },
      { id: 'polygonal', name: 'Polygonal & Wireframe', slug: 'polygonal', parentId: 'abstract', description: '' },
    ],
  },
  {
    id: 'nature',
    slug: 'nature',
    name: 'Nature',
    description: 'Earth, sky, landscapes, mountain ranges, and natural phenomena',
    children: [
      { id: 'mountains', name: 'Mountains', slug: 'mountains', parentId: 'nature' },
      { id: 'forests-woods', name: 'Forests & Woods', slug: 'forests-woods', parentId: 'nature' },
      { id: 'deserts-dunes', name: 'Deserts & Dunes', slug: 'deserts-dunes', parentId: 'nature' },
      { id: 'landscape', name: 'Landscape', slug: 'landscape', parentId: 'nature', description: '', children: [] },
      { id: 'lakes', name: 'Lakes & Rivers', slug: 'lakes', parentId: 'nature', description: '', children: [] },
      { id: 'animals', name: 'Animals, Birds & Insects', slug: 'animals', parentId: 'nature', description: '', children: [] },
      { id: 'plants', name: 'Plants & Flowers', slug: 'plants', parentId: 'nature', description: '', children: [] },
    ],
  },
  {
    id: 'oceans',
    slug: 'oceans',
    name: 'Oceans',
    description: 'Deep ocean vistas, shorelines, beaches, and marine environments',
    children: [
      { id: 'coral-reefs', name: 'Coral Reefs', slug: 'coral-reefs', parentId: 'oceans' },
      { id: 'coastal-waves', name: 'Coasts & Beaches', slug: 'coasts', parentId: 'oceans', description: '' },
      { id: 'ocean', name: 'Open Ocean', slug: 'ocean', parentId: 'oceans', description: '', children: [] },
      { id: 'life', name: 'Sea Life', slug: 'life', parentId: 'oceans', description: '', children: [] },
    ],
  },
  {
    id: 'architecture',
    slug: 'architecture',
    name: 'Architecture & Buildings',
    description: 'City skylines, urban architecture, bridges, and night lights',
    parentId: null,
    children: [
      { id: 'neon-cityscapes', name: 'Cityscapes', slug: 'cityscapes', parentId: 'architecture', description: '' },
      { id: 'modern-structures', name: 'Modern Structures', slug: 'modern-structures', parentId: 'architecture' },
      { id: 'landmarks', name: 'Famous Landmarks', slug: 'landmarks', parentId: 'architecture', description: '', children: [] },
      { id: 'roads', name: 'Roads & Bridges', slug: 'roads', parentId: 'architecture', description: '', children: [] },
      { id: 'forts', name: 'Forts & Castles', slug: 'forts', parentId: 'architecture', description: '', children: [] },
    ],
  },
  {
    id: 'digital-art',
    slug: 'art',
    name: 'Art',
    description: 'Sci-Fi renders, A.I.Art, Traditional Art and digital concept art',
    parentId: null,
    children: [
      { id: 'sci-fi', name: 'Sci-Fi', slug: 'sci-fi', parentId: 'digital-art', description: '' },
      { id: 'cyberpunk', name: 'Cyberpunk', slug: 'cyberpunk', parentId: 'digital-art' },
      { id: 'painting', name: 'Paintings & Drawings', slug: 'painting', parentId: 'digital-art', description: '', children: [] },
      { id: 'ai', name: 'A.I. Creations', slug: 'ai', parentId: 'digital-art', description: '', children: [] },
      { id: 'anime', name: 'Anime', slug: 'anime', parentId: 'digital-art', description: '', children: [] },
    ],
  },
  {
    id: 'vehicles',
    slug: 'vehicles',
    name: 'Vehicles',
    description: 'Sports cars, motorcycles, automotive design, and Military',
    parentId: null,
    children: [
      { id: 'supercars', name: 'Cars', slug: 'cars', parentId: 'vehicles', description: '' },
      { id: 'motorcycles', name: 'Motorcycles & Bikes', slug: 'motorcycles', parentId: 'vehicles' },
      { id: 'aircraft', name: 'Civil Aircraft', slug: 'aircraft', parentId: 'vehicles', description: '', children: [] },
      { id: 'military', name: 'Military Aircraft', slug: 'military', parentId: 'vehicles', description: '', children: [] },
      { id: 'ships', name: 'Ships & Boats', slug: 'ships', parentId: 'vehicles', description: '', children: [] },
      { id: 'warships', name: 'Warships', slug: 'warships', parentId: 'vehicles', description: '', children: [] },
    ],
  },
  {
    id: 'people',
    slug: 'people',
    name: 'People',
    description: 'Portrait photography, lifestyle, models, and street culture',
    children: [
      { id: 'portraits', name: 'Portraits & Studio', slug: 'portraits', parentId: 'people' },
      { id: 'lifestyle', name: 'Lifestyle & Urban', slug: 'lifestyle', parentId: 'people' },
      { id: 'models', name: 'Models & Celebrities', slug: 'models', parentId: 'people', description: '', children: [] },
    ],
  },
  {
    id: 'space',
    slug: 'space',
    name: 'Space',
    description: 'Space, Space Travel & Exploration and the Final Frontier',
    parentId: null,
    children: [
      { id: 'travel', name: 'Space Travel', slug: 'travel', parentId: 'space', description: '', children: [] },
      { id: 'stars', name: 'Stars & Planets', slug: 'stars', parentId: 'space', description: '', children: [] },
      { id: 'earth', name: 'Earth from above', slug: 'earth', parentId: 'space', description: '', children: [] },
    ],
  },
  {
    id: 'os',
    slug: 'os',
    name: 'Operating Systems',
    description: 'Operating Systems for PC, Mac and Phones',
    parentId: null,
    children: [
      { id: 'windows', name: 'Windows', slug: 'windows', parentId: 'os', description: '', children: [] },
      { id: 'linux', name: 'Linux', slug: 'linux', parentId: 'os', description: '', children: [] },
      { id: 'macos', name: 'macOS', slug: 'macos', parentId: 'os', description: '', children: [] },
      { id: 'ios', name: 'iOS - Apple', slug: 'ios', parentId: 'os', description: '', children: [] },
      { id: 'android', name: 'Android - Google', slug: 'android', parentId: 'os', description: '', children: [] },
    ],
  },
];

export const PARITY_DEFAULT_SITE_CONFIG = {
  siteTitle: 'mydesktop.club',
  siteVersion: TARGET_APP_VERSION,
  maintenance_settings: {
    siteWide: {
      enabled: false,
      title: 'mydesktop.club is Moving to Our New Home',
      message: 'We are currently transferring our infrastructure to our high-performance dedicated server. All wallpapers, user accounts, and collections are safely preserved. We will be back online shortly!',
      estimatedReturn: 'Back online soon',
    },
    wallscan: {
      enabled: false,
      title: 'WallScan Under Scheduled Maintenance',
      message: 'WallScan mass wallpaper scraper & downloader is currently undergoing scheduled optimization and upstream API upgrades. We will be back online shortly.',
      estimatedReturn: 'Back soon',
    },
    clubhouse: {
      enabled: false,
      title: 'The Clubhouse is Under Maintenance',
      message: 'The Clubhouse forum and community discussions are currently paused for scheduled maintenance and system tuning.',
      estimatedReturn: 'Back soon',
    },
    uploads: {
      enabled: false,
      title: 'Uploads Temporarily Suspended',
      message: 'Wallpaper submissions and community uploads are temporarily paused while our moderation team clears the queue and upgrades processing.',
      estimatedReturn: 'Back soon',
    },
    collections: {
      enabled: false,
      title: 'Collections Under Maintenance',
      message: 'Moodboards and Collections are currently undergoing database indexing and scheduled maintenance.',
      estimatedReturn: 'Back soon',
    },
    aiStudio: {
      enabled: false,
      title: 'AI Wallpaper Studio Under Maintenance',
      message: 'The AI Studio is currently undergoing scheduled upgrades and tuning. We will be back online shortly.',
      estimatedReturn: 'Back soon',
    },
    disableLightMode: false,
    lightModeMessage: 'Light mode is temporarily disabled while we work on it.',
  },
  form_settings: {
    allowedResolutions: [
      'FHD (1920x1080)',
      '2K QHD (2560x1440)',
      '4K UHD (3840x2160)',
      '5K (5120x2880)',
      '8K (7680x4320)',
      'Ultrawide (3440x1440)',
      'Portrait (Mobile)',
    ],
    minWidth: 1920,
    minHeight: 1080,
    maxFileSizeMb: 25,
    requireWatermarkCheck: true,
    autoApproveTrustedCreators: false,
    allowNsfwSubmissions: true,
    guidelinesText:
      'Submissions must be original or open license. No visible artist watermarks or promotional logos. Minimum resolution: 1080p Full HD (1920×1080). Mark adult/sensitive content as NSFW.',
    announcementBannerText: 'Brand new website now open — join the club and help us shape mydesktop.club',
    showAnnouncementBanner: false,
  },
};

export function seedParityIfEmpty(db: Database.Database) {
  try {
    const marker = db.prepare("SELECT key FROM site_config WHERE key = 'parity_seed_v306'").get();
    if (marker) return;

    const tx = db.transaction(() => {
      // 1. Seed collections if empty
      const colCount = (db.prepare('SELECT COUNT(*) as c FROM collections').get() as { c: number }).c;
      if (colCount === 0) {
        const insertCol = db.prepare(`
          INSERT OR IGNORE INTO collections (
            id, name, description, user_id, user_name, user_avatar,
            cover_url, is_private, is_public, wallpaper_ids_json, items_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const c of PARITY_COLLECTIONS) {
          insertCol.run(
            c.id,
            c.name,
            c.description || '',
            c.user_id,
            c.user_name,
            c.user_avatar || '',
            c.cover_image || '',
            c.is_public ? 0 : 1,
            c.is_public ? 1 : 0,
            JSON.stringify(c.wallpaper_ids || []),
            JSON.stringify(c.items || []),
            c.created_at,
            c.updated_at || c.created_at
          );
        }
      }

      // 2. Seed forum_subjects if empty
      const subjCount = (db.prepare('SELECT COUNT(*) as c FROM forum_subjects').get() as { c: number }).c;
      if (subjCount === 0) {
        const insertSubj = db.prepare(`
          INSERT OR IGNORE INTO forum_subjects (
            id, room_id, title, description, created_by_name, created_by_id,
            author_avatar, author_role, pinned, allow_replies, icon, display_order, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const s of PARITY_FORUM_SUBJECTS) {
          insertSubj.run(
            s.id,
            s.room_id,
            s.title,
            s.description || '',
            s.author_name || 'Bricktop',
            s.author_id || 'user-rob',
            s.author_avatar || '',
            s.author_role || 'admin',
            s.is_pinned ? 1 : 0,
            s.allow_replies ? 1 : 0,
            s.icon || 'Sparkles',
            s.order || 1,
            s.created_at
          );
        }
      }

      // 3. Seed forum_topics if empty
      const topicCount = (db.prepare('SELECT COUNT(*) as c FROM forum_topics').get() as { c: number }).c;
      if (topicCount === 0) {
        const insertTopic = db.prepare(`
          INSERT OR IGNORE INTO forum_topics (
            id, name, description, icon, display_order, subtopics_json
          ) VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const t of PARITY_FORUM_TOPICS) {
          insertTopic.run(
            t.id,
            t.name,
            t.description || '',
            t.icon || 'MessagesSquare',
            t.display_order || 0,
            JSON.stringify(t.subtopics || [])
          );
        }
      }

      // 4. Seed classic_categories_tree if absent
      const classicRow = db.prepare("SELECT key FROM site_config WHERE key = 'classic_categories_tree'").get();
      if (!classicRow) {
        db.prepare(`
          INSERT INTO site_config (key, value_json, updated_at)
          VALUES ('classic_categories_tree', ?, ?)
        `).run(JSON.stringify(PARITY_CLASSIC_CATEGORIES_TREE), new Date().toISOString());
      }

      // 5. Ensure global site_config exists and version is v3.0.6
      const globalRow = db.prepare("SELECT value_json FROM site_config WHERE key = 'global'").get() as { value_json: string } | undefined;
      if (!globalRow || !globalRow.value_json) {
        db.prepare(`
          INSERT INTO site_config (key, value_json, updated_at)
          VALUES ('global', ?, ?)
        `).run(JSON.stringify(PARITY_DEFAULT_SITE_CONFIG), new Date().toISOString());
      } else {
        try {
          const cfg = JSON.parse(globalRow.value_json);
          if (!cfg.maintenance_settings) cfg.maintenance_settings = PARITY_DEFAULT_SITE_CONFIG.maintenance_settings;
          if (!cfg.form_settings) cfg.form_settings = PARITY_DEFAULT_SITE_CONFIG.form_settings;
          cfg.siteVersion = TARGET_APP_VERSION;
          db.prepare("UPDATE site_config SET value_json = ?, updated_at = ? WHERE key = 'global'").run(
            JSON.stringify(cfg),
            new Date().toISOString()
          );
        } catch {}
      }

      db.prepare(`
        INSERT INTO site_config (key, value_json, updated_at)
        VALUES ('parity_seed_v306', ?, ?)
        ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
      `).run(JSON.stringify({ appliedAt: new Date().toISOString(), version: TARGET_APP_VERSION }), new Date().toISOString());
    });

    tx();
  } catch (err: any) {
    console.warn('[SQLite ParitySeed] Non-fatal notice:', err?.message);
  }
}
