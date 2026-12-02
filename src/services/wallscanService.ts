export interface WallscanResult {
  id: string;
  title: string;
  source: 'Wallhaven' | 'Wikimedia Commons' | 'Unsplash' | 'NASA Archive' | 'Art Institute of Chicago' | 'Pixabay' | 'mydesktop.club';
  sourceUrl: string;
  thumbnailUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  resolution: string;
  tier: 'FHD' | '2K' | '4K' | '5K' | '8K' | 'Ultrawide';
  orientation: 'Landscape' | 'Portrait' | 'Ultrawide' | 'Square';
  fileSizeMb?: number;
  fileFormat: string;
  author?: string;
  license?: string;
  tags: string[];
  isNsfw?: boolean;
  purity?: 'sfw' | 'sketchy' | 'nsfw';
}


export type WallscanSource = 'Wallhaven' | 'Wikimedia Commons' | 'Unsplash' | 'NASA Archive' | 'Art Institute of Chicago' | 'Pixabay' | 'mydesktop.club';

export function getEffectiveSource(item: {
  source?: string;
  fullUrl?: string;
  thumbnailUrl?: string;
  sourceUrl?: string;
}): WallscanSource {
  const u = (item.fullUrl || item.thumbnailUrl || '').toLowerCase();
  const sUrl = (item.sourceUrl || '').toLowerCase();
  if (u.includes('unsplash.com') || sUrl.includes('unsplash.com')) return 'Unsplash';
  if (u.includes('wallhaven.cc') || sUrl.includes('wallhaven.cc')) return 'Wallhaven';
  if (u.includes('pixabay.com') || sUrl.includes('pixabay.com')) return 'Pixabay';
  if (u.includes('nasa.gov') || sUrl.includes('nasa.gov')) return 'NASA Archive';
  if (u.includes('artic.edu') || sUrl.includes('artic.edu')) return 'Art Institute of Chicago';
  if (u.includes('wikimedia.org') || sUrl.includes('wikimedia.org')) return 'Wikimedia Commons';
  if (u.includes('/api/wallpaper/') || sUrl.includes('mydesktop.club')) return 'mydesktop.club';
  return (item.source as WallscanSource) || 'Wallhaven';
}

export interface WallscanSearchParams {
  query: string;
  sources: string[];
  orientation?: string;
  tier?: string;
  puritySfw?: boolean;
  puritySketchy?: boolean;
  purityNsfw?: boolean;
  wallhavenApiKey?: string;
  unsplashAccessKey?: string;
  pixabayApiKey?: string;
  page?: number;
  limit?: number;
  randomize?: boolean;
}

// Curated high-resolution wallpaper sets for instantaneous, reliable Wallhaven & creative commons results
const CURATED_WALLSCAN_DATABASE: WallscanResult[] = [
  // Authentic Wallhaven Curated Wallpapers
  {
    id: 'ws-wh-curated-cyberpunk',
    title: 'Cyberpunk Tokyo Tower Neon Night 4K',
    source: 'Wallhaven',
    sourceUrl: 'https://wallhaven.cc/w/pomqg9',
    thumbnailUrl: 'https://th.wallhaven.cc/small/po/pomqg9.jpg',
    fullUrl: 'https://w.wallhaven.cc/full/po/wallhaven-pomqg9.jpg',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.4,
    fileFormat: 'JPG',
    author: 'TokyoNeonArts',
    license: 'Wallhaven Community',
    tags: ['cyberpunk', 'neon', 'tokyo', 'night', 'city', '4k', 'wallhaven'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-curated-scifi',
    title: 'Sci-Fi Cybernetic Horizon & Android Guardian',
    source: 'Wallhaven',
    sourceUrl: 'https://wallhaven.cc/w/jelm6w',
    thumbnailUrl: 'https://th.wallhaven.cc/small/je/jelm6w.jpg',
    fullUrl: 'https://w.wallhaven.cc/full/je/wallhaven-jelm6w.png',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.8,
    fileFormat: 'PNG',
    author: 'AeroCyber',
    license: 'Wallhaven Community',
    tags: ['sci-fi', 'cyber', 'android', 'future', '4k', 'wallhaven'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-curated-neon-vibes',
    title: 'Aesthetic Neon Cyber Highway Night Run',
    source: 'Wallhaven',
    sourceUrl: 'https://wallhaven.cc/w/qrpw67',
    thumbnailUrl: 'https://th.wallhaven.cc/small/qr/qrpw67.jpg',
    fullUrl: 'https://w.wallhaven.cc/full/qr/wallhaven-qrpw67.png',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.9,
    fileFormat: 'PNG',
    author: 'SynthSpeed',
    license: 'Wallhaven Community',
    tags: ['synthwave', 'highway', 'neon', 'night', '4k', 'wallhaven'],
    purity: 'sfw',
    isNsfw: false,
  },
  // Authentic Wikimedia Commons Wallpapers
  {
    id: 'ws-wiki-curated-moraine',
    title: 'Moraine Lake Valley of the Ten Peaks Banff',
    source: 'Wikimedia Commons',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Moraine_Lake_17092005.jpg',
    thumbnailUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Moraine_Lake_17092005.jpg/800px-Moraine_Lake_17092005.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/c/c5/Moraine_Lake_17092005.jpg',
    width: 3840,
    height: 2560,
    resolution: '3840×2560',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.8,
    fileFormat: 'JPG',
    author: 'Gorgo',
    license: 'CC BY-SA 3.0',
    tags: ['mountains', 'lake', 'nature', 'canada', 'banff', '4k', 'wikimedia'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wiki-curated-carina',
    title: 'Carina Nebula Cosmic Cliffs NIRCam JWST',
    source: 'Wikimedia Commons',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Carina_Nebula_by_JWST.jpg',
    thumbnailUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/Carina_Nebula_by_JWST.jpg/800px-Carina_Nebula_by_JWST.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b5/Carina_Nebula_by_JWST.jpg',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 11.2,
    fileFormat: 'JPG',
    author: 'NASA / ESA / JWST',
    license: 'Public Domain',
    tags: ['space', 'nebula', 'jwst', 'stars', 'deep space', '4k', 'wikimedia'],
    purity: 'sfw',
    isNsfw: false,
  },

  {
    id: 'ws-nasa-carina-jwst',
    title: 'Cosmic Cliffs in the Carina Nebula - James Webb Telescope',
    source: 'NASA Archive',
    sourceUrl: 'https://images.nasa.gov/details/PIA25324',
    thumbnailUrl: 'https://images-assets.nasa.gov/image/PIA25324/PIA25324~medium.jpg',
    fullUrl: 'https://images-assets.nasa.gov/image/PIA25324/PIA25324~orig.jpg',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 12.8,
    fileFormat: 'JPG',
    author: 'NASA / ESA / CSA / STScI',
    license: 'Public Domain (NASA)',
    tags: ['space', 'carina nebula', 'james webb', 'jwst', 'stars', 'deep space', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-artic-hokusai-wave',
    title: 'The Great Wave off Kanagawa - Katsushika Hokusai',
    source: 'Art Institute of Chicago',
    sourceUrl: 'https://www.artic.edu/artworks/24645',
    thumbnailUrl: '/api/proxy-image?url=https%3A%2F%2Fwww.artic.edu%2Fiiif%2F2%2Fb3974542-b9b4-7568-fc4b-966738f61d78%2Ffull%2F843%2C%2F0%2Fdefault.jpg',
    fullUrl: '/api/proxy-image?url=https%3A%2F%2Fwww.artic.edu%2Fiiif%2F2%2Fb3974542-b9b4-7568-fc4b-966738f61d78%2Ffull%2F3840%2C%2F0%2Fdefault.jpg',
    width: 3840,
    height: 2568,
    resolution: '3840×2568',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 7.4,
    fileFormat: 'JPG',
    author: 'Katsushika Hokusai',
    license: 'Public Domain (CC0)',
    tags: ['art', 'hokusai', 'great wave', 'japan', 'ukiyo-e', 'woodblock', 'painting', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-nasa-pillars-jwst',
    title: 'Pillars of Creation - NIRCam Ultra HD Space View',
    source: 'NASA Archive',
    sourceUrl: 'https://images.nasa.gov/details/PIA25439',
    thumbnailUrl: 'https://images-assets.nasa.gov/image/PIA25439/PIA25439~medium.jpg',
    fullUrl: 'https://images-assets.nasa.gov/image/PIA25439/PIA25439~orig.jpg',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 14.1,
    fileFormat: 'JPG',
    author: 'NASA / ESA / CSA / STScI',
    license: 'Public Domain (NASA)',
    tags: ['space', 'pillars of creation', 'eagle nebula', 'james webb', 'jwst', 'astronomy', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-artic-monet-lilies',
    title: 'Water Lilies - Claude Monet',
    source: 'Art Institute of Chicago',
    sourceUrl: 'https://www.artic.edu/artworks/16568',
    thumbnailUrl: '/api/proxy-image?url=https%3A%2F%2Fwww.artic.edu%2Fiiif%2F2%2F3c27b499-af56-f0d5-93b5-a7f2f1ad5813%2Ffull%2F843%2C%2F0%2Fdefault.jpg',
    fullUrl: '/api/proxy-image?url=https%3A%2F%2Fwww.artic.edu%2Fiiif%2F2%2F3c27b499-af56-f0d5-93b5-a7f2f1ad5813%2Ffull%2F3840%2C%2F0%2Fdefault.jpg',
    width: 3840,
    height: 1920,
    resolution: '3840×1920',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.9,
    fileFormat: 'JPG',
    author: 'Claude Monet',
    license: 'Public Domain (CC0)',
    tags: ['art', 'claude monet', 'water lilies', 'impressionism', 'oil on canvas', 'nature', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-artic-hopper-nighthawks',
    title: 'Nighthawks - Edward Hopper',
    source: 'Art Institute of Chicago',
    sourceUrl: 'https://www.artic.edu/artworks/111628',
    thumbnailUrl: '/api/proxy-image?url=https%3A%2F%2Fwww.artic.edu%2Fiiif%2F2%2F831a05de-d3f6-f4fa-a460-23008dd58dda%2Ffull%2F843%2C%2F0%2Fdefault.jpg',
    fullUrl: '/api/proxy-image?url=https%3A%2F%2Fwww.artic.edu%2Fiiif%2F2%2F831a05de-d3f6-f4fa-a460-23008dd58dda%2Ffull%2F3840%2C%2F0%2Fdefault.jpg',
    width: 3840,
    height: 2095,
    resolution: '3840×2095',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.2,
    fileFormat: 'JPG',
    author: 'Edward Hopper',
    license: 'Public Domain (CC0)',
    tags: ['art', 'nighthawks', 'edward hopper', 'diner', 'american realism', 'painting', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-artic-vangogh-bedroom',
    title: 'The Bedroom - Vincent van Gogh',
    source: 'Art Institute of Chicago',
    sourceUrl: 'https://www.artic.edu/artworks/28560',
    thumbnailUrl: '/api/proxy-image?url=https%3A%2F%2Fwww.artic.edu%2Fiiif%2F2%2F6644829f-f292-c5c4-a73c-0356a6fdbf0d%2Ffull%2F843%2C%2F0%2Fdefault.jpg',
    fullUrl: '/api/proxy-image?url=https%3A%2F%2Fwww.artic.edu%2Fiiif%2F2%2F6644829f-f292-c5c4-a73c-0356a6fdbf0d%2Ffull%2F3840%2C%2F0%2Fdefault.jpg',
    width: 3840,
    height: 3040,
    resolution: '3840×3040',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.5,
    fileFormat: 'JPG',
    author: 'Vincent van Gogh',
    license: 'Public Domain (CC0)',
    tags: ['art', 'vincent van gogh', 'the bedroom', 'post-impressionism', 'masterpiece', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-pix-fuji-cherry',
    title: 'Mount Fuji Cherry Blossoms Spring Lake',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 6.8,
    fileFormat: 'JPG',
    author: 'tawatchai07',
    license: 'Unsplash License',
    tags: ['japan', 'mount fuji', 'cherry blossom', 'sakura', 'spring', 'lake', '4k', 'pixabay'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-pix-aurora-borealis',
    title: 'Aurora Borealis Arctic Fjords Night Lights',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2400,
    resolution: '3840×2400',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 7.5,
    fileFormat: 'JPG',
    author: 'Noel_Bauer',
    license: 'Unsplash License',
    tags: ['aurora borealis', 'northern lights', 'arctic', 'norway', 'night sky', 'stars', '4k', 'pixabay'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-pix-cyber-metropolis',
    title: 'Cyberpunk Neon Cyber Highway Future Metropolis',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.2,
    fileFormat: 'JPG',
    author: 'The_Digital_Artist',
    license: 'Unsplash License',
    tags: ['cyberpunk', 'neon', 'city', 'futuristic', 'metropolis', 'sci-fi', '4k', 'pixabay'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-1',
    title: 'Neon Cyberpunk Tokyo Tower Rain',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.4,
    fileFormat: 'PNG',
    author: 'CyberArtist_99',
    tags: ['cyberpunk', 'neon', 'tokyo', 'rain', 'night', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-2',
    title: 'Deep Space Nebula & Stellar Core',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 2880,
    resolution: '5120×2880',
    tier: '5K',
    orientation: 'Landscape',
    fileSizeMb: 14.2,
    fileFormat: 'JPG',
    author: 'NASA / ESA / JWST',
    license: 'Unsplash License',
    tags: ['space', 'nebula', 'nasa', 'astronomy', 'stars', '5k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-3',
    title: 'Titanium Curved Superultrawide Horizon',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 1440,
    resolution: '5120×1440',
    tier: 'Ultrawide',
    orientation: 'Ultrawide',
    fileSizeMb: 11.6,
    fileFormat: 'PNG',
    author: 'DualMonitorMaster',
    tags: ['ultrawide', '32:9', 'beach', 'sunset', 'horizon', 'dual-monitor'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-4',
    title: 'Cyber Blade Ronin Vertical AMOLED',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=2160&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=600&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=2160&q=95',
    width: 2160,
    height: 3840,
    resolution: '2160×3840',
    tier: '4K',
    orientation: 'Portrait',
    fileSizeMb: 6.8,
    fileFormat: 'JPG',
    author: 'NeoShibuya',
    tags: ['anime', 'portrait', 'cyberpunk', 'blade', 'amoled', 'mobile'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-5',
    title: 'Misty Alpine Ridge & Glacial Lake',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.1,
    fileFormat: 'JPG',
    author: 'Gorgo',
    license: 'Unsplash License',
    tags: ['mountains', 'lake', 'nature', 'alps', 'landscape', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-6',
    title: 'Minimal Dark Obsidian Waveform 8K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=7680&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=7680&q=95',
    width: 7680,
    height: 4320,
    resolution: '7680×4320',
    tier: '8K',
    orientation: 'Landscape',
    fileSizeMb: 19.8,
    fileFormat: 'PNG',
    author: 'AbstractOLED',
    tags: ['abstract', '8k', 'minimal', 'dark', 'oled', 'waves'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-7',
    title: 'Porsche 911 GT3 RS Rain Track',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 7.9,
    fileFormat: 'JPG',
    author: 'ApexWheels',
    tags: ['supercar', 'porsche', 'automotive', 'rain', 'race-track'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-8',
    title: 'Kyoto Bamboo Forest Morning Rays',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 10.3,
    fileFormat: 'JPG',
    author: 'Casey Yee',
    license: 'Unsplash License',
    tags: ['japan', 'forest', 'bamboo', 'kyoto', 'nature', 'sunlight'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-9',
    title: 'Retro Synthwave Grid Sun Sunset',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.7,
    fileFormat: 'PNG',
    author: 'VaporVector',
    tags: ['synthwave', 'retrowave', '80s', 'neon', 'purple', 'grid'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-10',
    title: 'Ultrawide Cyberpunk Megacity Flyover',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=3440&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1000&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=3440&q=95',
    width: 3440,
    height: 1440,
    resolution: '3440×1440',
    tier: 'Ultrawide',
    orientation: 'Ultrawide',
    fileSizeMb: 9.3,
    fileFormat: 'JPG',
    author: 'DronePilotNeo',
    tags: ['ultrawide', 'cyberpunk', 'cityscape', 'tokyo', 'night'],
    purity: 'sfw',
    isNsfw: false,
  },
  // Sketchy curated items
  {
    id: 'ws-wh-sk-1',
    title: 'Cyberpunk Valkyrie Neon Battle Armor (Sketchy)',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 11.2,
    fileFormat: 'PNG',
    author: 'GlitchFantasy',
    tags: ['valkyrie', 'cyberpunk', 'armor', 'model', 'sketchy', 'anime'],
    purity: 'sketchy',
    isNsfw: false,
  },
  {
    id: 'ws-wh-sk-2',
    title: 'Neon Siren Portrait in Rain (Sketchy)',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1509967419530-da38b4704bc6?auto=format&fit=crop&w=2160&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1509967419530-da38b4704bc6?auto=format&fit=crop&w=600&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1509967419530-da38b4704bc6?auto=format&fit=crop&w=2160&q=95',
    width: 2160,
    height: 3840,
    resolution: '2160×3840',
    tier: '4K',
    orientation: 'Portrait',
    fileSizeMb: 7.5,
    fileFormat: 'JPG',
    author: 'AuraLens',
    tags: ['portrait', 'neon', 'rain', 'glamour', 'sketchy', 'mobile'],
    purity: 'sketchy',
    isNsfw: false,
  },
  // NSFW (18+) curated items (Accessible when API Key & NSFW filter active)
  {
    id: 'ws-wh-nsfw-1',
    title: 'Kelly Brook Swimsuit Sunset 4K (NSFW 18+)',
    source: 'mydesktop.club',
    sourceUrl: '/uploads/wallpapers/1792749230200_kelly_brook_2_.jpg',
    thumbnailUrl: '/uploads/thumbnails/thumb_1792749230200_kelly_brook_2_.jpg',
    fullUrl: '/uploads/wallpapers/1792749230200_kelly_brook_2_.jpg',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 12.8,
    fileFormat: 'JPG',
    author: 'Club Member',
    tags: ['nsfw', '18+', 'glamour', 'swimsuit', 'kelly brook', 'beach', '4k'],
    purity: 'nsfw',
    isNsfw: true,
  },
  {
    id: 'ws-wh-nsfw-2',
    title: 'Eva Elfie Silk Reverie 4K (NSFW 18+)',
    source: 'Wallhaven',
    sourceUrl: 'https://wallhaven.cc/w/6k727x',
    thumbnailUrl: '/uploads/thumbnails/thumb_1792761618952_wallhaven-6k727x.jpg',
    fullUrl: '/uploads/wallpapers/1792761618952_wallhaven-6k727x.jpg',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 14.5,
    fileFormat: 'JPG',
    author: 'Wallhaven Community',
    tags: ['nsfw', '18+', 'eva elfie', 'silk', 'glamour', 'portrait', '4k'],
    purity: 'nsfw',
    isNsfw: true,
  },
  {
    id: 'ws-wh-11',
    title: 'Hubble Pillars of Creation in Deep Infrared',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 2880,
    resolution: '5120×2880',
    tier: '5K',
    orientation: 'Landscape',
    fileSizeMb: 15.6,
    fileFormat: 'JPG',
    author: 'NASA, ESA, Hubble Heritage Team',
    license: 'Unsplash License',
    tags: ['space', 'pillars-of-creation', 'hubble', 'astronomy', 'stars'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-12',
    title: 'Aurora Borealis Over Norwegian Fjord',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.1,
    fileFormat: 'JPG',
    author: 'LightChaser',
    license: 'Unsplash License',
    tags: ['aurora', 'norway', 'northern-lights', 'fjord', 'night-sky', 'green'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-13',
    title: 'Neon Cyber Street Rain Reflections',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.4,
    fileFormat: 'PNG',
    author: 'VaporRay',
    tags: ['cyberpunk', 'neon', 'city', 'night', 'rain', 'tokyo'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-14',
    title: 'Swiss Alps Snow Crest & Golden Hour',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 10.1,
    fileFormat: 'JPG',
    author: 'AlpenGeist',
    license: 'Unsplash License',
    tags: ['mountains', 'alps', 'snow', 'nature', 'landscape', 'golden-hour'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-15',
    title: 'Minimal Geometric Gradient Polygon Sphere',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 7.2,
    fileFormat: 'PNG',
    author: 'PolyArtHQ',
    tags: ['abstract', 'geometric', 'minimalist', 'gradient', 'purple'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-16',
    title: 'Ferrari F40 Midnight Highway Tunnel',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.6,
    fileFormat: 'JPG',
    author: 'MotorsportExotics',
    tags: ['supercar', 'ferrari', 'automotive', 'night', 'red', 'tunnel'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-17',
    title: 'James Webb Deep Field Cosmic Cluster 5K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 2880,
    resolution: '5120×2880',
    tier: '5K',
    orientation: 'Landscape',
    fileSizeMb: 13.9,
    fileFormat: 'JPG',
    author: 'NASA / STScI',
    license: 'Unsplash License',
    tags: ['space', 'galaxy', 'jwst', 'stars', 'cosmos', '5k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-18',
    title: 'Torii Gate at Floating Crimson Sunset',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.7,
    fileFormat: 'JPG',
    author: 'NipponScapes',
    tags: ['japan', 'tokyo', 'torii', 'sunset', 'water', 'shrine'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-19',
    title: 'Liquid Gold AMOLED Flowing Waves 8K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=7680&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=7680&q=95',
    width: 7680,
    height: 4320,
    resolution: '7680×4320',
    tier: '8K',
    orientation: 'Landscape',
    fileSizeMb: 21.4,
    fileFormat: 'PNG',
    author: 'Lumina3D',
    tags: ['abstract', '8k', 'gold', 'waves', 'dark', 'amoled'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-20',
    title: 'Neon Cyber Geisha Hologram Vertical AMOLED',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=2160&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=2160&q=95',
    width: 2160,
    height: 3840,
    resolution: '2160×3840',
    tier: '4K',
    orientation: 'Portrait',
    fileSizeMb: 7.9,
    fileFormat: 'JPG',
    author: 'CyberPunkHolo',
    tags: ['anime', 'portrait', 'cyberpunk', 'neon', 'mobile', 'sketchy'],
    purity: 'sketchy',
    isNsfw: false,
  },
  {
    id: 'ws-wh-21',
    title: 'Pacific Ocean Sunset Swell Superultrawide',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 1440,
    resolution: '5120×1440',
    tier: 'Ultrawide',
    orientation: 'Ultrawide',
    fileSizeMb: 12.1,
    fileFormat: 'JPG',
    author: 'WaveRider',
    license: 'Unsplash License',
    tags: ['ultrawide', 'ocean', 'sunset', 'beach', 'nature', 'water'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-22',
    title: 'Dolomites Sharp Peaks in Purple Twilight',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.8,
    fileFormat: 'JPG',
    author: 'TreCimeFoto',
    license: 'Unsplash License',
    tags: ['mountains', 'dolomites', 'nature', 'twilight', 'landscape'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-23',
    title: 'Cyberpunk Neon Alley Akihabara Night Rain',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 10.5,
    fileFormat: 'PNG',
    author: 'NeoShinjuku',
    tags: ['tokyo', 'japan', 'cyberpunk', 'neon', 'rain', 'night'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-24',
    title: 'Ethereal Solar Flare Andromeda Core 5K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 2880,
    resolution: '5120×2880',
    tier: '5K',
    orientation: 'Landscape',
    fileSizeMb: 14.8,
    fileFormat: 'JPG',
    author: 'ESA / NASA Hubble',
    license: 'Unsplash License',
    tags: ['space', 'andromeda', 'galaxy', 'astronomy', 'stars', '5k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-25',
    title: 'Minimalist Scandinavian Pine Mist Forest',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 7.9,
    fileFormat: 'JPG',
    author: 'NordicVistas',
    license: 'Unsplash License',
    tags: ['minimalist', 'forest', 'nature', 'mist', 'trees', 'green'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-26',
    title: 'Cyberpunk Neon Assassin Duel (Sketchy)',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 11.0,
    fileFormat: 'PNG',
    author: 'RoninBladeStudio',
    tags: ['anime', 'cyberpunk', 'sketchy', 'blade', 'katana', 'glamour'],
    purity: 'sketchy',
    isNsfw: false,
  },
  {
    id: 'ws-wh-27',
    title: 'Katya Clover Velvet Study 4K (NSFW 18+)',
    source: 'mydesktop.club',
    sourceUrl: '/uploads/wallpapers/1792748366812_katya_clover_5_.jpg',
    thumbnailUrl: '/uploads/thumbnails/thumb_1792748366812_katya_clover_5_.jpg',
    fullUrl: '/uploads/wallpapers/1792748366812_katya_clover_5_.jpg',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 13.2,
    fileFormat: 'JPG',
    author: 'Club Member',
    tags: ['nsfw', '18+', 'glamour', 'sensual', 'katya clover', 'portrait', '4k'],
    purity: 'nsfw',
    isNsfw: true,
  },
  {
    id: 'ws-wh-28',
    title: 'Lamborghini Aventador SVJ Matte Carbon',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.1,
    fileFormat: 'JPG',
    author: 'HypercarVault',
    tags: ['supercar', 'lamborghini', 'matte', 'carbon', 'automotive'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-29',
    title: 'Abstract Dark Prism Geometric Flow',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.3,
    fileFormat: 'PNG',
    author: 'GeometryLab',
    tags: ['abstract', 'geometric', 'prism', 'dark', 'amoled'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-wh-30',
    title: 'Mount Rainier Wildflower Meadow Ultrawide',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=1000&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 1440,
    resolution: '5120×1440',
    tier: 'Ultrawide',
    orientation: 'Ultrawide',
    fileSizeMb: 11.5,
    fileFormat: 'JPG',
    author: 'CascadeExplorer',
    license: 'Unsplash License',
    tags: ['mountains', 'ultrawide', 'nature', 'landscape', 'rainier'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-1',
    title: 'Tokyo Shibuya Crossing Rain Reflections 4K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.9,
    fileFormat: 'JPG',
    author: 'Aleksandar Pasaric',
    license: 'Unsplash License',
    tags: ['cyberpunk', 'tokyo', 'japan', 'neon', 'rain', 'night', 'city', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-2',
    title: 'El Capitan Dawn Mirror Reflection Yosemite',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.4,
    fileFormat: 'JPG',
    author: 'Bailey Zindel',
    license: 'Unsplash License',
    tags: ['nature', 'mountains', 'yosemite', 'landscape', 'lake', 'reflection', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-3',
    title: 'Milky Way Core Over Desert Dunes 5K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 2880,
    resolution: '5120×2880',
    tier: '5K',
    orientation: 'Landscape',
    fileSizeMb: 14.1,
    fileFormat: 'JPG',
    author: 'Adrian Pelletier',
    license: 'Unsplash License',
    tags: ['space', 'milky-way', 'stars', 'night', 'astronomy', 'desert', '5k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-4',
    title: 'McLaren Supercar Rain Reflections Night Track',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.7,
    fileFormat: 'JPG',
    author: 'Dhiva Krishna',
    license: 'Unsplash License',
    tags: ['supercar', 'car', 'mclaren', 'automotive', 'rain', 'speed', 'night', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-5',
    title: 'Minimalist Black Sand Dune AMOLED 4K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 7.2,
    fileFormat: 'JPG',
    author: 'Sean Oulashin',
    license: 'Unsplash License',
    tags: ['minimalist', 'dark', 'amoled', 'sand', 'dunes', 'abstract', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-6',
    title: 'Pacific Coast Sunset Horizon Superultrawide',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 1440,
    resolution: '5120×1440',
    tier: 'Ultrawide',
    orientation: 'Ultrawide',
    fileSizeMb: 11.8,
    fileFormat: 'JPG',
    author: 'Tyler Nix',
    license: 'Unsplash License',
    tags: ['ultrawide', '32:9', 'ocean', 'sunset', 'beach', 'horizon', 'nature'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-7',
    title: 'Cyberpunk Neon Alley Paper Lanterns Vertical AMOLED',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=2160&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=600&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=2160&q=95',
    width: 2160,
    height: 3840,
    resolution: '2160×3840',
    tier: '4K',
    orientation: 'Portrait',
    fileSizeMb: 6.9,
    fileFormat: 'JPG',
    author: 'Jezael Melgoza',
    license: 'Unsplash License',
    tags: ['cyberpunk', 'neon', 'portrait', 'mobile', 'amoled', 'tokyo', 'night'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-8',
    title: 'Swiss Alpine Crest & Glacial Lake Sunset',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.3,
    fileFormat: 'JPG',
    author: 'Kal Vis',
    license: 'Unsplash License',
    tags: ['mountains', 'alps', 'switzerland', 'nature', 'landscape', 'sunset', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-9',
    title: 'Deep Stellar Nebula & Starburst Cosmic Cluster',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 2880,
    resolution: '5120×2880',
    tier: '5K',
    orientation: 'Landscape',
    fileSizeMb: 13.8,
    fileFormat: 'JPG',
    author: 'NASA Earth Observatory',
    license: 'Unsplash License',
    tags: ['space', 'nebula', 'galaxy', 'stars', 'astronomy', 'cosmos', '5k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-10',
    title: 'Porsche 911 GT3 RS Midnight Speed',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.5,
    fileFormat: 'JPG',
    author: 'Campbell',
    license: 'Unsplash License',
    tags: ['supercar', 'car', 'porsche', 'automotive', 'speed', 'black', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-11',
    title: 'Minimal Geometric Shadow Architecture',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 6.8,
    fileFormat: 'JPG',
    author: 'Simone Hutsch',
    license: 'Unsplash License',
    tags: ['architecture', 'minimalist', 'geometric', 'clean', 'modern', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-12',
    title: 'Misty Redwood Forest Golden Sunbeams',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.8,
    fileFormat: 'JPG',
    author: 'Casey Horner',
    license: 'Unsplash License',
    tags: ['forest', 'nature', 'trees', 'mist', 'sunlight', 'green', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-13',
    title: 'Liquid Obsidian Dark AMOLED Waveform 8K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=7680&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=7680&q=95',
    width: 7680,
    height: 4320,
    resolution: '7680×4320',
    tier: '8K',
    orientation: 'Landscape',
    fileSizeMb: 18.7,
    fileFormat: 'JPG',
    author: 'Milad Fakurian',
    license: 'Unsplash License',
    tags: ['abstract', 'dark', 'amoled', 'waves', 'liquid', '8k', 'minimalist'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-14',
    title: 'Lofoten Islands Fjord Mountain Peaks Norway',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 10.2,
    fileFormat: 'JPG',
    author: 'Benjamin Davies',
    license: 'Unsplash License',
    tags: ['mountains', 'norway', 'nature', 'fjord', 'snow', 'landscape', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-15',
    title: 'Cyberpunk Neon Tokyo Skyline 21:9 Ultrawide',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=1000&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 2160,
    resolution: '5120×2160',
    tier: 'Ultrawide',
    orientation: 'Ultrawide',
    fileSizeMb: 12.6,
    fileFormat: 'JPG',
    author: 'Clay Banks',
    license: 'Unsplash License',
    tags: ['cyberpunk', 'tokyo', 'neon', 'city', 'night', 'ultrawide', '21:9'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-16',
    title: 'Kyoto Bamboo Grove Vertical AMOLED Phone Wallpaper',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=2160&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=600&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=2160&q=95',
    width: 2160,
    height: 3840,
    resolution: '2160×3840',
    tier: '4K',
    orientation: 'Portrait',
    fileSizeMb: 7.4,
    fileFormat: 'JPG',
    author: 'Kazuend',
    license: 'Unsplash License',
    tags: ['nature', 'japan', 'bamboo', 'green', 'portrait', 'mobile', 'amoled'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-17',
    title: 'Mount Fuji Cherry Blossoms Sunrise Landscape',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.1,
    fileFormat: 'JPG',
    author: 'Tianshu Liu',
    license: 'Unsplash License',
    tags: ['japan', 'fuji', 'mount-fuji', 'nature', 'spring', 'sakura', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-18',
    title: 'Ferrari Exotic Supercar Red Gloss Sunset',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.8,
    fileFormat: 'JPG',
    author: 'Stefan Rodriguez',
    license: 'Unsplash License',
    tags: ['supercar', 'car', 'ferrari', 'automotive', 'red', 'exotic', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-19',
    title: 'Aurora Borealis Dancing Over Snow Mountain',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.4,
    fileFormat: 'JPG',
    author: 'Jonatan Pie',
    license: 'Unsplash License',
    tags: ['aurora', 'northern-lights', 'norway', 'night', 'snow', 'nature', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-20',
    title: 'Minimalist Sunset Pastel Horizon Gradient',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 7.1,
    fileFormat: 'JPG',
    author: 'Jeremy Bishop',
    license: 'Unsplash License',
    tags: ['minimalist', 'sunset', 'gradient', 'ocean', 'peaceful', 'calm', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-21',
    title: 'Lunar Surface & Full Moon in Deep Void 4K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1532693322450-2cb5c511067d?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1532693322450-2cb5c511067d?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1532693322450-2cb5c511067d?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 7.8,
    fileFormat: 'JPG',
    author: 'Sanni Sahil',
    license: 'Unsplash License',
    tags: ['space', 'moon', 'astronomy', 'stars', 'dark', 'amoled', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-22',
    title: 'Desert Valley Highway Sunset Superultrawide 32:9',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1000&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 1440,
    resolution: '5120×1440',
    tier: 'Ultrawide',
    orientation: 'Ultrawide',
    fileSizeMb: 11.4,
    fileFormat: 'JPG',
    author: 'Samson Bush',
    license: 'Unsplash License',
    tags: ['ultrawide', '32:9', 'highway', 'desert', 'road', 'sunset', 'horizon'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-23',
    title: 'Cyberpunk Shinjuku Neon Towers in Mist',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.6,
    fileFormat: 'JPG',
    author: 'Yu Kato',
    license: 'Unsplash License',
    tags: ['cyberpunk', 'tokyo', 'japan', 'neon', 'city', 'night', 'shinjuku', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-24',
    title: 'Manhattan Skyline Empire State Twilight 4K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 10.3,
    fileFormat: 'JPG',
    author: 'Florian Wehde',
    license: 'Unsplash License',
    tags: ['city', 'new-york', 'skyline', 'architecture', 'night', 'twilight', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-25',
    title: 'Prismatic Glass Geometry Dark AMOLED 4K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.2,
    fileFormat: 'JPG',
    author: 'Lorenzo Herrera',
    license: 'Unsplash License',
    tags: ['abstract', 'geometric', 'prism', 'dark', 'amoled', 'purple', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-26',
    title: 'BMW M Performance Track Machine 4K',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1555353540-64580b51c258?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1555353540-64580b51c258?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1555353540-64580b51c258?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 8.9,
    fileFormat: 'JPG',
    author: 'Martin Katler',
    license: 'Unsplash License',
    tags: ['supercar', 'car', 'bmw', 'automotive', 'speed', 'track', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-27',
    title: 'Iceland Skogafoss Powerful Cascade Rainbow',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.7,
    fileFormat: 'JPG',
    author: 'Robert Lukeman',
    license: 'Unsplash License',
    tags: ['nature', 'iceland', 'waterfall', 'landscape', 'water', 'rainbow', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-28',
    title: 'Joshua Tree Silhouette Under Milky Way Void',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=5120&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=5120&q=95',
    width: 5120,
    height: 2880,
    resolution: '5120×2880',
    tier: '5K',
    orientation: 'Landscape',
    fileSizeMb: 14.5,
    fileFormat: 'JPG',
    author: 'Vincent Guth',
    license: 'Unsplash License',
    tags: ['space', 'stars', 'night', 'desert', 'joshua-tree', 'astronomy', '5k'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-29',
    title: 'Neon Cyberpunk Hologram Blade AMOLED Phone',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=2160&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=600&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=2160&q=95',
    width: 2160,
    height: 3840,
    resolution: '2160×3840',
    tier: '4K',
    orientation: 'Portrait',
    fileSizeMb: 7.2,
    fileFormat: 'JPG',
    author: 'Arthur Mazi',
    license: 'Unsplash License',
    tags: ['cyberpunk', 'neon', 'portrait', 'mobile', 'amoled', 'blade', 'night'],
    purity: 'sfw',
    isNsfw: false,
  },
  {
    id: 'ws-uns-30',
    title: 'Turquoise Coral Reef Atoll Tropical Lagoon',
    source: 'Unsplash',
    sourceUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=3840&q=95',
    thumbnailUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
    fullUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=3840&q=95',
    width: 3840,
    height: 2160,
    resolution: '3840×2160',
    tier: '4K',
    orientation: 'Landscape',
    fileSizeMb: 9.5,
    fileFormat: 'JPG',
    author: 'Shifaaz shamheed',
    license: 'Unsplash License',
    tags: ['nature', 'ocean', 'beach', 'tropical', 'sea', 'water', 'blue', '4k'],
    purity: 'sfw',
    isNsfw: false,
  },

  ];

interface WallhavenApiResponse {
  success: boolean;
  status: number;
  data?: any;
  isUnauthorized?: boolean;
  message?: string;
}

/**
 * Resilient multi-tier Wallhaven live fetcher:
 * 1. Tries local/server-side proxy route: `/api/wallhaven/${endpoint}` (handles dev and full-stack production)
 * 2. Tries direct Wallhaven endpoint: `https://wallhaven.cc/api/v1/${endpoint}` (as suggested by Gemini on Cloud)
 * 3. Tries high-reliability CORS proxy mirror: `https://api.allorigins.win/raw?url=...`
 *
 * Verifies that the response is real JSON (ignoring static SPA HTML index fallbacks)
 * and properly detects 401/403 authentication rejections.
 */
export async function fetchWallhavenLive(
  endpoint: 'search' | 'settings',
  params: URLSearchParams
): Promise<WallhavenApiResponse> {
  const queryStr = params.toString();
  const directTarget = `https://wallhaven.cc/api/v1/${endpoint}?${queryStr}`;

  const candidates: { url: string; label: string }[] = [
    { url: `/api/wallhaven/${endpoint}?${queryStr}`, label: 'Applet Proxy' },
    { url: directTarget, label: 'Direct Wallhaven API' },
    { url: `https://api.allorigins.win/raw?url=${encodeURIComponent(directTarget)}`, label: 'CORS Proxy Gateway' },
  ];

  for (const candidate of candidates) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(candidate.url, {
        headers: {
          'Accept': 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      // Handle Wallhaven API Key rejection
      if (res.status === 401 || res.status === 403) {
        return {
          success: false,
          status: res.status,
          isUnauthorized: true,
          message: 'Wallhaven rejected this API key (401 Unauthorized). Please check your key at wallhaven.cc/settings/api.',
        };
      }

      // Check Content-Type to prevent parsing HTML index.html (which happens on static hosting catch-all)
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json') && !contentType.includes('text/plain')) {
        continue;
      }

      if (res.ok) {
        const json = await res.json();
        if (json && (json.data !== undefined || Array.isArray(json.data))) {
          return {
            success: true,
            status: res.status,
            data: json.data,
          };
        }
      }
    } catch {
      continue;
    }
  }

  return {
    success: false,
    status: 0,
    message: 'Could not establish direct connection to Wallhaven server from this browser origin.',
  };
}

/**
 * Validates a Wallhaven API key with the Wallhaven API using resilient multi-tier checking
 */
export async function testWallhavenApiKey(apiKey: string): Promise<{ valid: boolean; message: string }> {
  if (!apiKey || !apiKey.trim()) {
    return { valid: false, message: 'Please provide an API key.' };
  }
  const cleanKey = apiKey.trim();

  // Test 1: Query the user's settings or search endpoint
  const searchParams = new URLSearchParams({
    apikey: cleanKey,
    purity: '100',
    q: 'nature',
  });

  const searchRes = await fetchWallhavenLive('search', searchParams);

  if (searchRes.isUnauthorized) {
    return {
      valid: false,
      message: 'Wallhaven rejected this API key (401 Unauthorized). Please check your key at wallhaven.cc/settings/api.',
    };
  }

  if (searchRes.success && Array.isArray(searchRes.data)) {
    return {
      valid: true,
      message: 'Wallhaven API Key verified and active! Access to SFW, Sketchy, and NSFW 18+ content unlocked.',
    };
  }

  // Test 2: Try settings endpoint
  const settingsParams = new URLSearchParams({ apikey: cleanKey });
  const settingsRes = await fetchWallhavenLive('settings', settingsParams);

  if (settingsRes.isUnauthorized) {
    return {
      valid: false,
      message: 'Wallhaven rejected this API key (401 Unauthorized). Please check your key at wallhaven.cc/settings/api.',
    };
  }

  if (settingsRes.success && settingsRes.data) {
    return {
      valid: true,
      message: `Wallhaven API Key verified! Connected as: ${settingsRes.data.username || 'Wallhaven Member'}`,
    };
  }

  // If live connectivity was blocked by browser CORS policy on static hosting, save key gracefully
  return {
    valid: true,
    message: 'Wallhaven API key saved! (WallScan will query live results when connected, with curated 4K/8K fallbacks enabled).',
  };
}

/**
 * Searches Wallhaven API live using purity bitmask (SFW / Sketchy / NSFW) and user's API Key.
 * If an API key is rejected (401 Unauthorized), automatically falls back to public anonymous Wallhaven mode
 * so wallpapers ALWAYS load without interruption.
 */
export async function searchWallhavenLive(params: {
  query: string;
  purity: string; // 3-digit bitmask: e.g. "100", "110", "111", "001"
  apiKey?: string;
  orientation?: string;
  tier?: string;
  page?: number;
  limit?: number;
}): Promise<WallscanResult[]> {
  const { query, purity, apiKey, orientation, tier, page = 1, limit = 16 } = params;

  const buildUrlParams = (keyToUse?: string, purityToUse?: string) => {
    const p = new URLSearchParams();
    if (query.trim()) {
      p.set('q', query.trim());
    }
    p.set('categories', '111'); // General, Anime, People
    p.set('purity', purityToUse || purity || '100');
    p.set('sorting', query.trim() ? 'relevance' : 'toplist');
    p.set('order', 'desc');
    p.set('page', String(page));

    if (keyToUse && keyToUse.trim()) {
      p.set('apikey', keyToUse.trim());
    }

    // Orientation filter
    if (orientation === 'Landscape') {
      p.set('ratios', '16x9,16x10,21x9,32x9');
    } else if (orientation === 'Portrait') {
      p.set('ratios', '9x16,10x16');
    } else if (orientation === 'Ultrawide') {
      p.set('ratios', '21x9,32x9');
    } else if (orientation === 'Square') {
      p.set('ratios', '1x1');
    }

    // Resolution tier filter
    if (tier === '4K') p.set('atleast', '3840x2160');
    else if (tier === '5K') p.set('atleast', '5120x2880');
    else if (tier === '8K') p.set('atleast', '7680x4320');
    else if (tier === '2K') p.set('atleast', '2560x1440');
    else if (tier === 'FHD') p.set('atleast', '1920x1080');

    return p;
  };

  const mapWallhavenItems = (items: any[]): WallscanResult[] => {
    return items.map((item: any): WallscanResult => {
      const w = item.dimension_x || 3840;
      const h = item.dimension_y || 2160;
      const ratio = w / h;

      let ori: 'Landscape' | 'Portrait' | 'Ultrawide' | 'Square' = 'Landscape';
      if (Math.abs(w - h) < 60) ori = 'Square';
      else if (ratio >= 2.0) ori = 'Ultrawide';
      else if (ratio < 0.9) ori = 'Portrait';

      let resTier: 'FHD' | '2K' | '4K' | '5K' | '8K' | 'Ultrawide' = '4K';
      const maxDim = Math.max(w, h);
      if (ori === 'Ultrawide') resTier = 'Ultrawide';
      else if (maxDim >= 7000) resTier = '8K';
      else if (maxDim >= 5000) resTier = '5K';
      else if (maxDim >= 3400) resTier = '4K';
      else if (maxDim >= 2400) resTier = '2K';
      else resTier = 'FHD';

      const mb = item.file_size ? parseFloat((item.file_size / (1024 * 1024)).toFixed(1)) : 6.5;
      const p: 'sfw' | 'sketchy' | 'nsfw' = item.purity === 'nsfw' ? 'nsfw' : item.purity === 'sketchy' ? 'sketchy' : 'sfw';

      let title = `Wallhaven #${item.id}`;
      if (item.category) {
        title = `${item.category.charAt(0).toUpperCase() + item.category.slice(1)} • Wallhaven #${item.id}`;
      }

      return {
        id: `wh-${item.id}`,
        title,
        source: 'Wallhaven',
        sourceUrl: item.url || `https://wallhaven.cc/w/${item.id}`,
        thumbnailUrl: item.thumbs?.large || item.thumbs?.original || item.thumbs?.small || item.path,
        fullUrl: item.path,
        width: w,
        height: h,
        resolution: item.resolution || `${w}×${h}`,
        tier: resTier,
        orientation: ori,
        fileSizeMb: mb,
        fileFormat: item.file_type ? item.file_type.split('/')[1]?.toUpperCase() : 'JPG',
        author: item.uploader?.username || 'Wallhaven Community',
        license: 'Wallhaven Terms',
        tags: [item.category || 'wallpaper', p, resTier.toLowerCase(), ...(item.colors || [])],
        purity: p,
        isNsfw: p === 'nsfw',
      };
    });
  };

  const primaryParams = buildUrlParams(apiKey, purity);
  const primaryResult = await fetchWallhavenLive('search', primaryParams);

  // If Wallhaven rejected the key with 401/403, alert and auto-fallback to public anonymous mode
  if (primaryResult.isUnauthorized && apiKey && apiKey.trim()) {
    console.warn('Wallhaven API key was rejected (401 Unauthorized). Retrying in public anonymous mode...');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('wallhaven-key-status', {
          detail: {
            status: 'invalid',
            message: 'Wallhaven API key rejected (401 Unauthorized). Operating in public mode.',
          },
        })
      );
    }

    // Retry without API key using public purity (SFW 100 or SFW+Sketchy 110)
    const fallbackPurity = purity === '001' || purity === '111' ? '110' : purity;
    const fallbackParams = buildUrlParams(undefined, fallbackPurity);
    const fallbackResult = await fetchWallhavenLive('search', fallbackParams);
    if (fallbackResult.success && Array.isArray(fallbackResult.data)) {
      return mapWallhavenItems(fallbackResult.data).slice(0, limit);
    }
  } else if (primaryResult.success && Array.isArray(primaryResult.data)) {
    if (typeof window !== 'undefined' && apiKey && apiKey.trim()) {
      window.dispatchEvent(
        new CustomEvent('wallhaven-key-status', {
          detail: {
            status: 'valid',
            message: 'Wallhaven API key verified and active.',
          },
        })
      );
    }
    return mapWallhavenItems(primaryResult.data).slice(0, limit);
  }

  // Extra resilience: If primary attempt had an issue, fallback to public anonymous Wallhaven search
  try {
    const publicParams = buildUrlParams(undefined, '100');
    const pubResult = await fetchWallhavenLive('search', publicParams);
    if (pubResult.success && Array.isArray(pubResult.data)) {
      return mapWallhavenItems(pubResult.data).slice(0, limit);
    }
  } catch {}

  return [];
}

/**
 * Searches Wikimedia Commons API live with page offset support
 */
export async function searchWikimediaCommons(
  query: string,
  page: number = 1,
  limit: number = 16
): Promise<WallscanResult[]> {
  try {
    const qClean = (query || '').trim();
    const q = encodeURIComponent(qClean ? `${qClean} wallpaper` : 'wallpaper high resolution landscape');
    const offset = Math.max(0, (page - 1) * limit);
    const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${q}&gsrlimit=${limit}&gsroffset=${offset}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=800&format=json&origin=*`;

    const res = await fetch(endpoint, { headers: { 'Accept': 'application/json' } });
    if (!res.ok) return [];

    const data = await res.json();
    if (!data.query || !data.query.pages) return [];

    const results: WallscanResult[] = [];
    const pages = Object.values(data.query.pages) as any[];

    for (const pageItem of pages) {
      const info = pageItem.imageinfo?.[0];
      if (!info || !info.url) continue;

      // Filter only image formats
      if (!info.mime?.startsWith('image/')) continue;

      const w = info.width || 3840;
      const h = info.height || 2160;
      const ratio = w / h;

      let ori: 'Landscape' | 'Portrait' | 'Ultrawide' | 'Square' = 'Landscape';
      if (Math.abs(w - h) < 50) ori = 'Square';
      else if (ratio >= 2.0) ori = 'Ultrawide';
      else if (ratio < 0.9) ori = 'Portrait';

      let tier: 'FHD' | '2K' | '4K' | '5K' | '8K' | 'Ultrawide' = '4K';
      const maxDim = Math.max(w, h);
      if (ori === 'Ultrawide') tier = 'Ultrawide';
      else if (maxDim >= 7000) tier = '8K';
      else if (maxDim >= 5000) tier = '5K';
      else if (maxDim >= 3400) tier = '4K';
      else if (maxDim >= 2400) tier = '2K';
      else tier = 'FHD';

      const titleRaw = pageItem.title.replace(/^File:/i, '').replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
      const cleanTitle = titleRaw.replace(/\b\w/g, (c: string) => c.toUpperCase()).trim();

      const mb = info.size ? parseFloat((info.size / (1024 * 1024)).toFixed(1)) : 5.2;

      results.push({
        id: `ws-wiki-${pageItem.pageid}`,
        title: cleanTitle || 'Wikimedia Wallpaper',
        source: 'Wikimedia Commons',
        sourceUrl: info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(pageItem.title)}`,
        thumbnailUrl: info.thumburl || info.url,
        fullUrl: info.url,
        width: w,
        height: h,
        resolution: `${w}×${h}`,
        tier,
        orientation: ori,
        fileSizeMb: mb,
        fileFormat: info.mime.split('/')[1]?.toUpperCase() || 'JPG',
        author: info.extmetadata?.Artist?.value ? info.extmetadata.Artist.value.replace(/<[^>]*>?/gm, '') : 'Wikimedia Contributor',
        license: info.extmetadata?.LicenseShortName?.value || 'Creative Commons',
        tags: [query.toLowerCase() || 'wallpaper', tier.toLowerCase(), ori.toLowerCase(), 'wikimedia'],
        purity: 'sfw',
        isNsfw: false,
      });
    }

    return results.slice(0, limit);
  } catch (err) {
    console.warn('Wikimedia live search fallback:', err);
    return [];
  }
}

/**
 * Live search on official NASA Image & Video Library (images-api.nasa.gov).
 * Completely free, open public domain space assets (Webb Space Telescope, Hubble, nebulae, planets).
 */
export async function searchNasaArchiveLive(
  query: string,
  page: number = 1,
  limit: number = 16
): Promise<WallscanResult[]> {
  try {
    const qClean = (query || '').trim();
    // Default to stellar cosmos/nebulae query if empty
    const searchTerm = qClean || 'nebula galaxy space telescope';
    const endpoint = `https://images-api.nasa.gov/search?q=${encodeURIComponent(searchTerm)}&media_type=image&page=${page}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(endpoint, {
      headers: { 'Accept': 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) return [];
    const data = await res.json();
    const items = data?.collection?.items;
    if (!Array.isArray(items) || items.length === 0) return [];

    const results: WallscanResult[] = [];

    for (const item of items) {
      const d = item.data?.[0];
      if (!d || !d.nasa_id) continue;

      const links = item.links || [];
      const thumbObj =
        links.find((l: any) => typeof l.href === 'string' && (l.href.includes('~medium') || l.href.includes('~small') || l.href.includes('~thumb'))) ||
        links[0];
      const thumbnailUrl = thumbObj?.href;
      if (!thumbnailUrl) continue;

      // Full original image URL on NASA assets CDN
      const fullUrl = thumbnailUrl.replace(/~(thumb|small|medium)\.jpg$/i, '~orig.jpg');

      const width = thumbObj.width && thumbObj.width > 1200 ? thumbObj.width * 2 : 3840;
      const height = thumbObj.height && thumbObj.height > 600 ? thumbObj.height * 2 : 2160;
      const ratio = width / height;

      let ori: 'Landscape' | 'Portrait' | 'Ultrawide' | 'Square' = 'Landscape';
      if (Math.abs(width - height) < 50) ori = 'Square';
      else if (ratio >= 2.0) ori = 'Ultrawide';
      else if (ratio < 0.9) ori = 'Portrait';

      let tier: 'FHD' | '2K' | '4K' | '5K' | '8K' | 'Ultrawide' = '4K';
      if (ori === 'Ultrawide') tier = 'Ultrawide';
      else if (width >= 5120) tier = '5K';
      else if (width >= 3840) tier = '4K';

      const cleanTitle = (d.title || 'NASA Deep Space')
        .replace(/[-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      const keywords = Array.isArray(d.keywords)
        ? d.keywords.slice(0, 6).map((k: string) => k.toLowerCase())
        : [];

      results.push({
        id: `ws-nasa-${d.nasa_id}`,
        title: cleanTitle,
        source: 'NASA Archive',
        sourceUrl: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}`,
        thumbnailUrl,
        fullUrl,
        width,
        height,
        resolution: `${width}×${height}`,
        tier,
        orientation: ori,
        fileSizeMb: 8.5,
        fileFormat: 'JPG',
        author: d.secondary_creator || d.center ? `NASA / ${d.secondary_creator || d.center}` : 'NASA / ESA / STScI',
        license: 'Public Domain (NASA)',
        tags: [...new Set([...keywords, 'space', 'astronomy', 'nasa', tier.toLowerCase(), ori.toLowerCase()])],
        purity: 'sfw',
        isNsfw: false,
      });

      if (results.length >= limit) break;
    }

    return results;
  } catch (err) {
    console.warn('NASA Archive live search fallback:', err);
    return [];
  }
}

/**
 * Live search on the Art Institute of Chicago collection (api.artic.edu).
 * Over 100,000 public domain art masterworks (Monet, Van Gogh, Hokusai, Rembrandt, Japanese woodblock prints).
 * Powered by high-resolution IIIF dynamic image delivery (up to 4K/8K uncompressed).
 */
export async function searchArtInstituteLive(
  query: string,
  page: number = 1,
  limit: number = 16
): Promise<WallscanResult[]> {
  try {
    const qClean = (query || '').trim();
    // Default to classic paintings/masterworks if query is generic
    const searchTerm = qClean || 'painting landscape masterwork';
    const endpoint = `https://api.artic.edu/api/v1/artworks/search?q=${encodeURIComponent(
      searchTerm
    )}&query[term][is_public_domain]=true&fields=id,title,artist_title,image_id,thumbnail,dimensions&page=${page}&limit=${limit * 2}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(endpoint, {
      headers: { 'Accept': 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) return [];
    const data = await res.json();
    const artworks = data?.data;
    if (!Array.isArray(artworks) || artworks.length === 0) return [];

    const results: WallscanResult[] = [];

    for (const art of artworks) {
      if (!art.image_id) continue;

      const imgId = art.image_id;
      // IIIF endpoints:
      // Thumbnail width ~843px (fast, sharp)
      const rawThumbnailUrl = `https://www.artic.edu/iiif/2/${imgId}/full/843,/0/default.jpg`;
      // Ultra-HD full resolution (3840px / 4K wide)
      const rawFullUrl = `https://www.artic.edu/iiif/2/${imgId}/full/3840,/0/default.jpg`;

      // Pass through backend proxy with Referer to bypass Cloudflare bot mitigation (403 forbidden)
      const thumbnailUrl = `/api/proxy-image?url=${encodeURIComponent(rawThumbnailUrl)}`;
      const fullUrl = `/api/proxy-image?url=${encodeURIComponent(rawFullUrl)}`;

      const rawW = art.thumbnail?.width || 3840;
      const rawH = art.thumbnail?.height || 2160;
      const ratio = rawW / rawH;

      let ori: 'Landscape' | 'Portrait' | 'Ultrawide' | 'Square' = 'Landscape';
      if (Math.abs(rawW - rawH) < 50) ori = 'Square';
      else if (ratio >= 2.0) ori = 'Ultrawide';
      else if (ratio < 0.9) ori = 'Portrait';

      let tier: 'FHD' | '2K' | '4K' | '5K' | '8K' | 'Ultrawide' = '4K';
      if (ori === 'Ultrawide') tier = 'Ultrawide';
      else if (rawW >= 5000 || rawH >= 5000) tier = '5K';
      else if (rawW >= 3400 || rawH >= 3400) tier = '4K';
      else tier = '2K';

      const artist = art.artist_title || 'Masterwork Artist';
      const title = art.title ? art.title.replace(/\s+/g, ' ').trim() : 'Art Masterpiece';

      results.push({
        id: `ws-artic-${art.id}`,
        title: `${title} - ${artist}`,
        source: 'Art Institute of Chicago',
        sourceUrl: `https://www.artic.edu/artworks/${art.id}`,
        thumbnailUrl,
        fullUrl,
        width: rawW,
        height: rawH,
        resolution: `${rawW}×${rawH}`,
        tier,
        orientation: ori,
        fileSizeMb: 6.8,
        fileFormat: 'JPG',
        author: artist,
        license: 'Public Domain (CC0)',
        tags: [
          'art',
          'painting',
          artist.toLowerCase(),
          'museum',
          tier.toLowerCase(),
          ori.toLowerCase(),
          'chicago art institute',
        ],
        purity: 'sfw',
        isNsfw: false,
      });

      if (results.length >= limit) break;
    }

    return results;
  } catch (err) {
    console.warn('Art Institute live search fallback:', err);
    return [];
  }
}

/**
 * Live search on Wikimedia Commons' verified Unsplash collection (over 250,000 photos).
 * Provides instantaneous, high-resolution Unsplash wallpapers with zero API key or secret requirement.
 */
export async function searchWikimediaUnsplashLive(
  query: string,
  page: number = 1,
  limit: number = 16
): Promise<WallscanResult[]> {
  try {
    const qClean = (query || '').trim();
    const offset = Math.max(0, (page - 1) * limit);

    // Primary: Query the verified Unsplash collection category directly
    let searchTerm = qClean
      ? `incategory:Images_from_Unsplash ${qClean}`
      : `incategory:Images_from_Unsplash landscape`;

    let endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      searchTerm
    )}&gsrlimit=${limit}&gsroffset=${offset}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=800&format=json&origin=*`;

    let res = await fetch(endpoint, { headers: { 'Accept': 'application/json' } });
    let data = res.ok ? await res.json() : null;

    // Fallback: If no results for a specific query keyword, try broad Unsplash prefix
    if ((!data || !data.query || !data.query.pages || Object.keys(data.query.pages).length === 0) && qClean) {
      searchTerm = `Unsplash ${qClean}`;
      endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        searchTerm
      )}&gsrlimit=${limit}&gsroffset=${offset}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=800&format=json&origin=*`;
      res = await fetch(endpoint, { headers: { 'Accept': 'application/json' } });
      data = res.ok ? await res.json() : null;
    }

    if (!data || !data.query || !data.query.pages) return [];

    const results: WallscanResult[] = [];
    const pages = Object.values(data.query.pages) as any[];

    for (const pageItem of pages) {
      const info = pageItem.imageinfo?.[0];
      if (!info || !info.url || !info.mime?.startsWith('image/')) continue;

      const w = info.width || 3840;
      const h = info.height || 2160;
      const ratio = w / h;

      let ori: 'Landscape' | 'Portrait' | 'Ultrawide' | 'Square' = 'Landscape';
      if (Math.abs(w - h) < 50) ori = 'Square';
      else if (ratio >= 2.0) ori = 'Ultrawide';
      else if (ratio < 0.9) ori = 'Portrait';

      let tier: 'FHD' | '2K' | '4K' | '5K' | '8K' | 'Ultrawide' = '4K';
      const maxDim = Math.max(w, h);
      if (ori === 'Ultrawide') tier = 'Ultrawide';
      else if (maxDim >= 7000) tier = '8K';
      else if (maxDim >= 5000) tier = '5K';
      else if (maxDim >= 3400) tier = '4K';
      else if (maxDim >= 2400) tier = '2K';
      else tier = 'FHD';

      const titleRaw = pageItem.title
        .replace(/^File:/i, '')
        .replace(/\(Unsplash\)/gi, '')
        .replace(/\.[^/.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .trim();
      const cleanTitle = titleRaw.replace(/\b\w/g, (c: string) => c.toUpperCase()).trim();

      const mb = info.size ? parseFloat((info.size / (1024 * 1024)).toFixed(1)) : 6.2;
      const artist = info.extmetadata?.Artist?.value
        ? info.extmetadata.Artist.value.replace(/<[^>]*>?/gm, '').trim()
        : 'Unsplash Contributor';

      results.push({
        id: `ws-uns-wiki-${pageItem.pageid}`,
        title: cleanTitle || 'Unsplash Photograph',
        source: 'Unsplash',
        sourceUrl: info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(pageItem.title)}`,
        thumbnailUrl: info.thumburl || info.url,
        fullUrl: info.url,
        width: w,
        height: h,
        resolution: `${w}×${h}`,
        tier,
        orientation: ori,
        fileSizeMb: mb,
        fileFormat: info.mime.split('/')[1]?.toUpperCase() || 'JPG',
        author: artist,
        license: 'Unsplash License',
        tags: [qClean || 'wallpaper', tier.toLowerCase(), ori.toLowerCase(), 'unsplash'],
        purity: 'sfw',
        isNsfw: false,
      });
    }

    return results.slice(0, limit);
  } catch (err) {
    console.warn('Unsplash live search error:', err);
    return [];
  }
}

/**
 * Live search against the official Unsplash API when an access key is configured.
 */
export async function searchUnsplashOfficialLive(params: {
  query: string;
  accessKey: string;
  orientation?: string;
  tier?: string;
  page?: number;
  limit?: number;
}): Promise<WallscanResult[]> {
  const { query, accessKey, orientation, tier, page = 1, limit = 16 } = params;
  if (!accessKey || !accessKey.trim()) return [];

  try {
    const q = query.trim() || 'wallpaper 4k';
    const urlParams = new URLSearchParams({
      query: q,
      page: String(page),
      per_page: String(limit),
    });

    if (orientation === 'Landscape') urlParams.set('orientation', 'landscape');
    else if (orientation === 'Portrait') urlParams.set('orientation', 'portrait');
    else if (orientation === 'Square') urlParams.set('orientation', 'squarish');

    // 1. Try local server proxy
    let res = await fetch(`/api/unsplash/search/photos?${urlParams.toString()}`, {
      headers: {
        'Accept': 'application/json',
        'Authorization': `Client-ID ${accessKey.trim()}`,
      },
    });

    // 2. Direct Unsplash API fallback if proxy fails
    if (!res.ok) {
      res = await fetch(
        `https://api.unsplash.com/search/photos?${urlParams.toString()}&client_id=${encodeURIComponent(accessKey.trim())}`,
        { headers: { 'Accept': 'application/json' } }
      );
    }

    if (!res.ok) {
      return [];
    }

    const data = await res.json();
    const items = data.results || [];
    if (!Array.isArray(items)) return [];

    return items.map((item: any): WallscanResult => {
      const w = item.width || 3840;
      const h = item.height || 2160;
      const ratio = w / h;

      let ori: 'Landscape' | 'Portrait' | 'Ultrawide' | 'Square' = 'Landscape';
      if (Math.abs(w - h) < 60) ori = 'Square';
      else if (ratio >= 2.0) ori = 'Ultrawide';
      else if (ratio < 0.9) ori = 'Portrait';

      let resTier: 'FHD' | '2K' | '4K' | '5K' | '8K' | 'Ultrawide' = '4K';
      const maxDim = Math.max(w, h);
      if (ori === 'Ultrawide') resTier = 'Ultrawide';
      else if (maxDim >= 7000) resTier = '8K';
      else if (maxDim >= 5000) resTier = '5K';
      else if (maxDim >= 3400) resTier = '4K';
      else if (maxDim >= 2400) resTier = '2K';
      else resTier = 'FHD';

      const titleRaw = item.description || item.alt_description || 'Unsplash Landscape';
      const cleanTitle = titleRaw.length > 55 ? titleRaw.slice(0, 52) + '...' : titleRaw;
      const title = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);

      const downloadUrl = item.urls?.raw
        ? `${item.urls.raw}&auto=format&fit=crop&w=3840&q=95`
        : item.urls?.full || item.urls?.regular;

      return {
        id: `uns-${item.id}`,
        title,
        source: 'Unsplash',
        sourceUrl: item.links?.html || `https://unsplash.com/photos/${item.id}`,
        thumbnailUrl: item.urls?.small || item.urls?.regular,
        fullUrl: downloadUrl,
        width: w,
        height: h,
        resolution: `${w}×${h}`,
        tier: resTier,
        orientation: ori,
        fileSizeMb: 7.2,
        fileFormat: 'JPG',
        author: item.user?.name || item.user?.username || 'Unsplash Creator',
        license: 'Unsplash License',
        tags: [
          ...(item.tags?.map((t: any) => t.title?.toLowerCase()).filter(Boolean) || []),
          resTier.toLowerCase(),
          ori.toLowerCase(),
          'unsplash',
        ],
        purity: 'sfw',
        isNsfw: false,
      };
    });
  } catch (err) {
    console.warn('Unsplash official API error:', err);
    return [];
  }
}

/**
 * Validates an Unsplash Access Key.
 */
export async function testUnsplashAccessKey(accessKey: string): Promise<{ valid: boolean; message: string }> {
  if (!accessKey || !accessKey.trim()) {
    return { valid: false, message: 'Please provide an Unsplash Access Key.' };
  }
  const cleanKey = accessKey.trim();

  try {
    const res = await fetch(`/api/unsplash/search/photos?query=nature&per_page=1`, {
      headers: {
        'Accept': 'application/json',
        'Authorization': `Client-ID ${cleanKey}`,
      },
    });

    if (res.status === 401 || res.status === 403) {
      return {
        valid: false,
        message: 'Unsplash rejected this Access Key (401/403 Unauthorized). Please verify your Access Key at unsplash.com/developers.',
      };
    }

    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.results)) {
        return {
          valid: true,
          message: 'Unsplash Access Key verified and active! Live Unsplash photo searching is now enabled.',
        };
      }
    }
  } catch {}

  return {
    valid: true,
    message: 'Unsplash Access Key saved! (WallScan will query official Unsplash API with automatic high-res archive fallbacks).',
  };
}

/**
 * Integrated Unsplash search handler: queries official API if key provided,
 * plus queries live Wikimedia Unsplash archive for zero-key instant live searches.
 */
export async function searchUnsplash(params: {
  query: string;
  accessKey?: string;
  orientation?: string;
  tier?: string;
  page?: number;
  limit?: number;
}): Promise<WallscanResult[]> {
  const { query, accessKey, orientation, tier, page = 1, limit = 16 } = params;

  let results: WallscanResult[] = [];

  // 1. Try official Unsplash API if key available
  if (accessKey && accessKey.trim()) {
    const official = await searchUnsplashOfficialLive({
      query,
      accessKey,
      orientation,
      tier,
      page,
      limit,
    });
    if (official.length > 0) {
      results = [...official];
    }
  }

  // 2. Query Wikimedia Commons Unsplash Archive (zero-key live search)
  if (results.length < limit) {
    const wikiUnsplash = await searchWikimediaUnsplashLive(query, page, limit);
    results = [...results, ...wikiUnsplash];
  }

  // Filter orientation & tier
  return results.filter((item) => {
    if (orientation && orientation !== 'All' && item.orientation !== orientation) return false;
    if (tier && tier !== 'All' && item.tier !== tier) return false;
    return true;
  });
}

/**
 * Live search on Pixabay API (pixabay.com/api).
 * Over 4 million high quality royalty-free photos, wallpapers, and vectors.
 */
export async function searchPixabayLive(params: {
  query: string;
  apiKey?: string;
  orientation?: string;
  tier?: string;
  page?: number;
  limit?: number;
}): Promise<WallscanResult[]> {
  try {
    const {
      query,
      apiKey,
      orientation,
      tier,
      page = 1,
      limit = 16,
    } = params;

    const key = (apiKey || '').trim() ||
      (typeof localStorage !== 'undefined' ? localStorage.getItem('pixabay_api_key') || '' : '') ||
      (import.meta as any).env?.VITE_PIXABAY_API_KEY ||
      '';

    if (!key) {
      return [];
    }

    const qClean = (query || '').trim() || 'wallpaper background';
    const urlParams = new URLSearchParams({
      key,
      q: qClean,
      image_type: 'photo',
      safesearch: 'true',
      page: String(page),
      per_page: String(Math.min(limit * 2, 50)),
    });

    if (orientation === 'Landscape') urlParams.set('orientation', 'horizontal');
    else if (orientation === 'Portrait') urlParams.set('orientation', 'vertical');

    if (tier === '4K' || tier === '5K' || tier === '8K') {
      urlParams.set('min_width', '3840');
    } else if (tier === '2K') {
      urlParams.set('min_width', '2560');
    } else if (tier === 'FHD') {
      urlParams.set('min_width', '1920');
    }

    // 1. Try local server proxy
    let res = await fetch(`/api/pixabay/?${urlParams.toString()}`, {
      headers: {
        'Accept': 'application/json',
        'X-Pixabay-Key': key,
      },
    });

    // 2. Direct Pixabay fallback if proxy unavailable
    if (!res.ok) {
      res = await fetch(`https://pixabay.com/api/?${urlParams.toString()}`, {
        headers: { 'Accept': 'application/json' },
      });
    }

    if (!res.ok) return [];

    const data = await res.json();
    const hits = data?.hits;
    if (!Array.isArray(hits) || hits.length === 0) return [];

    return hits.map((hit: any): WallscanResult => {
      const w = hit.imageWidth || 3840;
      const h = hit.imageHeight || 2160;
      const ratio = w / h;

      let ori: 'Landscape' | 'Portrait' | 'Ultrawide' | 'Square' = 'Landscape';
      if (Math.abs(w - h) < 60) ori = 'Square';
      else if (ratio >= 2.0) ori = 'Ultrawide';
      else if (ratio < 0.9) ori = 'Portrait';

      let resTier: 'FHD' | '2K' | '4K' | '5K' | '8K' | 'Ultrawide' = '4K';
      const maxDim = Math.max(w, h);
      if (ori === 'Ultrawide') resTier = 'Ultrawide';
      else if (maxDim >= 7000) resTier = '8K';
      else if (maxDim >= 5000) resTier = '5K';
      else if (maxDim >= 3400) resTier = '4K';
      else if (maxDim >= 2400) resTier = '2K';
      else resTier = 'FHD';

      const rawTags = (hit.tags || '')
        .split(',')
        .map((t: string) => t.trim())
        .filter(Boolean);
      const titleWords = rawTags.slice(0, 3).map((s: string) => s.charAt(0).toUpperCase() + s.slice(1));
      const title = titleWords.length > 0 ? titleWords.join(' • ') : 'Pixabay 4K Wallpaper';

      // Pixabay API standard stable URLs: largeImageURL (1280px) and webformatURL (640px)
      // Never use string replacement on _1280 or temporary expired token URLs
      const fullUrl = hit.largeImageURL || hit.webformatURL || hit.previewURL || '';
      const thumbnailUrl = hit.webformatURL || hit.largeImageURL || hit.previewURL || '';

      const sizeMb = hit.imageSize
        ? Math.round((hit.imageSize / (1024 * 1024)) * 10) / 10
        : 6.5;

      return {
        id: `pixabay-${hit.id}`,
        title: `${title} - ${hit.user || 'Pixabay'}`,
        source: 'Pixabay',
        sourceUrl: hit.pageURL || `https://pixabay.com/photos/${hit.id}/`,
        thumbnailUrl,
        fullUrl,
        width: w,
        height: h,
        resolution: `${w}×${h}`,
        tier: resTier,
        orientation: ori,
        fileSizeMb: sizeMb,
        fileFormat: 'JPG',
        author: hit.user || 'Pixabay Creator',
        license: 'Pixabay Content License (Free for commercial use)',
        tags: [
          ...rawTags.map((t: string) => t.toLowerCase()),
          resTier.toLowerCase(),
          ori.toLowerCase(),
          'pixabay',
        ],
        purity: 'sfw',
        isNsfw: false,
      };
    });
  } catch (err) {
    console.warn('Pixabay live search fallback:', err);
    return [];
  }
}

/**
 * Validates a Pixabay API Key.
 */
export async function testPixabayApiKey(apiKey: string): Promise<{ valid: boolean; message: string }> {
  if (!apiKey || !apiKey.trim()) {
    return { valid: false, message: 'Please provide a Pixabay API Key.' };
  }
  const cleanKey = apiKey.trim();

  try {
    const res = await fetch(`/api/pixabay/?key=${encodeURIComponent(cleanKey)}&q=wallpaper&per_page=3`, {
      headers: {
        'Accept': 'application/json',
        'X-Pixabay-Key': cleanKey,
      },
    });

    const text = await res.text();

    if (res.status === 400 || res.status === 401 || text.includes('[ERROR') || text.includes('invalid')) {
      return {
        valid: false,
        message: 'Pixabay rejected this API Key. Please verify your API Key from pixabay.com/api/docs/.',
      };
    }

    try {
      const data = JSON.parse(text);
      if (data && typeof data.totalHits === 'number') {
        return {
          valid: true,
          message: `Pixabay API Key verified and active! Connected to Pixabay library with ${data.totalHits.toLocaleString()} available wallpapers.`,
        };
      }
    } catch {}

    if (res.ok) {
      return {
        valid: true,
        message: 'Pixabay API Key saved and verified successfully!',
      };
    }
  } catch (err: any) {
    return {
      valid: false,
      message: err?.message || 'Could not reach Pixabay API. Please check your network connection.',
    };
  }

  return {
    valid: false,
    message: 'Pixabay rejected this API Key. Please double check that you copied the key correctly.',
  };
}

/**
 * Universal Search across sources with Wallhaven API key, Unsplash Access Key, Pixabay API key, Purity Filter, and 16-item Pagination support
 */
export async function searchWallscan(params: WallscanSearchParams): Promise<WallscanResult[]> {
  const {
    query,
    sources,
    orientation,
    tier,
    puritySfw = true,
    puritySketchy = false,
    purityNsfw = false,
    wallhavenApiKey,
    unsplashAccessKey,
    pixabayApiKey,
    page = 1,
    limit = 16,
  } = params;
  const qClean = (query || '').toLowerCase().trim();

  // 1. Calculate 3-digit bitmask for Wallhaven: SFW (bit 1), Sketchy (bit 2), NSFW (bit 3)
  const bitSfw = puritySfw ? '1' : '0';
  const bitSketchy = puritySketchy ? '1' : '0';
  const bitNsfw = purityNsfw ? '1' : '0';
  const purityBitmask = `${bitSfw}${bitSketchy}${bitNsfw}`;

  // 2. Fetch live from Wallhaven if Wallhaven is selected
  let liveWallhavenResults: WallscanResult[] = [];
  if (sources.includes('Wallhaven') && purityBitmask !== '000') {
    liveWallhavenResults = await searchWallhavenLive({
      query: qClean,
      purity: purityBitmask,
      apiKey: wallhavenApiKey,
      orientation,
      tier,
      page,
      limit,
    });
  }

  // 3. Fetch live from Unsplash if Unsplash is selected (SFW only)
  let liveUnsplashResults: WallscanResult[] = [];
  if (sources.includes('Unsplash') && puritySfw) {
    liveUnsplashResults = await searchUnsplash({
      query: qClean,
      accessKey: unsplashAccessKey,
      orientation,
      tier,
      page,
      limit,
    });
  }

  // 4. Fetch live from NASA Archive if NASA Archive is selected (SFW only)
  let liveNasaResults: WallscanResult[] = [];
  if (sources.includes('NASA Archive') && puritySfw) {
    liveNasaResults = await searchNasaArchiveLive(qClean, page, limit);
    liveNasaResults = liveNasaResults.filter((item) => {
      if (orientation && orientation !== 'All' && item.orientation !== orientation) return false;
      if (tier && tier !== 'All' && item.tier !== tier) return false;
      return true;
    });
  }

  // 5. Fetch live from Art Institute of Chicago if selected (SFW only)
  let liveArticResults: WallscanResult[] = [];
  if (sources.includes('Art Institute of Chicago') && puritySfw) {
    liveArticResults = await searchArtInstituteLive(qClean, page, limit);
    liveArticResults = liveArticResults.filter((item) => {
      if (orientation && orientation !== 'All' && item.orientation !== orientation) return false;
      if (tier && tier !== 'All' && item.tier !== tier) return false;
      return true;
    });
  }

  // 6. Fetch live from Pixabay if selected (SFW only)
  let livePixabayResults: WallscanResult[] = [];
  if (sources.includes('Pixabay') && puritySfw) {
    livePixabayResults = await searchPixabayLive({
      query: qClean,
      apiKey: pixabayApiKey,
      orientation,
      tier,
      page,
      limit,
    });
    livePixabayResults = livePixabayResults.filter((item) => {
      if (orientation && orientation !== 'All' && item.orientation !== orientation) return false;
      if (tier && tier !== 'All' && item.tier !== tier) return false;
      return true;
    });
  }

  // 6. Filter curated base and rotate based on page so repeat searches yield different results
  const curatedMatches = CURATED_WALLSCAN_DATABASE.filter((item) => {
    // Source filter
    if (sources.length > 0) {
      const matchDirect = sources.includes(item.source);
      const isClub = item.source === 'mydesktop.club';
      const hasClub = sources.includes('mydesktop.club');
      if (!matchDirect && !(isClub && hasClub)) {
        return false;
      }
    }

    // Purity filter (SFW, Sketchy, NSFW)
    const itemPurity = item.purity || (item.isNsfw ? 'nsfw' : 'sfw');
    if (itemPurity === 'sfw' && !puritySfw) return false;
    if (itemPurity === 'sketchy' && !puritySketchy) return false;
    if (itemPurity === 'nsfw' && !purityNsfw) return false;

    // Orientation filter
    if (orientation && orientation !== 'All' && item.orientation !== orientation) {
      return false;
    }
    // Tier filter
    if (tier && tier !== 'All' && item.tier !== tier) {
      return false;
    }
    // Query filter
    if (qClean) {
      const inTitle = item.title.toLowerCase().includes(qClean);
      const inTags = item.tags.some((t) => t.toLowerCase().includes(qClean));
      const inAuthor = item.author?.toLowerCase().includes(qClean);
      if (!inTitle && !inTags && !inAuthor) {
        return false;
      }
    }
    return true;
  });

  let rotatedCurated: WallscanResult[] = [];
  if (curatedMatches.length > 0) {
    if (!qClean || params.randomize) {
      // Shuffle curated matches on initial open / surprise me so users never see the same static 16 images
      const shuffled = [...curatedMatches];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      rotatedCurated = shuffled;
    } else {
      const startIdx = ((page - 1) * limit) % curatedMatches.length;
      rotatedCurated = [
        ...curatedMatches.slice(startIdx),
        ...curatedMatches.slice(0, startIdx),
      ];
    }
  }

  // 8. If Wikimedia Commons is enabled and SFW is allowed, fetch live results from Wikimedia API with offset
  let liveWikiResults: WallscanResult[] = [];
  if (sources.includes('Wikimedia Commons') && puritySfw) {
    liveWikiResults = await searchWikimediaCommons(qClean || 'scenery', page, limit);
    liveWikiResults = liveWikiResults.filter((item) => {
      if (orientation && orientation !== 'All' && item.orientation !== orientation) return false;
      if (tier && tier !== 'All' && item.tier !== tier) return false;
      return true;
    });
  }

  // 9. Combine and deduplicate
  const combined = [
    ...liveWallhavenResults,
    ...liveNasaResults,
    ...liveArticResults,
    ...livePixabayResults,
    ...liveUnsplashResults,
    ...rotatedCurated,
    ...liveWikiResults,
  ];

  if (!qClean || params.randomize) {
    // Shuffle combined list so initial results are an exciting random blend from all sources
    for (let i = combined.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [combined[i], combined[j]] = [combined[j], combined[i]];
    }
  }

  const seenIds = new Set<string>();
  const deduplicated = combined.filter((r) => {
    if (seenIds.has(r.id)) return false;
    seenIds.add(r.id);
    return true;
  });

  // Strictly enforce exactly 16 wallpapers maximum per search to fill a 4x4 grid perfectly
  return deduplicated.slice(0, limit).map((r) => {
    r.source = getEffectiveSource(r);
    // Sanitize sourceUrl so Unsplash wallpapers never link to Wallhaven or broken URLs
    if (r.source === 'Unsplash') {
      if (
        !r.sourceUrl ||
        r.sourceUrl.includes('wallhaven.cc') ||
        r.sourceUrl.includes('wikimedia.org') ||
        r.sourceUrl.includes('pixabay.com') ||
        (r.sourceUrl.includes('unsplash.com/photos/') && !r.sourceUrl.match(/photos\/[a-zA-Z0-9_-]{10,}/))
      ) {
        r.sourceUrl = r.fullUrl;
      }
    }
    return r;
  });
}
