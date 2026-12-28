export interface DemoTrack {
  id: string;
  title: string;
  author: string;
  durationSec: number;
  source: 'YouTube Music' | 'SoundCloud' | 'YouTube';
  requester: string;
  artworkUrl: string;
  url: string;
}

export interface AudioFilterOption {
  id: string;
  label: string;
  description: string;
}

export const AUDIO_FILTERS: AudioFilterOption[] = [
  { id: 'normal', label: 'Normal (Sin filtros)', description: 'Audio original limpio y balanceado' },
  { id: 'bassboost', label: 'Bassboost', description: 'Refuerzo de graves profundos' },
  { id: 'nightcore', label: 'Nightcore', description: 'Velocidad y tono acelerados' },
  { id: 'vaporwave', label: 'Vaporwave', description: 'Ritmo más lento y atmósfera grave' },
  { id: 'karaoke', label: 'Karaoke', description: 'Reduce la voz principal' },
  { id: '8d', label: 'Audio 8D', description: 'Efecto envolvente de rotación estéreo' },
];

export const INITIAL_QUEUE: DemoTrack[] = [
  {
    id: 't-1',
    title: 'Luces sobre Asfalto',
    author: 'Norte Analógico',
    durationSec: 234,
    source: 'YouTube Music',
    requester: '@mateo',
    artworkUrl: '/src/assets/images/album_midnight_synth_1798474238012.jpg',
    url: 'https://music.youtube.com',
  },
  {
    id: 't-2',
    title: 'Marea de Septiembre',
    author: 'Costa Gris',
    durationSec: 198,
    source: 'YouTube Music',
    requester: '@valentina',
    artworkUrl: '/src/assets/images/album_acoustic_horizon_1798474238786.jpg',
    url: 'https://music.youtube.com',
  },
  {
    id: 't-3',
    title: 'Surco Nocturno (33 RPM)',
    author: 'Trío de Vinilo',
    durationSec: 267,
    source: 'SoundCloud',
    requester: '@diego',
    artworkUrl: '/src/assets/images/album_velvet_groove_1798474238285.jpg',
    url: 'https://soundcloud.com',
  },
  {
    id: 't-4',
    title: 'Avenida 14 a las Dos',
    author: 'Norte Analógico',
    durationSec: 215,
    source: 'YouTube',
    requester: '@mateo',
    artworkUrl: '/src/assets/images/album_midnight_synth_1798474238012.jpg',
    url: 'https://youtube.com',
  },
];

export const AUTOPLAY_POOL: DemoTrack[] = [
  {
    id: 'ap-1',
    title: 'Niebla en el Mirador',
    author: 'Costa Gris',
    durationSec: 204,
    source: 'YouTube Music',
    requester: 'Autoplay',
    artworkUrl: '/src/assets/images/album_acoustic_horizon_1798474238786.jpg',
    url: 'https://music.youtube.com',
  },
  {
    id: 'ap-2',
    title: 'Sesión B-Side en Vivo',
    author: 'Trío de Vinilo',
    durationSec: 289,
    source: 'SoundCloud',
    requester: 'Autoplay',
    artworkUrl: '/src/assets/images/album_velvet_groove_1798474238285.jpg',
    url: 'https://soundcloud.com',
  },
];

export function formatSec(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
