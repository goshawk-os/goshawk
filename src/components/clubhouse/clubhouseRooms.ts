export interface ClubhouseRoomConfig {
  id: string;
  name: string;
  tagline: string;
  subtopicId: string;
  icon: string;
  color: string;
}

export const CLUBHOUSE_ROOMS: ClubhouseRoomConfig[] = [
  {
    id: 'lobby',
    name: 'The Lobby',
    tagline: 'Reception & Welcome • Introduce yourself to the club',
    subtopicId: 'sub-introduce',
    icon: '🏢',
    color: '#34D399',
  },
  {
    id: 'main-hall',
    name: 'The Main Hall',
    tagline: 'Main Forum • Desktop setups, wallpaper talks & community chat',
    subtopicId: 'sub-desktop-thread',
    icon: '🏛️',
    color: '#60A5FA',
  },
  {
    id: 'kitchen',
    name: 'The Kitchen',
    tagline: 'Where ideas get cooked up • Suggestions, requests & categories',
    subtopicId: 'sub-comments-suggestions',
    icon: '🍳',
    color: '#F59E0B',
  },
  {
    id: 'garage',
    name: 'The Garage',
    tagline: 'Where things get fixed • Bug reports, diagnostics & technical fixes',
    subtopicId: 'sub-report-bugs',
    icon: '🔧',
    color: '#EF4444',
  },
];
