// Display info for the game modes (rules live in src/game/game.js).
export const MODE_LIST = [
  {
    id: 'classic',
    title: 'Fekete Lap',
    subtitle: 'Az eredeti',
    desc: 'Töltsd ki a fekete lapot a legviccesebb fehér lappal, a többiek szavaznak.',
    tag: 'HU',
    brand: 'Fekete Lap',
  },
  {
    id: 'spicy',
    title: 'Pikáns',
    subtitle: 'Fekete Lap, késő estére',
    desc: 'Csak a mocskos, szexi lapok. Gyerekek ágyba!',
    tag: '18+',
    brand: 'Fekete Lap · Pikáns',
  },
  {
    id: 'english',
    title: 'Black Card',
    subtitle: 'English edition',
    desc: 'Az eredeti játék, angol nyelvű lapokkal.',
    tag: 'EN',
    brand: 'Black Card',
  },
  {
    id: 'likely',
    title: 'Ki a legvalószínűbb?',
    subtitle: 'A lapok ti vagytok',
    desc: 'Szavazzatok egymásra! Pontot kap, aki eltalálja, kire szavaz a többség.',
    tag: '18+',
    brand: 'Ki a legvalószínűbb?',
  },
];

export const MODES = Object.fromEntries(MODE_LIST.map((m) => [m.id, m]));
export const modeInfo = (id) => MODES[id] ?? MODES.classic;

// Colours each mode's screens (see [data-mode] in styles.css).
export function useModeTheme(mode) {
  if (typeof document !== 'undefined') document.documentElement.dataset.mode = mode ?? 'classic';
}
