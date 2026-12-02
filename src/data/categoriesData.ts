import { CategoryItem } from '../types';

export interface FlatCategory {
  id: string;
  name: string;
  parentId: string | null;
  path: string[];
}

export const AI_CATEGORIES_TREE: CategoryItem[] = [
  {
    id: 'people',
    name: 'People',
    slug: 'people',
    parentId: null,
    description: 'AI portraits, character concepts, digital humans, and fashion',
    children: [],
  },
  {
    id: 'vehicles-and-transport',
    name: 'Vehicles and Transport',
    slug: 'vehicles-and-transport',
    parentId: null,
    description: 'AI supercars, motorcycles, concept vehicles, aircraft, and futuristic transit',
    children: [],
  },
  {
    id: 'animals-and-creatures',
    name: 'Animals and Creatures',
    slug: 'animals-and-creatures',
    parentId: null,
    description: 'AI wildlife, mythical beasts, exotic creatures, and detailed macro fauna',
    children: [],
  },
  {
    id: 'landscapes',
    name: 'Landscapes',
    slug: 'landscapes',
    parentId: null,
    description: 'AI mountains, forests, oceans, deserts, vistas, sunsets, and atmospheric scenery',
    children: [],
  },
  {
    id: 'space',
    name: 'Space',
    slug: 'space',
    parentId: null,
    description: 'AI galaxies, deep nebulas, planetary ring systems, black holes, and cosmos',
    children: [],
  },
  {
    id: 'sci-fi',
    name: 'Sci-Fi',
    slug: 'sci-fi',
    parentId: null,
    description: 'AI cyberpunk cities, mecha, futuristic technology, orbital stations, and surreal worlds',
    children: [],
  },
];

export const CLASSIC_CATEGORIES_TREE: CategoryItem[] = [
  {
    id: 'abstract',
    name: 'Patterns & Abstract',
    slug: 'abstract',
    parentId: null,
    description: 'Minimalist fluid gradients, 3D abstract forms, and digital textures',
    children: [
      { id: 'fluid-gradients', name: 'Fluid Gradients', slug: 'fluid-gradients', parentId: 'abstract' },
      { id: 'minimal-textures', name: 'Minimal Textures', slug: 'minimal-textures', parentId: 'abstract' },
      { id: 'monochrome-vectors', name: 'Monochrome Vectors', slug: 'monochrome-vectors', parentId: 'abstract' },
      { id: 'polygonal', name: 'Polygonal & Wireframe', slug: 'polygonal', parentId: 'abstract' },
    ],
  },
  {
    id: 'nature',
    name: 'Nature',
    slug: 'nature',
    parentId: null,
    description: 'Earth, sky, landscapes, mountain ranges, and natural phenomena',
    children: [
      { id: 'mountains', name: 'Mountains', slug: 'mountains', parentId: 'nature' },
      { id: 'forests-woods', name: 'Forests & Woods', slug: 'forests-woods', parentId: 'nature' },
      { id: 'deserts-dunes', name: 'Deserts & Dunes', slug: 'deserts-dunes', parentId: 'nature' },
      { id: 'landscape', name: 'Landscape', slug: 'landscape', parentId: 'nature' },
      { id: 'lakes', name: 'Lakes & Rivers', slug: 'lakes', parentId: 'nature' },
      { id: 'animals', name: 'Animals, Birds & Insects', slug: 'animals', parentId: 'nature' },
      { id: 'plants', name: 'Plants & Flowers', slug: 'plants', parentId: 'nature' },
    ],
  },
  {
    id: 'oceans',
    name: 'Oceans',
    slug: 'oceans',
    parentId: null,
    description: 'Deep ocean vistas, shorelines, beaches, and marine environments',
    children: [
      { id: 'coral-reefs', name: 'Coral Reefs', slug: 'coral-reefs', parentId: 'oceans' },
      { id: 'coastal-waves', name: 'Coasts & Beaches', slug: 'coasts', parentId: 'oceans' },
      { id: 'ocean', name: 'Open Ocean', slug: 'ocean', parentId: 'oceans' },
      { id: 'life', name: 'Sea Life', slug: 'life', parentId: 'oceans' },
    ],
  },
  {
    id: 'architecture',
    name: 'Architecture & Buildings',
    slug: 'architecture',
    parentId: null,
    description: 'City skylines, urban architecture, bridges, and night lights',
    children: [
      { id: 'neon-cityscapes', name: 'Cityscapes', slug: 'cityscapes', parentId: 'architecture' },
      { id: 'modern-structures', name: 'Modern Structures', slug: 'modern-structures', parentId: 'architecture' },
      { id: 'landmarks', name: 'Famous Landmarks', slug: 'landmarks', parentId: 'architecture' },
      { id: 'roads', name: 'Roads & Bridges', slug: 'roads', parentId: 'architecture' },
      { id: 'forts', name: 'Forts & Castles', slug: 'forts', parentId: 'architecture' },
    ],
  },
  {
    id: 'digital-art',
    name: 'Art',
    slug: 'art',
    parentId: null,
    description: 'Sci-Fi renders, Traditional Art and digital concept art',
    children: [
      { id: 'sci-fi', name: 'Sci-Fi', slug: 'sci-fi', parentId: 'digital-art' },
      { id: 'cyberpunk', name: 'Cyberpunk', slug: 'cyberpunk', parentId: 'digital-art' },
      { id: 'painting', name: 'Paintings & Drawings', slug: 'painting', parentId: 'digital-art' },
      { id: 'anime', name: 'Anime', slug: 'anime', parentId: 'digital-art' },
    ],
  },
  {
    id: 'vehicles',
    name: 'Vehicles',
    slug: 'vehicles',
    parentId: null,
    description: 'Sports cars, motorcycles, automotive design, and Military',
    children: [
      { id: 'supercars', name: 'Cars', slug: 'cars', parentId: 'vehicles' },
      { id: 'motorcycles', name: 'Motorcycles & Bikes', slug: 'motorcycles', parentId: 'vehicles' },
      { id: 'aircraft', name: 'Civil Aircraft', slug: 'aircraft', parentId: 'vehicles' },
      { id: 'military', name: 'Military Aircraft', slug: 'military', parentId: 'vehicles' },
      { id: 'ships', name: 'Ships & Boats', slug: 'ships', parentId: 'vehicles' },
      { id: 'warships', name: 'Warships', slug: 'warships', parentId: 'vehicles' },
    ],
  },
  {
    id: 'people',
    name: 'People',
    slug: 'people',
    parentId: null,
    description: 'Portrait photography, lifestyle, models, and street culture',
    children: [
      { id: 'portraits', name: 'Portraits & Studio', slug: 'portraits', parentId: 'people' },
      { id: 'lifestyle', name: 'Lifestyle & Urban', slug: 'lifestyle', parentId: 'people' },
      { id: 'models', name: 'Models & Celebrities', slug: 'models', parentId: 'people' },
    ],
  },
  {
    id: 'space',
    name: 'Space',
    slug: 'space',
    parentId: null,
    description: 'Space, Space Travel & Exploration and the Final Frontier',
    children: [
      { id: 'travel', name: 'Space Travel', slug: 'travel', parentId: 'space' },
      { id: 'stars', name: 'Stars & Planets', slug: 'stars', parentId: 'space' },
      { id: 'earth', name: 'Earth from above', slug: 'earth', parentId: 'space' },
    ],
  },
  {
    id: 'os',
    name: 'Operating Systems',
    slug: 'os',
    parentId: null,
    description: 'Operating Systems for PC, Mac and Phones',
    children: [
      { id: 'windows', name: 'Windows', slug: 'windows', parentId: 'os' },
      { id: 'linux', name: 'Linux', slug: 'linux', parentId: 'os' },
      { id: 'macos', name: 'macOS', slug: 'macos', parentId: 'os' },
      { id: 'ios', name: 'iOS - Apple', slug: 'ios', parentId: 'os' },
      { id: 'android', name: 'Android - Google', slug: 'android', parentId: 'os' },
    ],
  },
];

export const CATEGORIES_TREE: CategoryItem[] = AI_CATEGORIES_TREE;

export const ALL_CATEGORIES_FLAT: FlatCategory[] = [];

export const buildFlatCategories = (tree: CategoryItem[]): FlatCategory[] => {
  const flat: FlatCategory[] = [];
  tree.forEach((parent) => {
    flat.push({
      id: parent.id,
      name: parent.name,
      parentId: null,
      path: [parent.name],
    });
    if (parent.children && parent.children.length > 0) {
      parent.children.forEach((child) => {
        flat.push({
          id: child.id,
          name: child.name,
          parentId: parent.id,
          path: [parent.name, child.name],
        });
      });
    }
  });
  return flat;
};

buildFlatCategories(CLASSIC_CATEGORIES_TREE).forEach((item) => {
  if (!ALL_CATEGORIES_FLAT.some((c) => c.id === item.id)) {
    ALL_CATEGORIES_FLAT.push(item);
  }
});

buildFlatCategories(AI_CATEGORIES_TREE).forEach((item) => {
  if (!ALL_CATEGORIES_FLAT.some((c) => c.id === item.id)) {
    ALL_CATEGORIES_FLAT.push(item);
  }
});
