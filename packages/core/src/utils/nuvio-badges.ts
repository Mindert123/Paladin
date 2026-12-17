import type {
  NuvioBadge,
  NuvioBadgeLook,
  NuvioBadgePack,
} from '../db/schemas.js';
import { GLYPHS } from './nuvio-badge-glyphs.js';

type Style = NuvioBadgePack['style'];

export const NUVIO_BADGE_STYLES: {
  id: Style;
  name: string;
  description: string;
}[] = [
  { id: 'frost', name: 'Frost', description: 'Frosted glass' },
  { id: 'neon', name: 'Neon', description: 'Glowing outline' },
  { id: 'blend', name: 'Blend', description: 'Two-color gradient' },
  { id: 'solid', name: 'Solid', description: 'Filled with color' },
  { id: 'stripe', name: 'Stripe', description: 'Dark, with a color bar' },
  { id: 'outline', name: 'Outline', description: 'Color border only' },
  { id: 'pastel', name: 'Pastel', description: 'Soft and light' },
  { id: 'ink', name: 'Ink', description: 'Dark, without color' },
  { id: 'gold', name: 'Gold', description: 'Gold on black' },
  { id: 'bare', name: 'Bare', description: 'Letters only' },
];

/* Drawing ------------------------------------------------------------------ */

const channels = (hex: string) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const hexOf = (rgb: number[]) =>
  `#${rgb.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
const mix = (a: string, b: string, share: number) => {
  const to = channels(b);
  return hexOf(channels(a).map((n, i) => n + (to[i] - n) * share));
};
/** Moves a color along the color wheel, in degrees. */
const turn = (hex: string, by: number) => {
  const rgb = channels(hex);
  const [low, high] = [Math.min(...rgb), Math.max(...rgb)];
  if (low === high) return hex;
  const [r, g, b] = rgb.map((n) => (n - low) / (high - low));
  const hue = r === 1 ? g - b : g === 1 ? 2 + b - r : 4 + r - g;
  const at = (offset: number) => {
    const n = (((offset + hue + by / 60) % 6) + 6) % 6;
    return low + (high - low) * Math.min(1, Math.max(0, Math.abs(n - 3) - 1));
  };
  return hexOf([at(0), at(4), at(2)]);
};
const DARK = '#0f1218';
const WHITE = '#ffffff';
/** Black or white, whichever reads best on it. */
const inkOn = (hex: string) => {
  const [r, g, b] = channels(hex);
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? DARK : WHITE;
};

const HEIGHT = 64;
/** Of Inter's capitals, in thousandths of the font size. */
const CAPS = 727;
type Icon = NonNullable<NuvioBadgeLook['icon']>;

const DOLBY =
  '<path stroke="none" d="M0 3.564v16.872h2.488c4.648 0 8.438-3.788 8.438-8.436s-3.79-8.436-8.438-8.436H0zm21.512 0c-4.648 0-8.438 3.788-8.438 8.436s3.79 8.436 8.438 8.436H24V3.564h-2.488z"/>';
/** 24 by 24. From Lucide (ISC License), but for Dolby's mark. */
// prettier-ignore
export const NUVIO_BADGE_ICONS: Record<Icon, { name: string; svg: string }> = {
  dolby: { name: 'Dolby', svg: DOLBY },
  screen: { name: 'Screen', svg: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>' },
  disc: { name: 'Disc', svg: '<circle cx="12" cy="12" r="10"/><path d="M6 12c0-1.7.7-3.2 1.8-4.2"/><circle cx="12" cy="12" r="2"/><path d="M18 12c0 1.7-.7 3.2-1.8 4.2"/>' },
  globe: { name: 'Globe', svg: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>' },
  speaker: { name: 'Speaker', svg: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>' },
  film: { name: 'Film', svg: '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>' },
  sparkles: { name: 'Sparkles', svg: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>' },
  star: { name: 'Star', svg: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>' },
  bolt: { name: 'Bolt', svg: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>' },
  chip: { name: 'Chip', svg: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>' },
  languages: { name: 'Languages', svg: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>' },
  check: { name: 'Check', svg: '<path d="M20 6 9 17l-5-5"/>' },
  heart: { name: 'Heart', svg: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>' },
};

/** A line of letters `caps` high, standing on `y`. */
export function line(
  text: string,
  font: 'slanted' | 'upright',
  caps: number,
  y: number,
  spacing = 0
) {
  const scale = caps / CAPS;
  let x = 0;
  const paths: string[] = [];
  // Accents are dropped rather than the letters under them.
  for (const char of text.normalize('NFD')) {
    const glyph = GLYPHS[font][char];
    if (!glyph) continue;
    if (glyph[1]) {
      paths.push(
        `<path transform="translate(${x.toFixed(1)} ${y}) scale(${scale.toFixed(4)})" d="${glyph[1]}"/>`
      );
    }
    x += glyph[0] * scale + spacing;
  }
  return { width: Math.max(0, x - spacing), svg: paths.join('') };
}

const gradient = (
  stops: [at: number, color: string, opacity?: number][],
  diagonal = false
) =>
  `<linearGradient id="g" x1="0" y1="0" x2="${diagonal ? 1 : 0}" y2="1">${stops
    .map(
      ([at, color, opacity = 1]) =>
        `<stop offset="${at}" stop-color="${color}" stop-opacity="${opacity}"/>`
    )
    .join('')}</linearGradient>`;

/** What goes behind the letters, and how those look. */
const FRAMES: Record<
  Style,
  (
    color: string,
    box: (inset: number, attributes: string) => string
  ) => {
    font: 'slanted' | 'upright';
    ink: string;
    back?: string;
    /** Room beside the letters. */
    side?: number;
    start?: number;
  }
> = {
  frost: (_, box) => ({
    font: 'slanted',
    ink: WHITE,
    back:
      gradient([
        [0, WHITE, 0.34],
        [0.5, WHITE, 0.12],
        [1, WHITE, 0.2],
      ]) +
      box(1.5, `fill="#1a2030" fill-opacity="0.8"`) +
      box(
        1.5,
        `fill="url(#g)" stroke="${WHITE}" stroke-opacity="0.5" stroke-width="2"`
      ),
  }),
  neon: (color, box) => ({
    font: 'slanted',
    ink: mix(color, WHITE, 0.72),
    back:
      box(3, `fill="${mix(color, '#05070c', 0.86)}"`) +
      box(
        5,
        `fill="none" stroke="${color}" stroke-opacity="0.22" stroke-width="10"`
      ) +
      box(
        5,
        `fill="none" stroke="${color}" stroke-opacity="0.4" stroke-width="6"`
      ) +
      box(
        5,
        `fill="none" stroke="${mix(color, WHITE, 0.35)}" stroke-width="2.5"`
      ),
  }),
  blend: (color, box) => {
    const other = turn(color, -40);
    return {
      font: 'slanted',
      ink: inkOn(mix(color, other, 0.4)),
      back:
        gradient(
          [
            [0, mix(color, WHITE, 0.12)],
            [1, other],
          ],
          true
        ) + box(0, 'fill="url(#g)"'),
    };
  },
  solid: (color, box) => ({
    font: 'upright',
    ink: inkOn(color),
    back: box(0, `fill="${color}"`),
  }),
  stripe: (color, box) => ({
    font: 'upright',
    ink: WHITE,
    start: 28,
    back:
      box(0, `fill="#1b1f28"`) +
      `<rect x="10" y="14" width="7" height="36" rx="3.5" fill="${color}"/>`,
  }),
  outline: (color, box) => ({
    font: 'upright',
    ink: WHITE,
    back: box(
      2,
      `fill="${DARK}" fill-opacity="0.35" stroke="${color}" stroke-width="4"`
    ),
  }),
  pastel: (color, box) => ({
    font: 'upright',
    ink: mix(color, '#000000', 0.62),
    back: box(0, `fill="${mix(color, WHITE, 0.74)}"`),
  }),
  ink: (_, box) => ({
    font: 'upright',
    ink: '#f1f3f6',
    back: box(1.5, `fill="#171a20" stroke="#434955" stroke-width="3"`),
  }),
  gold: (_, box) => ({
    font: 'slanted',
    ink: 'url(#g)',
    back:
      gradient([
        [0.2, '#fff0b8'],
        [0.5, '#e0a83a'],
        [0.8, '#fbdc8a'],
      ]) + box(2, `fill="#14100a" stroke="#c8963a" stroke-width="3"`),
  }),
  bare: () => ({ font: 'slanted', ink: WHITE, side: 3 }),
};

/** As SVG has it: the alpha of `#aarrggbb` apart. */
const paint = (kind: 'fill' | 'stroke', hex: string) =>
  `${kind}="#${hex.slice(-6)}"${
    hex.length === 9
      ? ` ${kind}-opacity="${(parseInt(hex.slice(1, 3), 16) / 255).toFixed(2)}"`
      : ''
  }`;

/** A badge as an SVG: letters as outlines, so it needs no font. */
export function nuvioBadgeSvg(look: NuvioBadgeLook) {
  const { style, text, sub, icon, color, fill, border } = look;
  let width = 0;
  const box = (inset: number, attributes: string) =>
    `<rect x="${inset}" y="${inset}" width="${width - 2 * inset}" height="${HEIGHT - 2 * inset}" rx="${14 - inset / 2}" ${attributes}/>`;
  const frame = FRAMES[style](color, box);
  const framed = fill || border;
  const side = framed ? 15 : (frame.side ?? 15);
  const start = fill ? side : (frame.start ?? side);

  const caps = sub ? 20 : 31;
  const first = line(text, frame.font, caps, sub ? 31 : 47.5);
  const second = sub ? line(sub, 'upright', 11, 50, 1.5) : undefined;
  // Dolby's mark is as high as the capitals; the others stand out a little.
  const scale = icon === 'dolby' ? caps / 16.872 : (caps * 1.15) / 24;
  const iconWidth = icon ? 24 * scale + 8 : 0;
  const inner = Math.max(first.width + iconWidth, second?.width ?? 0);
  width = Math.ceil(Math.max(start + inner + side, 72));
  const left = start + (width - start - side - inner) / 2;
  const at = (of: number) => +(left + (inner - of) / 2).toFixed(1);
  const firstAt = at(first.width + iconWidth);
  const middle = (sub ? 31 : 47.5) - caps / 2;

  // Now that the width is known the frame can be drawn.
  const { back = '', ink } = FRAMES[style](color, box);
  const defs = /<linearGradient.*<\/linearGradient>/.exec(back)?.[0] ?? '';
  const behind =
    (fill ? defs + box(0, paint('fill', fill)) : back) +
    (border
      ? box(2, `fill="none" ${paint('stroke', border)} stroke-width="4"`)
      : '');
  const letters = look.ink ? paint('fill', look.ink) : `fill="${ink}"`;
  // A gradient is measured in the box of each letter, which a line lacks.
  const strokes = look.ink
    ? paint('stroke', look.ink)
    : `stroke="${ink.startsWith('url') ? '#f0c868' : ink}"`;
  const parts = [
    icon &&
      `<g transform="translate(${firstAt} ${(middle - 12 * scale).toFixed(1)}) scale(${scale.toFixed(3)})" ${
        icon === 'dolby'
          ? letters
          : `fill="none" ${strokes} stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"`
      }>${NUVIO_BADGE_ICONS[icon].svg}</g>`,
    `<g transform="translate(${(firstAt + iconWidth).toFixed(1)} 0)">${first.svg}</g>`,
    second &&
      `<g transform="translate(${at(second.width)} 0)">${second.svg}</g>`,
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}">${behind}<g ${letters}>${parts.filter(Boolean).join('')}</g></svg>`;
}

const lookOf = (
  {
    text,
    sub,
    icon,
    color = '#64748b',
    fill,
    border,
    ink,
    ...badge
  }: NuvioBadge,
  style: Style
): NuvioBadgeLook | undefined =>
  text
    ? { style: badge.style ?? style, text, sub, icon, color, fill, border, ink }
    : undefined;

/** The image as data, to show without asking a server. */
export function nuvioBadgeImage(badge: NuvioBadge, style: Style) {
  if (badge.imageUrl) return badge.imageUrl;
  const look = lookOf(badge, style);
  return (
    look && `data:image/svg+xml,${encodeURIComponent(nuvioBadgeSvg(look))}`
  );
}

/* Matching ----------------------------------------------------------------- */

/** Not inside a longer word or number. */
const word = (pattern: string) => `(?i)(?<![a-z0-9])(?:${pattern})(?![a-z0-9])`;
/** As `word`, but a number may follow: `DDP5.1`. */
const tag = (pattern: string) => `(?i)(?<![a-z0-9])(?:${pattern})(?![a-z])`;
/** Not a file size or bitrate. */
const speakers = (count: string) =>
  `(?i)(?<![0-9])${count}(?![0-9]| ?[gmk]i?b)`;
/** A short code that only means a service right before the source. */
const beforeWeb = '(?=[ ._-]web)';

type Wording = Pick<NuvioBadge, 'text' | 'sub' | 'icon'>;
type Preset = Pick<NuvioBadge, 'name' | 'pattern'> &
  Partial<Pick<NuvioBadge, 'text' | 'sub' | 'icon' | 'color'>> & {
    /** Other ways to say it. */
    words?: Wording[];
  };

const PRESETS: { name: string; color: string; badges: Preset[] }[] = [
  {
    name: 'Resolution',
    color: '#14b8a6',
    badges: [
      {
        name: '4K',
        words: [
          { text: '2160p' },
          { text: '4K', sub: 'ULTRA HD' },
          { text: 'UHD', icon: 'screen' },
        ],
        pattern: word('2160[pi]|4k|uhd'),
      },
      {
        name: '1440p',
        words: [
          { text: '2K' },
          { text: 'QHD' },
          { text: '1440p', sub: 'QUAD HD' },
        ],
        pattern: word('1440[pi]'),
      },
      {
        name: '1080p',
        words: [
          { text: 'FHD' },
          { text: '1080p', sub: 'FULL HD' },
          { text: '1080p', icon: 'screen' },
        ],
        pattern: word('1080[pi]'),
      },
      {
        name: '720p',
        words: [{ text: 'HD' }, { text: '720p', icon: 'screen' }],
        pattern: word('720[pi]'),
      },
    ],
  },
  {
    name: 'Quality',
    color: '#f59e0b',
    badges: [
      {
        name: 'Remux',
        words: [
          { text: 'Remux', icon: 'disc' },
          { text: 'REMUX', sub: 'LOSSLESS' },
        ],
        text: 'REMUX',
        pattern: word('(?:bd|uhd)?remux'),
      },
      {
        name: 'Blu-ray',
        words: [{ text: 'BluRay', icon: 'disc' }, { text: 'BD' }],
        text: 'BLU-RAY',
        pattern:
          '(?i)^(?!.*remux).*(?<![a-z0-9])(?:blu-?ray|bd-?rip|br-?rip)(?![a-z0-9])',
      },
      {
        name: 'WEB-DL',
        words: [{ text: 'WebDL', icon: 'globe' }, { text: 'WEB' }],
        pattern: word('web[ ._-]?dl|web(?![ ._-]?(?:rip|dl))'),
      },
      {
        name: 'WEBRip',
        words: [{ text: 'WebRip', icon: 'globe' }],
        text: 'WEBRIP',
        pattern: word('web[ ._-]?rip'),
      },
      { name: 'HDTV', pattern: word('hdtv(?:rip)?') },
    ],
  },
  {
    name: 'Picture',
    color: '#8b5cf6',
    badges: [
      {
        name: 'Dolby Vision',
        words: [{ text: 'Vision', icon: 'dolby' }, { text: 'DV' }],
        text: 'Dolby',
        sub: 'VISION',
        icon: 'dolby',
        color: '#ec4899',
        pattern: word('dv|dovi|dolby[ ._-]?vision'),
      },
      {
        name: 'HDR10+',
        words: [{ text: 'HDR10+', icon: 'sparkles' }],
        pattern:
          '(?i)(?<![a-z0-9])hdr[ ._-]?10(?:\\+|[ ._-]?p(?:lus)?(?![a-z0-9]))',
      },
      {
        name: 'HDR10',
        words: [{ text: 'HDR10', icon: 'sparkles' }],
        pattern: word('hdr[ ._-]?10(?!\\+|[ ._-]?p(?:lus)?(?![a-z0-9]))'),
      },
      {
        name: 'HDR',
        words: [{ text: 'HDR', icon: 'sparkles' }],
        pattern: word('hdr(?![ ._-]?10)'),
      },
      { name: 'IMAX', pattern: word('imax') },
      { name: '10-bit', text: '10BIT', pattern: word('10[ ._-]?bits?|hi10p?') },
    ],
  },
  {
    name: 'Audio',
    color: '#ec4899',
    badges: [
      {
        name: 'Dolby Atmos',
        words: [{ text: 'Atmos', icon: 'dolby' }, { text: 'ATMOS' }],
        text: 'Dolby',
        sub: 'ATMOS',
        icon: 'dolby',
        pattern: tag('atmos|ddpa'),
      },
      {
        name: 'TrueHD',
        words: [{ text: 'TrueHD', icon: 'dolby' }],
        text: 'TRUEHD',
        pattern: tag('true[ ._-]?hd'),
      },
      { name: 'DTS:X', pattern: word('dts[ ._:-]?x') },
      {
        name: 'DTS-HD MA',
        words: [{ text: 'DTS-MA' }, { text: 'DTS-HD MA' }],
        text: 'DTS-HD',
        sub: 'MASTER AUDIO',
        pattern: tag('dts[ ._-]?(?:hd[ ._-]?)?ma'),
      },
      { name: 'DTS-HD', pattern: tag('dts[ ._-]?hd(?![ ._-]?ma(?![a-z]))') },
      {
        name: 'DTS',
        pattern: tag('dts(?![ ._:-]?(?:hd|ma(?![a-z])|x(?![a-z0-9])))'),
      },
      {
        name: 'Dolby Digital+',
        words: [{ text: 'Digital+', icon: 'dolby' }, { text: 'DDP' }],
        text: 'DD+',
        pattern:
          '(?i)(?<![a-z0-9])(?:ddpa?(?![a-z])|dd\\+|e-?ac-?3|dolby digital plus)',
      },
      {
        name: 'Dolby Digital',
        words: [{ text: 'Digital', icon: 'dolby' }],
        text: 'DD',
        pattern: '(?i)(?<![a-z0-9]|e-)(?:dd(?![a-z+])|ac-?3(?![a-z0-9]))',
      },
      { name: 'AAC', pattern: tag('aac') },
      { name: 'FLAC', pattern: tag('flac') },
      { name: 'Opus', text: 'OPUS', pattern: tag('opus') },
    ],
  },
  {
    name: 'Channels',
    color: '#22c55e',
    badges: [
      {
        name: '7.1',
        words: [
          { text: '7.1', icon: 'speaker' },
          { text: '7.1', sub: 'SURROUND' },
        ],
        pattern: speakers('7\\.1'),
      },
      {
        name: '5.1',
        words: [
          { text: '5.1', icon: 'speaker' },
          { text: '5.1', sub: 'SURROUND' },
        ],
        pattern: speakers('5\\.1'),
      },
      {
        name: '2.0',
        words: [{ text: '2.0', icon: 'speaker' }, { text: 'STEREO' }],
        pattern: speakers('2\\.0'),
      },
    ],
  },
  {
    name: 'Codec',
    color: '#3b82f6',
    badges: [
      { name: 'AV1', pattern: word('av1') },
      {
        name: 'HEVC',
        words: [
          { text: 'H.265' },
          { text: 'x265' },
          { text: 'HEVC', icon: 'chip' },
        ],
        pattern: word('hevc|[xh][ .]?265'),
      },
      {
        name: 'AVC',
        words: [{ text: 'H.264' }, { text: 'x264' }],
        pattern: word('avc|[xh][ .]?264'),
      },
    ],
  },
  {
    name: 'Service',
    color: '#64748b',
    badges: [
      {
        name: 'Netflix',
        words: [{ text: 'N' }],
        text: 'NETFLIX',
        color: '#e50914',
        pattern: word('nf|nflx|netflix'),
      },
      {
        name: 'Prime Video',
        text: 'prime',
        color: '#0f79ff',
        pattern: word('amzn|prime[ ._-]?video'),
      },
      {
        name: 'Disney+',
        color: '#2743c9',
        pattern: '(?i)(?<![a-z0-9])(?:dsnp(?![a-z0-9])|disney ?(?:\\+|plus))',
      },
      {
        name: 'HBO Max',
        text: 'HBO max',
        color: '#6d3bf5',
        pattern: word(`hmax|hbo[ ._-]?max|max${beforeWeb}`),
      },
      {
        name: 'Apple TV+',
        text: 'tv+',
        color: '#8e88a8',
        pattern:
          '(?i)(?<![a-z0-9])(?:atvp(?![a-z0-9])|apple ?tv ?(?:\\+|plus))',
      },
      {
        name: 'Paramount+',
        color: '#0a6cff',
        pattern:
          '(?i)(?<![a-z0-9])(?:pmtp(?![a-z0-9])|paramount ?(?:\\+|plus))',
      },
      { name: 'Hulu', text: 'hulu', color: '#1ce783', pattern: word('hulu') },
      {
        name: 'Peacock',
        text: 'peacock',
        color: '#f5b921',
        pattern: word('pcok|peacock'),
      },
      {
        name: 'SkyShowtime',
        words: [{ text: 'Sky', sub: 'SHOWTIME' }],
        color: '#7c3aed',
        pattern: word('skst|skyshowtime'),
      },
      {
        name: 'Crunchyroll',
        words: [{ text: 'CR' }],
        color: '#ff640a',
        pattern: word(`cr${beforeWeb}|crunchyroll`),
      },
    ],
  },
  {
    name: 'Language',
    color: '#06b6d4',
    badges: [
      {
        name: 'Multi',
        words: [{ text: 'MULTI', icon: 'languages' }],
        text: 'MULTI',
        pattern: tag('multi'),
      },
      {
        name: 'Dual audio',
        words: [{ text: 'DUAL', icon: 'languages' }],
        text: 'DUAL',
        pattern: word('dual[ ._-]?audio|dual'),
      },
    ],
  },
];

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/\+/g, 'plus')
    .replace(/[^a-z0-9]+/g, '-');

/** The badges and groups a new pack starts with. */
export function nuvioBadgePreset(): Pick<NuvioBadgePack, 'badges' | 'groups'> {
  return {
    groups: PRESETS.map(({ name }) => ({ id: slug(name), name })),
    badges: PRESETS.flatMap((group) =>
      group.badges.map(({ words: _, ...badge }) => ({
        ...badge,
        id: slug(badge.name),
        group: slug(group.name),
        text: badge.text ?? badge.name,
        color: badge.color ?? group.color,
      }))
    ),
  };
}

/** Other wordings of a badge that came with the pack, by its name. */
export const nuvioBadgeWordings = (name: string): Wording[] => {
  const preset = PRESETS.flatMap((group) => group.badges).find(
    (badge) => badge.name === name
  );
  if (!preset?.words) return [];
  const { text = preset.name, sub, icon } = preset;
  return [{ text, sub, icon }, ...preset.words];
};

/** In the order Nuvio shows them: by group, with those in none at the end. */
export function nuvioBadgesInOrder({ badges, groups }: NuvioBadgePack) {
  const rank = new Map(groups.map((group, i) => [group.id, i] as const));
  const of = (badge: NuvioBadge) =>
    rank.get(badge.group ?? '') ?? groups.length;
  return [...badges].sort((a, b) => of(a) - of(b));
}

/**
 * The pattern as this browser reads it, or null when it can't. Nuvio minds
 * case, unless a pattern starts with `(?i)`, which JavaScript has no word for.
 */
export function nuvioBadgeRegExp(pattern: string): RegExp | null {
  const flags = /^(?:\(\?([a-z]+)\))+/.exec(pattern)?.[0] ?? '';
  try {
    return new RegExp(
      pattern.slice(flags.length),
      ['i', 'm', 's'].filter((flag) => flags.includes(flag)).join('')
    );
  } catch {
    return null;
  }
}

/** The badges Nuvio puts on a stream with this text. */
export function matchNuvioBadges(pack: NuvioBadgePack, text: string) {
  const line = text.replace(/\s+/g, ' ').trim();
  const shown = new Map<string, NuvioBadge>();
  for (const badge of nuvioBadgesInOrder(pack)) {
    if (badge.off || !nuvioBadgeRegExp(badge.pattern)?.test(line)) continue;
    // It shows the same image once.
    const key = nuvioBadgeImage(badge, pack.style);
    if (key && !shown.has(key)) shown.set(key, badge);
  }
  return [...shown.values()];
}

/* In and out --------------------------------------------------------------- */

/** Goes up when the drawing changes, as Nuvio keeps an image for good. */
const DRAWING = '1';

/** The pack in the JSON Nuvio imports. */
export function toNuvioBadgeJson(pack: NuvioBadgePack, baseUrl: string) {
  const imageOf = (badge: NuvioBadge) => {
    if (badge.imageUrl) return badge.imageUrl;
    const look = lookOf(badge, pack.style);
    if (!look) return undefined;
    const query = new URLSearchParams({
      v: DRAWING,
      style: look.style,
      text: look.text,
    });
    // Without the #, which an address has another use for.
    for (const key of [
      'sub',
      'icon',
      'color',
      'fill',
      'border',
      'ink',
    ] as const) {
      const value = look[key];
      if (value) query.set(key, value.replace(/^#(?=[\da-f]{6,8}$)/i, ''));
    }
    return `${baseUrl}/nuvio/badge.svg?${query}`;
  };
  return {
    filters: nuvioBadgesInOrder(pack).flatMap((badge) => {
      const imageURL = imageOf(badge);
      return imageURL
        ? [
            {
              type: 'filter',
              id: badge.id,
              groupId: badge.group ?? '',
              name: badge.name,
              pattern: badge.pattern,
              imageURL,
              isEnabled: !badge.off,
              // Nuvio draws these around the image; ours has them in it.
              tagColor: (badge.imageUrl && badge.fill) ?? '',
              tagStyle: badge.imageUrl && badge.fill ? 'filled' : '',
              textColor: (badge.imageUrl && badge.ink) ?? '',
              borderColor: (badge.imageUrl && badge.border) ?? '',
            },
          ]
        : [];
    }),
    groups: pack.groups.map(({ id, name }) => ({
      id,
      name,
      color: '#00000000',
      isExpanded: true,
    })),
  };
}

const MAX_BADGES = 300;
const MAX_GROUPS = 50;

/** A pack in Nuvio's and Fusion's format. Null when it holds no badges. */
export function readNuvioBadges(
  data: unknown
): Pick<NuvioBadgePack, 'badges' | 'groups'> | null {
  type Loose = Record<string, unknown>;
  const listOf = (value: unknown): Loose[] =>
    Array.isArray(value) ? value.filter((v) => v && typeof v === 'object') : [];
  const { filters, groups } = (data ?? {}) as Loose;
  const textOf = (value: unknown, max: number) =>
    typeof value === 'string' ? value.trim().slice(0, max) : '';
  // Alpha first, as Nuvio reads them.
  const colorOf = (value: unknown) => {
    const hex = textOf(value, 9).replace('#', '');
    // Fully transparent is the same as none.
    return /^(?:[\da-f]{6}|(?!00)[\da-f]{8})$/i.test(hex)
      ? `#${hex}`
      : undefined;
  };

  const named = listOf(groups)
    .map((g) => ({ id: textOf(g.id, 64), name: textOf(g.name, 60) }))
    .filter((g, i, all) => g.id && all.findIndex((o) => o.id === g.id) === i)
    .map((g) => ({ ...g, name: g.name || 'Group' }))
    .slice(0, MAX_GROUPS);
  const ids = new Set<string>();
  const badges = listOf(filters).flatMap((filter, i): NuvioBadge[] => {
    const name = textOf(filter.name, 60);
    const pattern = textOf(filter.pattern, 5000);
    // A pattern cut short would match something else.
    if (!name || !pattern || String(filter.pattern).trim().length > 5000)
      return [];
    let id = textOf(filter.id, 64) || `badge-${i}`;
    if (ids.has(id)) id = `${id.slice(0, 56)}-${i}`;
    ids.add(id);
    const image = textOf(filter.imageURL, 2048);
    const fill =
      textOf(filter.tagStyle, 20).toLowerCase() === 'filled'
        ? colorOf(filter.tagColor)
        : undefined;
    const border = colorOf(filter.borderColor);
    const group = named.find((g) => g.id === filter.groupId)?.id;
    const base = {
      id,
      name,
      pattern,
      group,
      off: filter.isEnabled === false || undefined,
    };
    return /^https?:\/\/[^\s/]/i.test(image)
      ? [
          {
            ...base,
            imageUrl: image,
            fill,
            border,
            ink: colorOf(filter.textColor),
          },
        ]
      : // Nuvio shows a badge only if it has an image, so this one is drawn.
        [
          {
            ...base,
            text: name.slice(0, 20),
            color: `#${(colorOf(filter.tagColor) ?? border ?? '#64748b').slice(-6).toLowerCase()}`,
          },
        ];
  });
  return badges.length
    ? { badges: badges.slice(0, MAX_BADGES), groups: named }
    : null;
}
