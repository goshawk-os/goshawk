#!/usr/bin/env node

// server/db.ts
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

// server/paritySeed.ts
var TARGET_APP_VERSION = "v3.0.21";
var PARITY_COLLECTIONS = [
  {
    id: "col-1793620957673-69mu",
    name: "AI Creations",
    description: "",
    user_id: "usr-admin-rtuckwell",
    user_name: "Bricktop",
    user_avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
    cover_image: "/uploads/thumbnails/thumb_1793620860651_ai_the_sun_and_all_the_plants_all_1793620860651.jpg",
    is_public: true,
    created_at: "2026-11-02T12:02:37.673Z",
    updated_at: "2026-11-09T09:21:42.789Z",
    wallpaper_ids: [
      "wp-1794215207192-0",
      "wp-ai-1794085382341",
      "wp-ai-1794063014119",
      "wp-ai-1794083154120",
      "wp-ai-1794083739628",
      "wp-ai-1793703673458",
      "wp-1793649424437-0",
      "wp-ai-1793648997228",
      "wp-ai-1793622022533"
    ],
    items: [
      {
        id: "wp-1794215207192-0",
        title: "Samantha",
        url: "/uploads/wallpapers/1794215203138_samantha.png",
        thumbnail: "/uploads/thumbnails/thumb_1794215203138_samantha.png",
        source: "Gallery",
        author: "Bricktop",
        width: 5120,
        height: 2880,
        resolution: "5120\xD72880",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-09T09:21:42.789Z"
      },
      {
        id: "wp-ai-1794085382341",
        title: "Cinematic wide-angle desktop wallpaper of a B",
        url: "/uploads/wallpapers/1794085382338_ai_cinematic_wide_angle_desktop_w_1794085382338.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1794085382338_ai_cinematic_wide_angle_desktop_w_1794085382338.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 1376,
        height: 768,
        resolution: "1376\xD7768",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-08T07:46:44.179Z"
      },
      {
        id: "wp-ai-1794063014119",
        title: "An expansive panoramic wide-angle photograph ",
        url: "/uploads/wallpapers/1794063014116_ai_an_expansive_panoramic_wide_an_1794063014116.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1794063014116_ai_an_expansive_panoramic_wide_an_1794063014116.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 3840,
        height: 2160,
        resolution: "3840\xD72160",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-07T20:53:58.046Z"
      },
      {
        id: "wp-ai-1794083154120",
        title: "An ultra-photorealistic wide cinematic shot o",
        url: "/uploads/wallpapers/1794083154117_ai_an_ultra_photorealistic_wide_c_1794083154116.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1794083154117_ai_an_ultra_photorealistic_wide_c_1794083154116.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 1376,
        height: 768,
        resolution: "1376\xD7768",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-07T20:53:25.395Z"
      },
      {
        id: "wp-ai-1794083739628",
        title: "Extreme macro photography of an iridescent em",
        url: "/uploads/wallpapers/1794083739624_ai_extreme_macro_photography_of_a_1794083739624.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1794083739624_ai_extreme_macro_photography_of_a_1794083739624.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 1376,
        height: 768,
        resolution: "1376\xD7768",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-07T20:53:12.729Z"
      },
      {
        id: "wp-ai-1793703673458",
        title: "An ultra-wide cinematic 8k photorealistic des",
        url: "/uploads/wallpapers/1793703673455_ai_an_ultra_wide_cinematic_8k_pho_1793703673455.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793703673455_ai_an_ultra_wide_cinematic_8k_pho_1793703673455.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 3840,
        height: 2160,
        resolution: "3840\xD72160",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-03T11:05:35.813Z"
      },
      {
        id: "wp-1793649424437-0",
        title: "AI Cyborg Beaulty",
        url: "/uploads/wallpapers/1793649424443_ai_cyborg_beaulty.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793649424443_ai_cyborg_beaulty.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 2048,
        height: 1144,
        resolution: "2048\xD71144",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-02T19:57:40.880Z"
      },
      {
        id: "wp-ai-1793648997228",
        title: "Retrowave Lamborghini Countach driving toward",
        url: "/uploads/wallpapers/1793648997226_ai_retrowave_lamborghini_countach_1793648997226.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793648997226_ai_retrowave_lamborghini_countach_1793648997226.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 3840,
        height: 2160,
        resolution: "3840\xD72160",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-02T19:55:19.086Z"
      }
    ]
  },
  {
    id: "col-1794046020790-bamu",
    name: "Insects",
    description: "",
    user_id: "user-rob",
    user_name: "Bricktop",
    user_avatar: "/uploads/wallpapers/1793910348991_avatar_1793910348883.jpg",
    cover_image: "/uploads/thumbnails/thumb_1793987639923_insects_5_.jpg",
    is_public: true,
    created_at: "2026-11-07T10:07:00.790Z",
    updated_at: "2026-11-07T10:07:00.792Z",
    wallpaper_ids: ["wp-1793987639947-4"],
    items: [
      {
        id: "wp-1793987639947-4",
        title: "Insects (5)",
        url: "/uploads/wallpapers/1793987639923_insects_5_.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793987639923_insects_5_.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 1922,
        height: 1080,
        resolution: "1922\xD71080",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-07T10:07:00.791Z"
      }
    ]
  },
  {
    id: "col-1794419877200-2yma",
    name: "Beautiful Ladies",
    description: "",
    user_id: "usr-1794419033165-ohzu",
    user_name: "Bob",
    user_avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=256&q=80",
    cover_image: "/uploads/thumbnails/thumb_1794217988985_ai_an_eye_level_first_person_pers_1794217988985.jpg",
    is_public: false,
    created_at: "2026-11-11T17:57:57.200Z",
    updated_at: "2026-11-11T17:59:50.797Z",
    wallpaper_ids: [
      "wp-1793533096402-2",
      "wp-1793711624606-0",
      "wp-1793909225229-4",
      "wp-1794126152078-1",
      "wp-1794126152078-2",
      "wp-1794215207192-0",
      "wp-ai-1794220095049",
      "wp-ai-1794217988989"
    ],
    items: [
      {
        id: "wp-1793533096402-2",
        title: "Alexandra Daddario (15)",
        url: "/uploads/wallpapers/1793533095422_alexandra_daddario_15_.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793533095422_alexandra_daddario_15_.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 1755,
        height: 2175,
        resolution: "1755\xD72175",
        orientation: "Portrait",
        is_external: false,
        added_at: "2026-11-11T17:59:50.797Z"
      },
      {
        id: "wp-1793711624606-0",
        title: "Brooklyn Decker (1)",
        url: "/uploads/wallpapers/1793711624163_brooklyn_decker_1_.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793711624163_brooklyn_decker_1_.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 2560,
        height: 1600,
        resolution: "2560\xD71600",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T17:59:38.729Z"
      },
      {
        id: "wp-1793909225229-4",
        title: "Brooklyn Decker (14)",
        url: "/uploads/wallpapers/1793909225199_brooklyn_decker_14_.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793909225199_brooklyn_decker_14_.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 1920,
        height: 1080,
        resolution: "1920\xD71080",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T17:59:29.925Z"
      },
      {
        id: "wp-1794126152078-1",
        title: "Eliza Dushku (2)",
        url: "/uploads/wallpapers/1794126151723_eliza_dushku_2_.png",
        thumbnail: "/uploads/thumbnails/thumb_1794126151723_eliza_dushku_2_.png",
        source: "Gallery",
        author: "Bricktop",
        width: 1920,
        height: 1200,
        resolution: "1920\xD71200",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T17:59:18.626Z"
      },
      {
        id: "wp-1794126152078-2",
        title: "Eliza Dushku (3)",
        url: "/uploads/wallpapers/1794126151892_eliza_dushku_3_.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1794126151892_eliza_dushku_3_.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 1920,
        height: 1080,
        resolution: "1920\xD71080",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T17:59:12.869Z"
      },
      {
        id: "wp-1794215207192-0",
        title: "Samantha",
        url: "/uploads/wallpapers/1794215203138_samantha.png",
        thumbnail: "/uploads/thumbnails/thumb_1794215203138_samantha.png",
        source: "Gallery",
        author: "Bricktop",
        width: 5120,
        height: 2880,
        resolution: "5120\xD72880",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T17:58:56.029Z"
      },
      {
        id: "wp-ai-1794220095049",
        title: "Cinematic 8k photorealistic extreme close-up ",
        url: "/uploads/wallpapers/1794220095046_ai_cinematic_8k_photorealistic_ex_1794220095046.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1794220095046_ai_cinematic_8k_photorealistic_ex_1794220095046.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 1376,
        height: 768,
        resolution: "1376\xD7768",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T17:58:46.321Z"
      },
      {
        id: "wp-ai-1794217988989",
        title: "An eye-level first-person perspective walking",
        url: "/uploads/wallpapers/1794217988985_ai_an_eye_level_first_person_pers_1794217988985.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1794217988985_ai_an_eye_level_first_person_pers_1794217988985.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 1376,
        height: 768,
        resolution: "1376\xD7768",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T17:58:40.460Z"
      }
    ]
  },
  {
    id: "col-1794420021463-43c5",
    name: "Bikes",
    description: "",
    user_id: "usr-1794419033165-ohzu",
    user_name: "Bob",
    user_avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=256&q=80",
    cover_image: "/uploads/thumbnails/thumb_1793909130027_ducati_testaretta.jpg",
    is_public: true,
    created_at: "2026-11-11T18:00:21.463Z",
    updated_at: "2026-11-11T18:01:15.767Z",
    wallpaper_ids: [
      "wp-1793532759865-3",
      "wp-1793532759865-2",
      "wp-1793479269112-3",
      "wp-1793813711793-1",
      "wp-1793813711793-0",
      "wp-1793813711793-2",
      "wp-1793909130595-0"
    ],
    items: [
      {
        id: "wp-1793532759865-3",
        title: "Ducati Desmosedici RR",
        url: "/uploads/wallpapers/1793532759463_ducati_desmosedici_rr.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793532759463_ducati_desmosedici_rr.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 2560,
        height: 1600,
        resolution: "2560\xD71600",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T18:01:15.766Z"
      },
      {
        id: "wp-1793532759865-2",
        title: "Ducati 1199s Fighter",
        url: "/uploads/wallpapers/1793532759318_ducati_1199s_fighter.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793532759318_ducati_1199s_fighter.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 2560,
        height: 1600,
        resolution: "2560\xD71600",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T18:01:09.920Z"
      },
      {
        id: "wp-1793479269112-3",
        title: "Kawasaki ZX 6R Black",
        url: "/uploads/wallpapers/1793479268902_kawasaki_zx-6r_black.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793479268902_kawasaki_zx-6r_black.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 2560,
        height: 1600,
        resolution: "2560\xD71600",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T18:01:00.372Z"
      },
      {
        id: "wp-1793813711793-1",
        title: "Kawasaki ZX 10R Red",
        url: "/uploads/wallpapers/1793813711556_kawasaki_zx-10r_red.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793813711556_kawasaki_zx-10r_red.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 2560,
        height: 1600,
        resolution: "2560\xD71600",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T18:00:50.138Z"
      },
      {
        id: "wp-1793813711793-0",
        title: "Kawasaki ZX 10R Ninja Green",
        url: "/uploads/wallpapers/1793813711312_kawasaki_zx-10r_ninja_green.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793813711312_kawasaki_zx-10r_ninja_green.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 2560,
        height: 1600,
        resolution: "2560\xD71600",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T18:00:37.934Z"
      },
      {
        id: "wp-1793813711793-2",
        title: "Kawasaki ZX 12R Ninja Blue",
        url: "/uploads/wallpapers/1793813711768_kawasaki_zx-12r_ninja_blue.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793813711768_kawasaki_zx-12r_ninja_blue.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 2560,
        height: 1600,
        resolution: "2560\xD71600",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T18:00:32.475Z"
      },
      {
        id: "wp-1793909130595-0",
        title: "Ducati Testaretta",
        url: "/uploads/wallpapers/1793909130027_ducati_testaretta.jpg",
        thumbnail: "/uploads/thumbnails/thumb_1793909130027_ducati_testaretta.jpg",
        source: "Gallery",
        author: "Bricktop",
        width: 2560,
        height: 1600,
        resolution: "2560\xD71600",
        orientation: "Landscape",
        is_external: false,
        added_at: "2026-11-11T18:00:21.463Z"
      }
    ]
  }
];
var PARITY_FORUM_SUBJECTS = [
  {
    id: "subj-1793014453109",
    room_id: "lobby",
    title: "Welcome to the clubhouse.",
    description: "Introducing mydesktop.club's clubhouse.  You are currently in the lobby, where you can introduce yourself and access the rest of the clubhouse.\n\nWe currently have three other rooms.  Main Hall for any Wallpaper related topics.  A Kitchen where this get cooked up.  Desktop customisation, Tweaks, Tips and Tricks.  With the Garge being the final room, where things get fixed.  Site related matters, such as bug reports and feature suggestions.",
    author_id: "user-rob",
    author_name: "Bricktop",
    author_avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
    author_role: "admin",
    icon: "Sparkles",
    is_pinned: false,
    allow_replies: false,
    order: 1,
    created_at: "2026-10-26T11:34:13.109Z"
  },
  {
    id: "subj-1793713224751",
    room_id: "lobby",
    title: "News and Announcements",
    description: "All site news and announcements will be posted here.",
    author_id: "user-rob",
    author_name: "Bricktop",
    author_avatar: "/uploads/wallpapers/1793453787500_avatar_1793453787273.jpg",
    author_role: "admin",
    icon: "Sparkles",
    is_pinned: false,
    allow_replies: false,
    order: 2,
    created_at: "2026-11-03T13:40:24.751Z"
  },
  {
    id: "subj-apexos-support",
    room_id: "main-hall",
    title: "Goshawk OS Support & Help Desk",
    description: "Official community support desk for Goshawk OS (goshawk-os.com). Ask questions about USB installation, NVIDIA & AMD gaming, switching between Goshawk Dark, Soft Dove Light, and Goshawk Coast Dark & Light themes, Condor, Merlin Assistant, Vulture, Lyrebird, updates, or share your Goshawk OS desktop setup.",
    author_id: "user-rob",
    author_name: "Bricktop",
    author_avatar: "/uploads/wallpapers/1793453787500_avatar_1793453787273.jpg",
    author_role: "admin",
    icon: "Wrench",
    is_pinned: true,
    allow_replies: true,
    order: 0,
    created_at: "2026-11-22T10:00:00.000Z"
  },
  {
    id: "subj-1793014905143",
    room_id: "main-hall",
    title: "Wallpaper Talk",
    description: "The home of all desktop wallpaper related topics",
    author_id: "user-rob",
    author_name: "Bricktop",
    author_avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
    author_role: "admin",
    icon: "Monitor",
    is_pinned: false,
    allow_replies: false,
    order: 1,
    created_at: "2026-10-26T11:41:45.143Z"
  },
  {
    id: "subj-1793015740674",
    room_id: "main-hall",
    title: "Desktop Screenshots",
    description: "Share a screenshot of your desktop.  let us see what you like.  \n\nShare wallpaper source if you know it.\nWhat widgets and theme are you using.\nWhich version of the operating system are you running.\n\nTo help with members with a slower connection speed, link your image to an external URL if you csn.",
    author_id: "user-rob",
    author_name: "Bricktop",
    author_avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
    author_role: "admin",
    icon: "Monitor",
    is_pinned: false,
    allow_replies: false,
    order: 2,
    created_at: "2026-10-26T11:55:40.674Z"
  },
  {
    id: "subj-1793016674363",
    room_id: "kitchen",
    title: "Site Design Related Posts - Members have a say.",
    description: "mydesktop.club is a brand new community website, where the members get a say in how the site looks, functions and what content we want to see.",
    author_id: "user-rob",
    author_name: "Bricktop",
    author_avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
    author_role: "admin",
    icon: "Utensils",
    is_pinned: false,
    allow_replies: false,
    order: 1,
    created_at: "2026-10-26T12:11:14.363Z"
  },
  {
    id: "subj-1793042088013",
    room_id: "kitchen",
    title: "Category Requests",
    description: "Missing categories can be requested here.",
    author_id: "user-rob",
    author_name: "Bricktop",
    author_avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
    author_role: "admin",
    icon: "Utensils",
    is_pinned: false,
    allow_replies: true,
    order: 2,
    created_at: "2026-10-26T19:14:48.013Z"
  },
  {
    id: "subj-1793017928969",
    room_id: "garage",
    title: "Site maintenance.",
    description: "The Garge is for Site Maintenance.  Bugs and errors can be reported.  Site news and general site announcements.",
    author_id: "user-rob",
    author_name: "Bricktop",
    author_avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
    author_role: "admin",
    icon: "Wrench",
    is_pinned: false,
    allow_replies: false,
    order: 1,
    created_at: "2026-10-26T12:32:08.969Z"
  }
];
var PARITY_FORUM_TOPICS = [
  {
    id: "clubhouse-main",
    name: "Clubhouse",
    description: "Join Clubhouse discussions with the mydesktop.club community.",
    icon: "MessagesSquare",
    display_order: 0,
    subtopics: []
  }
];
var PARITY_CLASSIC_CATEGORIES_TREE = [
  {
    id: "abstract",
    slug: "abstract",
    name: "Patterns & Abstract",
    description: "Minimalist fluid gradients, 3D abstract forms, and digital textures",
    parentId: null,
    children: [
      { id: "fluid-gradients", name: "Fluid Gradients", slug: "fluid-gradients", parentId: "abstract" },
      { id: "minimal-textures", name: "Minimal Textures", slug: "minimal-textures", parentId: "abstract" },
      { id: "monochrome-vectors", name: "Monochrome Vectors", slug: "monochrome-vectors", parentId: "abstract", description: "" },
      { id: "polygonal", name: "Polygonal & Wireframe", slug: "polygonal", parentId: "abstract", description: "" }
    ]
  },
  {
    id: "nature",
    slug: "nature",
    name: "Nature",
    description: "Earth, sky, landscapes, mountain ranges, and natural phenomena",
    children: [
      { id: "mountains", name: "Mountains", slug: "mountains", parentId: "nature" },
      { id: "forests-woods", name: "Forests & Woods", slug: "forests-woods", parentId: "nature" },
      { id: "deserts-dunes", name: "Deserts & Dunes", slug: "deserts-dunes", parentId: "nature" },
      { id: "landscape", name: "Landscape", slug: "landscape", parentId: "nature", description: "", children: [] },
      { id: "lakes", name: "Lakes & Rivers", slug: "lakes", parentId: "nature", description: "", children: [] },
      { id: "animals", name: "Animals, Birds & Insects", slug: "animals", parentId: "nature", description: "", children: [] },
      { id: "plants", name: "Plants & Flowers", slug: "plants", parentId: "nature", description: "", children: [] }
    ]
  },
  {
    id: "oceans",
    slug: "oceans",
    name: "Oceans",
    description: "Deep ocean vistas, shorelines, beaches, and marine environments",
    children: [
      { id: "coral-reefs", name: "Coral Reefs", slug: "coral-reefs", parentId: "oceans" },
      { id: "coastal-waves", name: "Coasts & Beaches", slug: "coasts", parentId: "oceans", description: "" },
      { id: "ocean", name: "Open Ocean", slug: "ocean", parentId: "oceans", description: "", children: [] },
      { id: "life", name: "Sea Life", slug: "life", parentId: "oceans", description: "", children: [] }
    ]
  },
  {
    id: "architecture",
    slug: "architecture",
    name: "Architecture & Buildings",
    description: "City skylines, urban architecture, bridges, and night lights",
    parentId: null,
    children: [
      { id: "neon-cityscapes", name: "Cityscapes", slug: "cityscapes", parentId: "architecture", description: "" },
      { id: "modern-structures", name: "Modern Structures", slug: "modern-structures", parentId: "architecture" },
      { id: "landmarks", name: "Famous Landmarks", slug: "landmarks", parentId: "architecture", description: "", children: [] },
      { id: "roads", name: "Roads & Bridges", slug: "roads", parentId: "architecture", description: "", children: [] },
      { id: "forts", name: "Forts & Castles", slug: "forts", parentId: "architecture", description: "", children: [] }
    ]
  },
  {
    id: "digital-art",
    slug: "art",
    name: "Art",
    description: "Sci-Fi renders, A.I.Art, Traditional Art and digital concept art",
    parentId: null,
    children: [
      { id: "sci-fi", name: "Sci-Fi", slug: "sci-fi", parentId: "digital-art", description: "" },
      { id: "cyberpunk", name: "Cyberpunk", slug: "cyberpunk", parentId: "digital-art" },
      { id: "painting", name: "Paintings & Drawings", slug: "painting", parentId: "digital-art", description: "", children: [] },
      { id: "ai", name: "A.I. Creations", slug: "ai", parentId: "digital-art", description: "", children: [] },
      { id: "anime", name: "Anime", slug: "anime", parentId: "digital-art", description: "", children: [] }
    ]
  },
  {
    id: "vehicles",
    slug: "vehicles",
    name: "Vehicles",
    description: "Sports cars, motorcycles, automotive design, and Military",
    parentId: null,
    children: [
      { id: "supercars", name: "Cars", slug: "cars", parentId: "vehicles", description: "" },
      { id: "motorcycles", name: "Motorcycles & Bikes", slug: "motorcycles", parentId: "vehicles" },
      { id: "aircraft", name: "Civil Aircraft", slug: "aircraft", parentId: "vehicles", description: "", children: [] },
      { id: "military", name: "Military Aircraft", slug: "military", parentId: "vehicles", description: "", children: [] },
      { id: "ships", name: "Ships & Boats", slug: "ships", parentId: "vehicles", description: "", children: [] },
      { id: "warships", name: "Warships", slug: "warships", parentId: "vehicles", description: "", children: [] }
    ]
  },
  {
    id: "people",
    slug: "people",
    name: "People",
    description: "Portrait photography, lifestyle, models, and street culture",
    children: [
      { id: "portraits", name: "Portraits & Studio", slug: "portraits", parentId: "people" },
      { id: "lifestyle", name: "Lifestyle & Urban", slug: "lifestyle", parentId: "people" },
      { id: "models", name: "Models & Celebrities", slug: "models", parentId: "people", description: "", children: [] }
    ]
  },
  {
    id: "space",
    slug: "space",
    name: "Space",
    description: "Space, Space Travel & Exploration and the Final Frontier",
    parentId: null,
    children: [
      { id: "travel", name: "Space Travel", slug: "travel", parentId: "space", description: "", children: [] },
      { id: "stars", name: "Stars & Planets", slug: "stars", parentId: "space", description: "", children: [] },
      { id: "earth", name: "Earth from above", slug: "earth", parentId: "space", description: "", children: [] }
    ]
  },
  {
    id: "os",
    slug: "os",
    name: "Operating Systems",
    description: "Operating Systems for PC, Mac and Phones",
    parentId: null,
    children: [
      { id: "windows", name: "Windows", slug: "windows", parentId: "os", description: "", children: [] },
      { id: "linux", name: "Linux", slug: "linux", parentId: "os", description: "", children: [] },
      { id: "macos", name: "macOS", slug: "macos", parentId: "os", description: "", children: [] },
      { id: "ios", name: "iOS - Apple", slug: "ios", parentId: "os", description: "", children: [] },
      { id: "android", name: "Android - Google", slug: "android", parentId: "os", description: "", children: [] }
    ]
  }
];
var PARITY_DEFAULT_SITE_CONFIG = {
  siteTitle: "mydesktop.club",
  siteVersion: TARGET_APP_VERSION,
  maintenance_settings: {
    siteWide: {
      enabled: false,
      title: "mydesktop.club is Moving to Our New Home",
      message: "We are currently transferring our infrastructure to our high-performance dedicated server. All wallpapers, user accounts, and collections are safely preserved. We will be back online shortly!",
      estimatedReturn: "Back online soon"
    },
    wallscan: {
      enabled: false,
      title: "WallScan Under Scheduled Maintenance",
      message: "WallScan mass wallpaper scraper & downloader is currently undergoing scheduled optimization and upstream API upgrades. We will be back online shortly.",
      estimatedReturn: "Back soon"
    },
    clubhouse: {
      enabled: false,
      title: "The Clubhouse is Under Maintenance",
      message: "The Clubhouse forum and community discussions are currently paused for scheduled maintenance and system tuning.",
      estimatedReturn: "Back soon"
    },
    uploads: {
      enabled: false,
      title: "Uploads Temporarily Suspended",
      message: "Wallpaper submissions and community uploads are temporarily paused while our moderation team clears the queue and upgrades processing.",
      estimatedReturn: "Back soon"
    },
    collections: {
      enabled: false,
      title: "Collections Under Maintenance",
      message: "Moodboards and Collections are currently undergoing database indexing and scheduled maintenance.",
      estimatedReturn: "Back soon"
    },
    aiStudio: {
      enabled: false,
      title: "AI Wallpaper Studio Under Maintenance",
      message: "The AI Studio is currently undergoing scheduled upgrades and tuning. We will be back online shortly.",
      estimatedReturn: "Back soon"
    },
    disableLightMode: false,
    lightModeMessage: "Light mode is temporarily disabled while we work on it."
  },
  form_settings: {
    allowedResolutions: [
      "FHD (1920x1080)",
      "2K QHD (2560x1440)",
      "4K UHD (3840x2160)",
      "5K (5120x2880)",
      "8K (7680x4320)",
      "Ultrawide (3440x1440)",
      "Portrait (Mobile)"
    ],
    minWidth: 1920,
    minHeight: 1080,
    maxFileSizeMb: 25,
    requireWatermarkCheck: true,
    autoApproveTrustedCreators: false,
    allowNsfwSubmissions: true,
    guidelinesText: "Submissions must be original or open license. No visible artist watermarks or promotional logos. Minimum resolution: 1080p Full HD (1920\xD71080). Mark adult/sensitive content as NSFW.",
    announcementBannerText: "Brand new website now open \u2014 join the club and help us shape mydesktop.club",
    showAnnouncementBanner: false
  }
};
function seedParityIfEmpty(db) {
  try {
    const marker = db.prepare("SELECT key FROM site_config WHERE key = 'parity_seed_v306'").get();
    if (marker) return;
    const tx = db.transaction(() => {
      const colCount = db.prepare("SELECT COUNT(*) as c FROM collections").get().c;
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
            c.description || "",
            c.user_id,
            c.user_name,
            c.user_avatar || "",
            c.cover_image || "",
            c.is_public ? 0 : 1,
            c.is_public ? 1 : 0,
            JSON.stringify(c.wallpaper_ids || []),
            JSON.stringify(c.items || []),
            c.created_at,
            c.updated_at || c.created_at
          );
        }
      }
      const subjCount = db.prepare("SELECT COUNT(*) as c FROM forum_subjects").get().c;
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
            s.description || "",
            s.author_name || "Bricktop",
            s.author_id || "user-rob",
            s.author_avatar || "",
            s.author_role || "admin",
            s.is_pinned ? 1 : 0,
            s.allow_replies ? 1 : 0,
            s.icon || "Sparkles",
            s.order || 1,
            s.created_at
          );
        }
      }
      const topicCount = db.prepare("SELECT COUNT(*) as c FROM forum_topics").get().c;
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
            t.description || "",
            t.icon || "MessagesSquare",
            t.display_order || 0,
            JSON.stringify(t.subtopics || [])
          );
        }
      }
      const classicRow = db.prepare("SELECT key FROM site_config WHERE key = 'classic_categories_tree'").get();
      if (!classicRow) {
        db.prepare(`
          INSERT INTO site_config (key, value_json, updated_at)
          VALUES ('classic_categories_tree', ?, ?)
        `).run(JSON.stringify(PARITY_CLASSIC_CATEGORIES_TREE), (/* @__PURE__ */ new Date()).toISOString());
      }
      const globalRow = db.prepare("SELECT value_json FROM site_config WHERE key = 'global'").get();
      if (!globalRow || !globalRow.value_json) {
        db.prepare(`
          INSERT INTO site_config (key, value_json, updated_at)
          VALUES ('global', ?, ?)
        `).run(JSON.stringify(PARITY_DEFAULT_SITE_CONFIG), (/* @__PURE__ */ new Date()).toISOString());
      } else {
        try {
          const cfg = JSON.parse(globalRow.value_json);
          if (!cfg.maintenance_settings) cfg.maintenance_settings = PARITY_DEFAULT_SITE_CONFIG.maintenance_settings;
          if (!cfg.form_settings) cfg.form_settings = PARITY_DEFAULT_SITE_CONFIG.form_settings;
          cfg.siteVersion = TARGET_APP_VERSION;
          db.prepare("UPDATE site_config SET value_json = ?, updated_at = ? WHERE key = 'global'").run(
            JSON.stringify(cfg),
            (/* @__PURE__ */ new Date()).toISOString()
          );
        } catch {
        }
      }
      db.prepare(`
        INSERT INTO site_config (key, value_json, updated_at)
        VALUES ('parity_seed_v306', ?, ?)
        ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
      `).run(JSON.stringify({ appliedAt: (/* @__PURE__ */ new Date()).toISOString(), version: TARGET_APP_VERSION }), (/* @__PURE__ */ new Date()).toISOString());
    });
    tx();
  } catch (err) {
    console.warn("[SQLite ParitySeed] Non-fatal notice:", err?.message);
  }
}

// server/db.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var rootDir = process.env.APP_ROOT ? path.resolve(process.env.APP_ROOT) : fs.existsSync(path.resolve(process.cwd(), "data")) || fs.existsSync(path.resolve(process.cwd(), "package.json")) ? process.cwd() : path.resolve(__dirname, "..");
var dataDir = path.resolve(rootDir, "data");
var dbPath = path.resolve(dataDir, "mydesktop.db");
var lockPath = path.resolve(dataDir, "installed.lock");
try {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true, mode: 493 });
  }
} catch (err) {
  console.warn("[DB] Warning creating data directory:", err);
}
var dbInstance = null;
function getDB() {
  if (!dbInstance) {
    dbInstance = new Database(dbPath);
    dbInstance.pragma("busy_timeout = 8000");
    try {
      dbInstance.pragma("journal_mode = DELETE");
    } catch {
    }
    dbInstance.pragma("synchronous = NORMAL");
    dbInstance.pragma("foreign_keys = ON");
    initTables(dbInstance);
  }
  return dbInstance;
}
function isInstalled() {
  if (fs.existsSync(lockPath)) return true;
  try {
    const db = getDB();
    const row = db.prepare("SELECT is_installed FROM installer_status WHERE id = 1").get();
    return Boolean(row && row.is_installed === 1);
  } catch {
    return false;
  }
}
function setInstalled(installed, adminEmail, dbType = "sqlite") {
  const db = getDB();
  db.prepare(`
    INSERT INTO installer_status (id, is_installed, installed_at, db_type, admin_email)
    VALUES (1, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      is_installed = excluded.is_installed,
      installed_at = excluded.installed_at,
      db_type = excluded.db_type,
      admin_email = excluded.admin_email
  `).run(installed ? 1 : 0, (/* @__PURE__ */ new Date()).toISOString(), dbType, adminEmail);
  if (installed) {
    try {
      fs.writeFileSync(lockPath, JSON.stringify({
        installedAt: (/* @__PURE__ */ new Date()).toISOString(),
        adminEmail,
        dbType,
        version: TARGET_APP_VERSION
      }, null, 2), "utf-8");
    } catch (e) {
      console.warn("Could not write installed.lock:", e);
    }
  } else {
    try {
      if (fs.existsSync(lockPath)) fs.unlinkSync(lockPath);
    } catch {
    }
  }
}
function initTables(db) {
  db.exec(`
    -- Installation status
    CREATE TABLE IF NOT EXISTS installer_status (
      id INTEGER PRIMARY KEY,
      is_installed INTEGER NOT NULL DEFAULT 0,
      installed_at TEXT,
      db_type TEXT DEFAULT 'sqlite',
      admin_email TEXT
    );

    -- Users & Staff
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      role TEXT NOT NULL DEFAULT 'member', -- 'admin' | 'moderator' | 'member'
      avatar TEXT,
      banner TEXT,
      bio TEXT,
      age_verified INTEGER NOT NULL DEFAULT 0,
      birth_date TEXT,
      created_at TEXT NOT NULL,
      favorites_json TEXT DEFAULT '[]',
      default_filters_json TEXT DEFAULT '{}'
    );

    -- Wallpapers catalog
    CREATE TABLE IF NOT EXISTS wallpapers (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      url TEXT NOT NULL,
      thumbnail TEXT NOT NULL,
      original_filename TEXT,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      file_size REAL NOT NULL,
      file_size_formatted TEXT,
      orientation TEXT NOT NULL,
      resolution_tier TEXT NOT NULL,
      category_id TEXT NOT NULL,
      category_path_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT NOT NULL DEFAULT '[]',
      is_nsfw INTEGER NOT NULL DEFAULT 0,
      uploader_id TEXT NOT NULL,
      uploader_name TEXT NOT NULL,
      uploader_avatar TEXT,
      uploader_role TEXT NOT NULL DEFAULT 'member',
      rating_avg REAL NOT NULL DEFAULT 0,
      rating_count INTEGER NOT NULL DEFAULT 0,
      favorites_count INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Approved', -- 'Approved' | 'Pending' | 'Rejected'
      watermark_check TEXT NOT NULL DEFAULT 'Clean',
      watermark_note TEXT,
      possible_duplicate INTEGER NOT NULL DEFAULT 0,
      duplicate_of TEXT,
      random_key REAL NOT NULL DEFAULT 0,
      dominant_colors_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    -- Categories & Subcategories
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      parent_id TEXT,
      description TEXT,
      display_order INTEGER NOT NULL DEFAULT 0
    );

    -- User Collections & Moodboards
    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      is_private INTEGER NOT NULL DEFAULT 0,
      wallpaper_ids_json TEXT NOT NULL DEFAULT '[]',
      cover_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Forum Subjects (Room level)
    CREATE TABLE IF NOT EXISTS forum_subjects (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      allow_replies INTEGER NOT NULL DEFAULT 1,
      icon TEXT,
      pinned INTEGER NOT NULL DEFAULT 0,
      created_by_name TEXT NOT NULL,
      created_by_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Forum Threads
    CREATE TABLE IF NOT EXISTS forum_threads (
      id TEXT PRIMARY KEY,
      subject_id TEXT,
      subtopic_id TEXT,
      room_id TEXT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_avatar TEXT,
      author_role TEXT NOT NULL DEFAULT 'member',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      replies_count INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      is_locked INTEGER NOT NULL DEFAULT 0,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      tags_json TEXT DEFAULT '[]',
      images_json TEXT DEFAULT '[]'
    );

    -- Forum Posts & Replies
    CREATE TABLE IF NOT EXISTS forum_posts (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_avatar TEXT,
      author_role TEXT NOT NULL DEFAULT 'member',
      content TEXT NOT NULL,
      images_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL,
      likes_json TEXT DEFAULT '[]'
    );

    -- Forum Topics (Clubhouse rooms)
    CREATE TABLE IF NOT EXISTS forum_topics (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      icon TEXT,
      display_order INTEGER NOT NULL DEFAULT 0
    );

    -- Site Configuration & Maintenance Settings
    CREATE TABLE IF NOT EXISTS site_config (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Moderation Audit Log
    CREATE TABLE IF NOT EXISTS audit_log (
      id TEXT PRIMARY KEY,
      wallpaper_id TEXT NOT NULL,
      wallpaper_title TEXT NOT NULL,
      wallpaper_thumbnail TEXT,
      action TEXT NOT NULL, -- 'Approved' | 'Rejected'
      moderator_name TEXT NOT NULL,
      reason TEXT,
      watermark_status TEXT,
      timestamp TEXT NOT NULL
    );

    -- AI Credit Transactions & Purchase Ledger
    CREATE TABLE IF NOT EXISTS credit_transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      type TEXT NOT NULL, -- 'purchase' | 'generation' | 'admin_gift'
      description TEXT NOT NULL,
      stripe_session_id TEXT,
      created_at TEXT NOT NULL
    );

    -- AI Characters & Consistency Personas
    CREATE TABLE IF NOT EXISTS ai_characters (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      tag TEXT NOT NULL,
      gender_or_type TEXT DEFAULT 'Female',
      appearance TEXT NOT NULL,
      default_outfit TEXT,
      art_style TEXT DEFAULT 'photorealistic',
      avatar_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Email Verification OTP Codes
    CREATE TABLE IF NOT EXISTS email_verifications (
      email TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_sent_at TEXT NOT NULL
    );

    -- Live Site Analytics Events
    CREATE TABLE IF NOT EXISTS analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      target_id TEXT,
      target_label TEXT,
      meta_json TEXT,
      path TEXT,
      referrer TEXT,
      session_id TEXT,
      visitor_hash TEXT,
      user_id TEXT,
      device_type TEXT,
      browser TEXT,
      is_bot INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    -- Performance Indexes
    CREATE INDEX IF NOT EXISTS idx_wallpapers_status ON wallpapers(status);
    CREATE INDEX IF NOT EXISTS idx_wallpapers_category ON wallpapers(category_id);
    CREATE INDEX IF NOT EXISTS idx_wallpapers_created ON wallpapers(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_forum_threads_subject ON forum_threads(subject_id);
    CREATE INDEX IF NOT EXISTS idx_forum_threads_room ON forum_threads(room_id);
    CREATE INDEX IF NOT EXISTS idx_forum_posts_thread ON forum_posts(thread_id);
    CREATE INDEX IF NOT EXISTS idx_collections_user ON collections(user_id);
    CREATE INDEX IF NOT EXISTS idx_credit_transactions_user ON credit_transactions(user_id);
    CREATE INDEX IF NOT EXISTS idx_ai_characters_user ON ai_characters(user_id);
    CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_analytics_type_created ON analytics_events(event_type, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_analytics_session ON analytics_events(session_id);
  `);
  try {
    db.exec(`ALTER TABLE users ADD COLUMN banner TEXT;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN age_verified INTEGER DEFAULT 0;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN birth_date TEXT;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ai_credits INTEGER DEFAULT 0;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 1;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN canonical_email TEXT;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN signup_ip TEXT;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN setup_gear TEXT DEFAULT '';`);
  } catch {
  }
  try {
    db.exec(`CREATE INDEX IF NOT EXISTS idx_users_canonical_email ON users(canonical_email);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_users_signup_ip ON users(signup_ip);`);
  } catch {
  }
  try {
    db.exec(`UPDATE users SET age_verified = 1 WHERE (role = 'admin' OR role = 'moderator') AND age_verified = 0;`);
    db.exec(`UPDATE users SET email_verified = 1 WHERE (role = 'admin' OR role = 'moderator') AND (email_verified IS NULL OR email_verified = 0);`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE ai_characters ADD COLUMN avatar_history_json TEXT DEFAULT '[]';`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE ai_characters ADD COLUMN avatar_thumb TEXT;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE wallpapers ADD COLUMN rejection_reason TEXT;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE wallpapers ADD COLUMN downloads INTEGER NOT NULL DEFAULT 0;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE collections ADD COLUMN items_json TEXT DEFAULT '[]';`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE collections ADD COLUMN is_public INTEGER NOT NULL DEFAULT 1;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE collections ADD COLUMN user_avatar TEXT;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE forum_subjects ADD COLUMN author_avatar TEXT;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE forum_subjects ADD COLUMN author_role TEXT DEFAULT 'admin';`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE forum_subjects ADD COLUMN display_order INTEGER DEFAULT 0;`);
  } catch {
  }
  try {
    db.exec(`ALTER TABLE forum_topics ADD COLUMN subtopics_json TEXT DEFAULT '[]';`);
  } catch {
  }
  try {
    const configRow = db.prepare("SELECT value_json FROM site_config WHERE key = 'global'").get();
    if (configRow && configRow.value_json) {
      const cfg = JSON.parse(configRow.value_json);
      if (cfg && cfg.siteVersion !== TARGET_APP_VERSION) {
        cfg.siteVersion = TARGET_APP_VERSION;
        db.prepare("UPDATE site_config SET value_json = ?, updated_at = ? WHERE key = 'global'").run(JSON.stringify(cfg), (/* @__PURE__ */ new Date()).toISOString());
        db.prepare(`DELETE FROM site_config WHERE key = 'sitemap_cache'`).run();
        console.log(`[DB Migration] Automatically updated site_config version to ${TARGET_APP_VERSION} in SQLite`);
      }
    }
  } catch (err) {
    console.warn("[DB Migration] Notice on site_config version check:", err);
  }
  try {
    seedParityIfEmpty(db);
  } catch (err) {
    console.warn("[DB Migration] Notice on parity seed:", err);
  }
  try {
    const migRow = db.prepare("SELECT value_json FROM site_config WHERE key = 'migration_ai_origin_v301'").get();
    if (!migRow) {
      const candidates = db.prepare(`
        SELECT id, category_id, category_path_json, tags_json
        FROM wallpapers
        WHERE category_id IN ('ai', 'people', 'vehicles-and-transport', 'animals-and-creatures', 'landscapes', 'nature-landscapes')
      `).all();
      const updateStmt = db.prepare(`
        UPDATE wallpapers
        SET category_path_json = ?, tags_json = ?
        WHERE id = ?
      `);
      for (const row of candidates) {
        let pathArr = [];
        let tagsArr = [];
        try {
          pathArr = JSON.parse(row.category_path_json || "[]");
        } catch {
        }
        try {
          tagsArr = JSON.parse(row.tags_json || "[]");
        } catch {
        }
        const isStudio = row.id.startsWith("wp-ai-") || pathArr[0] === "AI Studio";
        const prefix = isStudio ? "AI Studio" : "AI Gallery";
        const leaf = pathArr.length > 0 && pathArr[0] !== "AI Studio" && pathArr[0] !== "AI Gallery" ? pathArr[pathArr.length - 1] : pathArr[1] || row.category_id;
        const nextPath = [prefix, leaf];
        const hasAiTag = tagsArr.some((t) => {
          const s = String(t || "").toLowerCase();
          return s === "ai-generated" || s === "ai generated" || s === "ai-wallpaper";
        });
        const nextTags = hasAiTag ? tagsArr : [...tagsArr, "ai-generated"];
        updateStmt.run(JSON.stringify(nextPath), JSON.stringify(nextTags), row.id);
      }
      db.prepare(`
        INSERT INTO site_config (key, value_json, updated_at)
        VALUES ('migration_ai_origin_v301', '{"done":true}', ?)
        ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
      `).run((/* @__PURE__ */ new Date()).toISOString());
      console.log(`[DB Migration] Repaired AI Gallery markers on ${candidates.length} AI wallpapers.`);
    }
  } catch (err) {
    console.warn("[DB Migration] Notice on AI origin migration:", err);
  }
  try {
    const updatedUsers = db.prepare(`
        UPDATE users
        SET name = 'Bricktop'
        WHERE id IN ('usr-admin-rtuckwell', 'user-rob')
           OR LOWER(TRIM(COALESCE(email, ''))) = 'rtuckwell@gmail.com'
           OR LOWER(TRIM(COALESCE(name, ''))) IN ('rtuckwell', 'rob', '@rob', 'rob (admin)')
      `).run();
    const updatedWps = db.prepare(`
        UPDATE wallpapers
        SET uploader_name = 'Bricktop'
        WHERE COALESCE(TRIM(uploader_name), '') != 'Bricktop'
          AND (
            uploader_id IN ('usr-admin-rtuckwell', 'user-rob', 'user-ai-creator', 'guest', 'usr-community', 'desktopshop')
            OR uploader_role = 'admin'
            OR id LIKE 'wp-ai-%'
            OR LOWER(TRIM(COALESCE(uploader_name, ''))) IN (
              '', 'rob', '@rob', 'rob (admin)', 'rtuckwell', 'admin', 'administrator',
              'ai creator', 'ai studio', 'ai studio creator', 'ai wallpaper studio',
              'guest', 'desktopshop', 'mydesktop studio'
            )
            OR uploader_id NOT IN (
              SELECT id FROM users
              WHERE role != 'admin' AND LOWER(TRIM(COALESCE(email, ''))) != 'rtuckwell@gmail.com'
            )
          )
      `).run();
    db.exec(`
      DROP TRIGGER IF EXISTS trg_wallpapers_bricktop_insert;
      CREATE TRIGGER trg_wallpapers_bricktop_insert
      AFTER INSERT ON wallpapers
      WHEN COALESCE(TRIM(NEW.uploader_name), '') != 'Bricktop'
        AND (
          NEW.uploader_id IN ('usr-admin-rtuckwell', 'user-rob', 'user-ai-creator', 'guest', 'usr-community', 'desktopshop')
          OR NEW.uploader_role = 'admin'
          OR NEW.id LIKE 'wp-ai-%'
          OR LOWER(TRIM(COALESCE(NEW.uploader_name, ''))) IN (
            '', 'rob', '@rob', 'rob (admin)', 'rtuckwell', 'admin', 'administrator',
            'ai creator', 'ai studio', 'ai studio creator', 'ai wallpaper studio',
            'guest', 'desktopshop', 'mydesktop studio'
          )
        )
      BEGIN
        UPDATE wallpapers SET uploader_name = 'Bricktop' WHERE id = NEW.id;
      END;

      DROP TRIGGER IF EXISTS trg_wallpapers_bricktop_update;
      CREATE TRIGGER trg_wallpapers_bricktop_update
      AFTER UPDATE OF uploader_name, uploader_id, uploader_role ON wallpapers
      WHEN COALESCE(TRIM(NEW.uploader_name), '') != 'Bricktop'
        AND (
          NEW.uploader_id IN ('usr-admin-rtuckwell', 'user-rob', 'user-ai-creator', 'guest', 'usr-community', 'desktopshop')
          OR NEW.uploader_role = 'admin'
          OR NEW.id LIKE 'wp-ai-%'
          OR LOWER(TRIM(COALESCE(NEW.uploader_name, ''))) IN (
            '', 'rob', '@rob', 'rob (admin)', 'rtuckwell', 'admin', 'administrator',
            'ai creator', 'ai studio', 'ai studio creator', 'ai wallpaper studio',
            'guest', 'desktopshop', 'mydesktop studio'
          )
        )
      BEGIN
        UPDATE wallpapers SET uploader_name = 'Bricktop' WHERE id = NEW.id;
      END;
    `);
    db.prepare(`UPDATE collections SET user_name = 'Bricktop' WHERE LOWER(TRIM(COALESCE(user_name, ''))) IN ('rtuckwell', 'rob', '@rob', 'rob (admin)')`).run();
    db.prepare(`UPDATE audit_log SET moderator_name = 'Bricktop' WHERE LOWER(TRIM(COALESCE(moderator_name, ''))) IN ('rtuckwell', 'rob', '@rob', 'rob (admin)')`).run();
    const updatedSubjects = db.prepare(`UPDATE forum_subjects SET created_by_name = 'Bricktop' WHERE LOWER(TRIM(COALESCE(created_by_name, ''))) IN ('rob', '@rob', 'rob (admin)', 'rtuckwell')`).run();
    const updatedThreads = db.prepare(`UPDATE forum_threads SET author_name = 'Bricktop' WHERE LOWER(TRIM(COALESCE(author_name, ''))) IN ('rob', '@rob', 'rob (admin)', 'rtuckwell')`).run();
    const updatedPosts = db.prepare(`UPDATE forum_posts SET author_name = 'Bricktop' WHERE LOWER(TRIM(COALESCE(author_name, ''))) IN ('rob', '@rob', 'rob (admin)', 'rtuckwell')`).run();
    if ((updatedSubjects.changes || 0) + (updatedThreads.changes || 0) + (updatedPosts.changes || 0) > 0) {
      console.log(
        `[DB Migration] Renamed Rob -> Bricktop across Clubhouse (${updatedSubjects.changes} subjects, ${updatedThreads.changes} topics, ${updatedPosts.changes} replies).`
      );
    }
    const colRows = db.prepare(`SELECT id, items_json FROM collections WHERE items_json IS NOT NULL AND items_json != '[]'`).all();
    const updateColStmt = db.prepare(`UPDATE collections SET items_json = ? WHERE id = ?`);
    for (const col of colRows) {
      try {
        const items = JSON.parse(col.items_json);
        if (Array.isArray(items)) {
          let changed = false;
          const nextItems = items.map((item) => {
            if (item && item.author !== "Bricktop") {
              changed = true;
              return { ...item, author: "Bricktop" };
            }
            return item;
          });
          if (changed) {
            updateColStmt.run(JSON.stringify(nextItems), col.id);
          }
        }
      } catch {
      }
    }
    if ((updatedWps.changes || 0) > 0 || (updatedUsers.changes || 0) > 0) {
      db.prepare(`DELETE FROM site_config WHERE key = 'sitemap_cache'`).run();
      console.log(`[DB Migration] Updated ${updatedWps.changes} wallpaper uploader names to Bricktop.`);
    }
  } catch (err) {
    console.warn("[DB Migration] Notice on Bricktop uploader migration:", err);
  }
  try {
    const u1 = db.prepare(`
        UPDATE wallpapers
        SET url = REPLACE(REPLACE(REPLACE(url, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club'),
            thumbnail = REPLACE(REPLACE(REPLACE(thumbnail, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club')
        WHERE url LIKE 'http://%mydesktop.club%' OR url LIKE 'https://www.mydesktop.club%'
           OR thumbnail LIKE 'http://%mydesktop.club%' OR thumbnail LIKE 'https://www.mydesktop.club%'
      `).run();
    const u2 = db.prepare(`
        UPDATE users
        SET avatar = REPLACE(REPLACE(REPLACE(avatar, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club')
        WHERE avatar LIKE 'http://%mydesktop.club%' OR avatar LIKE 'https://www.mydesktop.club%'
      `).run();
    const u3 = db.prepare(`
        UPDATE forum_threads
        SET content = REPLACE(REPLACE(REPLACE(content, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club'),
            images_json = REPLACE(REPLACE(REPLACE(images_json, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club')
        WHERE content LIKE '%http://%mydesktop.club%' OR content LIKE '%https://www.mydesktop.club%'
           OR images_json LIKE '%http://%mydesktop.club%' OR images_json LIKE '%https://www.mydesktop.club%'
      `).run();
    const u4 = db.prepare(`
        UPDATE forum_posts
        SET content = REPLACE(REPLACE(REPLACE(content, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club'),
            images_json = REPLACE(REPLACE(REPLACE(images_json, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club')
        WHERE content LIKE '%http://%mydesktop.club%' OR content LIKE '%https://www.mydesktop.club%'
           OR images_json LIKE '%http://%mydesktop.club%' OR images_json LIKE '%https://www.mydesktop.club%'
      `).run();
    const totalHttpsChanges = (u1.changes || 0) + (u2.changes || 0) + (u3.changes || 0) + (u4.changes || 0);
    if (totalHttpsChanges > 0) {
      db.prepare(`DELETE FROM site_config WHERE key = 'sitemap_cache'`).run();
      console.log(`[DB Migration] Upgraded ${totalHttpsChanges} database URLs to canonical https://mydesktop.club.`);
    }
  } catch (err) {
    console.warn("[DB Migration] Notice on canonical HTTPS URL migration:", err);
  }
  try {
    db.prepare(`DELETE FROM forum_posts WHERE id = 'post-apexos-support-welcome-1' OR thread_id = 'thread-apexos-support-welcome'`).run();
    db.prepare(`DELETE FROM forum_threads WHERE id = 'thread-apexos-support-welcome' OR subject_id = 'subj-apexos-support'`).run();
    db.prepare(`DELETE FROM forum_subjects WHERE id = 'subj-apexos-support'`).run();
  } catch (err) {
    console.warn("[DB Migration] Notice on Clubhouse legacy Goshawk section cleanup:", err);
  }
  try {
    const dedicatedEmail = (process.env.MYDESKTOP_ADMIN_EMAIL || "").trim();
    const dedicatedPass = (process.env.MYDESKTOP_ADMIN_PASSWORD || "").trim();
    const dedicatedName = (process.env.MYDESKTOP_ADMIN_NAME || "Bricktop").trim().slice(0, 40) || "Bricktop";
    const existingAdminCount = Number(
      db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'").get()?.cnt || 0
    );
    const useFallback = !dedicatedEmail && existingAdminCount === 0;
    const envEmail = dedicatedEmail || (useFallback ? (process.env.GOSHAWK_ADMIN_EMAIL || "").trim() : "");
    const envPass = dedicatedPass || (useFallback ? (process.env.GOSHAWK_ADMIN_PASSWORD || "").trim() : "");
    const envName = dedicatedEmail ? dedicatedName : (process.env.GOSHAWK_ADMIN_NAME || "Bricktop").trim().slice(0, 40) || "Bricktop";
    if (envEmail && envPass.length >= 6) {
      const canonical = envEmail.toLowerCase();
      const target = db.prepare("SELECT id, name, email, role, password_hash, email_verified, age_verified FROM users WHERE LOWER(email) = LOWER(?)").get(envEmail) || db.prepare("SELECT id, name, email, role, password_hash, email_verified, age_verified FROM users WHERE id = 'usr-admin-rtuckwell'").get();
      if (target) {
        const passwordMatches = target.password_hash ? bcrypt.compareSync(envPass, String(target.password_hash)) : false;
        const nextHash = passwordMatches ? target.password_hash : bcrypt.hashSync(envPass, 10);
        if (target.email !== envEmail || target.role !== "admin" || Number(target.email_verified) !== 1 || Number(target.age_verified) !== 1 || !passwordMatches) {
          db.prepare(`
            UPDATE users
            SET name = COALESCE(NULLIF(TRIM(name), ''), ?),
                email = ?,
                canonical_email = ?,
                password_hash = ?,
                role = 'admin',
                email_verified = 1,
                age_verified = 1
            WHERE id = ?
          `).run(envName, envEmail, canonical, nextHash, target.id);
        }
      } else {
        const hash = bcrypt.hashSync(envPass, 10);
        db.prepare(`
          INSERT INTO users (id, name, email, canonical_email, password_hash, role, avatar, bio, age_verified, email_verified, created_at, ai_credits)
          VALUES ('usr-admin-rtuckwell', ?, ?, ?, ?, 'admin', ?, 'Site Owner & Administrator', 1, 1, ?, 9999)
        `).run(
          envName,
          envEmail,
          canonical,
          hash,
          "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
          (/* @__PURE__ */ new Date()).toISOString()
        );
      }
    }
    const adminRow = db.prepare("SELECT email FROM users WHERE role = 'admin' LIMIT 1").get();
    if (adminRow?.email) {
      const instRow = db.prepare("SELECT is_installed FROM installer_status WHERE id = 1").get();
      if (!instRow || instRow.is_installed !== 1) {
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        db.prepare(`
          INSERT INTO installer_status (id, is_installed, installed_at, db_type, admin_email)
          VALUES (1, 1, ?, 'sqlite', ?)
          ON CONFLICT(id) DO UPDATE SET
            is_installed = 1,
            installed_at = COALESCE(installer_status.installed_at, excluded.installed_at),
            db_type = COALESCE(installer_status.db_type, excluded.db_type),
            admin_email = excluded.admin_email
        `).run(nowIso, adminRow.email);
        try {
          if (!fs.existsSync(lockPath)) {
            fs.writeFileSync(
              lockPath,
              JSON.stringify(
                {
                  installedAt: nowIso,
                  adminEmail: adminRow.email,
                  dbType: "sqlite",
                  version: TARGET_APP_VERSION
                },
                null,
                2
              ),
              "utf-8"
            );
          }
        } catch {
        }
      }
    }
  } catch (err) {
    console.warn("[DB Migration] Notice on env-based admin bootstrap:", err);
  }
}

// server/storage.ts
import fs2 from "fs";
import path2 from "path";
import { fileURLToPath as fileURLToPath2 } from "url";
import { execFile } from "child_process";
import { promisify } from "util";
var execFileAsync = promisify(execFile);
var __filename2 = fileURLToPath2(import.meta.url);
var __dirname2 = path2.dirname(__filename2);
var rootDir2 = process.env.APP_ROOT ? path2.resolve(process.env.APP_ROOT) : fs2.existsSync(path2.resolve(process.cwd(), "uploads")) || fs2.existsSync(path2.resolve(process.cwd(), "package.json")) ? process.cwd() : path2.resolve(__dirname2, "..");
var uploadsDir = path2.resolve(rootDir2, "uploads");
var wallpapersDir = path2.resolve(uploadsDir, "wallpapers");
var thumbnailsDir = path2.resolve(uploadsDir, "thumbnails");
function ensureUploadDirs() {
  try {
    if (!fs2.existsSync(uploadsDir)) fs2.mkdirSync(uploadsDir, { recursive: true, mode: 493 });
    if (!fs2.existsSync(wallpapersDir)) fs2.mkdirSync(wallpapersDir, { recursive: true, mode: 493 });
    if (!fs2.existsSync(thumbnailsDir)) fs2.mkdirSync(thumbnailsDir, { recursive: true, mode: 493 });
  } catch (err) {
    console.warn("[Storage] Warning ensuring upload directories:", err);
  }
}
ensureUploadDirs();

// scripts/install.ts
import bcrypt2 from "bcryptjs";
import readline from "readline";
var rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});
var question = (query) => new Promise((resolve) => rl.question(query, resolve));
async function runCliInstaller() {
  console.log("\n======================================================");
  console.log("   mydesktop.club Standalone CLI Installer");
  console.log("   Independent of Google Infrastructure / Cloud Run");
  console.log("======================================================\n");
  if (isInstalled()) {
    const ans = await question("Platform is already installed. Do you want to re-run setup? (y/N): ");
    if (ans.toLowerCase() !== "y") {
      console.log("Setup aborted. Existing installation preserved.");
      rl.close();
      process.exit(0);
    }
  }
  ensureUploadDirs();
  const db = getDB();
  console.log("1. Database: SQLite engine initialized at ./data/mydesktop.db (WAL mode)");
  const adminEmail = await question("Enter Administrator Email [rtuckwell@gmail.com]: ") || "rtuckwell@gmail.com";
  const adminUsername = await question("Enter Administrator Username [Administrator]: ") || "Administrator";
  let adminPassword = await question("Enter Administrator Password (min 6 chars) [admin1234]: ");
  if (!adminPassword || adminPassword.length < 6) {
    adminPassword = "admin1234";
    console.log("Using default temporary password: admin1234 (please change upon login)");
  }
  console.log("\nCreating Administrator account...");
  const salt = await bcrypt2.genSalt(10);
  const passwordHash = await bcrypt2.hash(adminPassword, salt);
  const adminId = "usr-admin-" + Date.now();
  db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, avatar, bio, created_at)
    VALUES (?, ?, ?, ?, 'admin', ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET
      name = excluded.name,
      password_hash = excluded.password_hash,
      role = 'admin'
  `).run(
    adminId,
    adminUsername,
    adminEmail,
    passwordHash,
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
    "System Administrator",
    (/* @__PURE__ */ new Date()).toISOString()
  );
  setInstalled(true, adminEmail, "sqlite");
  console.log("\n======================================================");
  console.log("   INSTALLATION COMPLETE!");
  console.log("   Installed lockfile written to: ./data/installed.lock");
  console.log(`   Admin Login: ${adminEmail}`);
  console.log("   Start dev server: npm run dev");
  console.log("   Start production server: npm run build && npm start");
  console.log("======================================================\n");
  rl.close();
  process.exit(0);
}
runCliInstaller().catch((err) => {
  console.error("Installation failed:", err);
  process.exit(1);
});
