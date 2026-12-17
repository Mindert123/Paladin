import sharp, { type OverlayOptions } from 'sharp';
import type { CoverLook } from '../db/schemas.js';
import { line, NUVIO_BADGE_ICONS } from '../utils/nuvio-badges.js';
import { glassOver, type Glass } from './glass.js';

export type CoverShape = 'wide' | 'tall';

/** What is on a cover, besides its picture. */
export interface CoverFacts {
  name: string;
  rank?: number;
  genre?: string;
  rating?: string;
  year?: string;
  /** The service it is watched most on, and its colors: two, and of letters. */
  brand?: string;
  colors?: string[];
}

export interface CoverArt {
  picture: Buffer;
  logo?: Buffer;
}

const SIZES = { wide: [960, 540], tall: [600, 900] } as const;
const INK = '#ffffff';

type Area = { x: number; y: number; width: number; height: number };
type Drawn = { width: number; svg: string };

const move = (x: number, y: number, svg: string) =>
  `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${svg}</g>`;

/** Genre, rating and year in a row, with dots between them. */
function facts({ genre, rating, year }: CoverFacts, caps: number): Drawn {
  const star = caps * 1.25;
  const parts = [
    genre && line(genre, 'upright', caps, 0, 0.5),
    rating && {
      width: star * 1.2 + line(rating, 'upright', caps, 0).width,
      svg:
        `<g fill="#f5c451" transform="translate(0 ${-(caps + star) / 2}) scale(${star / 24})">${NUVIO_BADGE_ICONS.star.svg}</g>` +
        move(star * 1.2, 0, line(rating, 'upright', caps, 0).svg),
    },
    year && line(year, 'upright', caps, 0, 0.5),
  ].filter((part): part is Drawn => !!part && !!part.svg);
  let x = 0;
  const svg = parts.map((part, i) => {
    const dot = i
      ? `<circle cx="${x + caps * 0.7}" cy="${-caps / 2}" r="${caps * 0.14}" fill-opacity="0.7"/>`
      : '';
    if (i) x += caps * 1.4;
    const at = x;
    x += part.width;
    return dot + move(at, 0, part.svg);
  });
  return { width: x, svg: svg.join('') };
}

/** Makes something narrower when it does not fit. */
const within = (drawn: Drawn, most: number): Drawn =>
  drawn.width <= most
    ? drawn
    : {
        width: most,
        svg: `<g transform="scale(${(most / drawn.width).toFixed(4)})">${drawn.svg}</g>`,
      };

/** The facts in a place of some width, with fewer of them if they get too small. */
const factsIn = (cover: CoverFacts, caps: number, most: number): Drawn => {
  const fewer = [cover, { ...cover, genre: undefined }];
  if (cover.rating) fewer.push({ ...fewer[1], year: undefined });
  const all = fewer.map((c) => facts(c, caps)).filter((f) => f.svg);
  const fits = all.find((f) => f.width <= most * 1.15);
  return within(fits ?? all.at(-1) ?? { width: 0, svg: '' }, most);
};

const luma = (r: number, g: number, b: number) => r * 0.3 + g * 0.6 + b * 0.1;

/** How much of the room that is left goes before something. */
const SIDES = { left: 0, center: 0.5, right: 1 };

/** The name in letters, as large as fits, for a title without a logo. */
function lettered(name: string, { width, height }: Area, align: Align) {
  const words = name.split(/\s+/).filter((w) => line(w, 'slanted', 1, 0).width);
  if (!words.length) return undefined;
  let best: { caps: number; rows: Drawn[] } | undefined;
  for (let count = 1; count <= Math.min(3, words.length); count++) {
    // Rows of about the same length.
    const rows: string[] = [];
    const most = words.join(' ').length / count;
    for (const word of words) {
      const last = rows.at(-1);
      if (
        last === undefined ||
        (rows.length < count && last.length + word.length / 2 > most)
      )
        rows.push(word);
      else rows[rows.length - 1] = `${last} ${word}`;
    }
    const widest = Math.max(...rows.map((r) => line(r, 'slanted', 1, 0).width));
    const caps = Math.min(
      width / widest,
      height / (1 + (rows.length - 1) * 1.45),
      height * 0.55
    );
    if (!best || caps > best.caps)
      best = { caps, rows: rows.map((r) => line(r, 'slanted', caps, 0)) };
  }
  const { caps, rows } = best!;
  return rows
    .map((row, i) =>
      move(
        (width - row.width) * SIDES[align],
        height - (rows.length - 1 - i) * caps * 1.45,
        row.svg
      )
    )
    .join('');
}

const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((n) => {
    const c = n / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The main color of a picture, as dark as white letters on it need. */
async function colorOf(picture: Buffer): Promise<string> {
  const { dominant } = await sharp(picture).stats();
  let rgb = [dominant.r, dominant.g, dominant.b];
  while (luminance(rgb) > 0.05) rgb = rgb.map((n) => n * 0.9);
  // Almost black says nothing about the title, so it gets a little lighter.
  if (luminance(rgb) < 0.008) rgb = rgb.map((n) => n * 0.6 + 22);
  return `rgb(${rgb.map(Math.round).join(',')})`;
}

/** A logo within an area, in white when it is too dark to read. */
async function placed(
  logo: Buffer,
  { x, y, width, height }: Area,
  align: Align,
  gray: boolean
): Promise<OverlayOptions> {
  const { data, info } = await sharp(logo, { density: 200 })
    .trim()
    .ensureAlpha()
    .toColourspace('srgb')
    // Fitted to its surface as well, or a square one looks far larger.
    .resize(Math.round(width), Math.round(height), { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  let [light, solid, bright, most] = [0, 0, 0, 1];
  const at = (i: number) => luma(data[i], data[i + 1], data[i + 2]);
  for (let i = 0; i < data.length; i += 4) {
    light += at(i) * data[i + 3];
    solid += data[i + 3];
    if (at(i) > 110) bright += data[i + 3];
    if (data[i + 3] > 200) most = Math.max(most, at(i));
  }
  if (!solid) throw new Error('the logo is empty');
  // Letters of one color can be white. One with light on dark would be a blot.
  const letters = bright / solid < 0.2;
  const white = letters && (gray || light / solid < 70);
  if (white || gray)
    for (let i = 0; i < data.length; i += 4)
      data.fill(
        white ? 255 : Math.min(255, (at(i) / most) * 255),
        ...([i, i + 3] as const)
      );
  return {
    input: data,
    raw: { width: info.width, height: info.height, channels: 4 },
    left: Math.round(x + (width - info.width) * SIDES[align]),
    top: Math.round(y + height - info.height),
  };
}

type Align = 'left' | 'center' | 'right';

interface Plan {
  /** Behind the picture, where that leaves room. */
  under?: string;
  /** Where the picture goes, which fills the rest. */
  picture: Area;
  /** Of the corners of the picture. */
  radius?: number;
  gray?: boolean;
  /** Between the picture and the words. */
  back: string;
  title: Area;
  align: Align;
  /** Under the words. */
  glass?: Glass;
  words: string;
}

const shade = (id: string, stops: [at: number, opacity: number][]) =>
  `<linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0">${stops
    .map(
      ([at, opacity]) =>
        `<stop offset="${at}" stop-color="#06080c" stop-opacity="${opacity}"/>`
    )
    .join('')}</linearGradient>`;

const slope = (id: string, stops: [color: string, opacity?: number][]) =>
  `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0.35" y2="1">${stops
    .map(
      ([color, opacity = 1], i) =>
        `<stop offset="${i / (stops.length - 1)}" stop-color="${color}" stop-opacity="${opacity}"/>`
    )
    .join('')}</linearGradient></defs>`;

const OUTLINE =
  'stroke="#06080c" stroke-opacity="0.55" stroke-width="60" stroke-linejoin="round" paint-order="stroke"';
/** What a large number is made of. */
const NUMERALS = {
  solid: ['', OUTLINE],
  gold: [
    slope('gold', [['#f6e0ae'], ['#c79a55'], ['#8f6831']]),
    `fill="url(#gold)" ${OUTLINE}`,
  ],
} as const;

/** A large number standing on `y`. */
function numeral(
  rank: number | undefined,
  caps: number,
  y: number,
  made: keyof typeof NUMERALS = 'solid'
): Drawn {
  if (!rank) return { width: 0, svg: '' };
  const { width, svg } = line(String(rank), 'slanted', caps, 0, -caps * 0.06);
  // The outline grows with the letters, which are drawn 1000 high.
  const [defs, look] = NUMERALS[made];
  return { width, svg: defs + move(0, y, `<g ${look}>${svg}</g>`) };
}

/** A large number to make of glass, upright and with round corners. */
function rounded(rank: number | undefined, caps: number, y: number): Drawn {
  if (!rank) return { width: 0, svg: '' };
  const { width, svg } = line(String(rank), 'upright', caps, 0, -caps * 0.03);
  return {
    width,
    svg: move(
      0,
      y,
      `<g stroke="${INK}" stroke-width="46" stroke-linejoin="round">${svg}</g>`
    ),
  };
}

const rgbOf = (hex: string) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** A picture in an area, going dark towards the words on it. */
function over(
  shape: CoverShape,
  cover: CoverFacts,
  area: Area,
  made: keyof typeof NUMERALS
): Plan {
  const { x, y, width, height } = area;
  const end = y + height;
  const back =
    `<defs>${shade('d', [
      [0, 0.94],
      [0.25, 0.78],
      [0.62, 0],
    ])}</defs>` +
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#d)"/>`;
  const tall = shape === 'tall';
  const number = numeral(
    cover.rank,
    tall ? 200 : 230,
    end - (tall ? 48 : 40),
    made
  );
  const side = number.width ? 32 : 44;
  const left = x + (number.width ? side + number.width + 28 : side);
  const space = x + width - left - side;
  const info = factsIn(cover, tall ? 24 : 25, space);
  const centered = tall && !number.width;
  // The words stand as high as the number does.
  const title = (tall ? (centered ? 180 : 138) : 150) + (info.width ? 0 : 48);
  return {
    ...{ picture: area, back },
    title: {
      x: left,
      y: end - (info.width ? (tall ? 110 : 98) : tall ? 48 : 42) - title,
      width: tall ? space : Math.min(460, space),
      height: title,
    },
    align: centered ? 'center' : 'left',
    words:
      move(x + side - 6, 0, number.svg) +
      move(
        centered ? x + (width - info.width) / 2 : left,
        end - (tall ? 48 : 42),
        info.svg
      ),
  };
}

const whole = (shape: CoverShape): Area => {
  const [width, height] = SIZES[shape];
  return { x: 0, y: 0, width, height };
};

/** The picture with round corners on a surface, and the words around it. */
function framed(
  shape: CoverShape,
  cover: CoverFacts,
  under: string,
  ink?: string
): Plan {
  const [width, height] = SIZES[shape];
  const tall = shape === 'tall';
  const ranked = !!cover.rank;
  const radius = 24;
  const picture = tall
    ? { x: 40, y: 40, width: 520, height: ranked ? 650 : 752 }
    : ranked
      ? { x: 236, y: 36, width: 688, height: 396 }
      : { x: 36, y: 36, width: 888, height: 420 };
  const { x, y } = picture;
  const end = y + picture.height;
  // Without anything behind it there is nothing to see through glass.
  const number = under
    ? rounded(cover.rank, tall ? 216 : 236, tall ? 846 : end + 10)
    : numeral(cover.rank, tall ? 230 : 250, tall ? 852 : end + 18);
  const info = factsIn(
    cover,
    24,
    tall && ranked ? width - number.width - 110 : picture.width
  );
  const named =
    ranked && cover.brand ? line(cover.brand, 'slanted', 23, 0) : undefined;
  const name = named && within(named, tall ? width - number.width - 110 : 180);
  const right = width - 40;
  return {
    ...{ under, picture, radius },
    back:
      `<defs>${shade('d', [
        [0, 0.88],
        [0.5, 0],
      ])}</defs>` +
      `<rect x="${x}" y="${y}" width="${picture.width}" height="${picture.height}" rx="${radius}" fill="url(#d)"/>` +
      edge(picture, radius, 0.28),
    title: tall
      ? {
          x: 80,
          y: end - (ranked ? 260 : 220),
          width: 440,
          height: ranked ? 150 : 180,
        }
      : {
          x: ranked ? 500 : x + 36,
          y: end - 166,
          width: ranked ? 390 : 480,
          height: 136,
        },
    align: tall ? 'center' : ranked ? 'right' : 'left',
    ...(under && {
      glass: {
        shapes: move(36, 0, number.svg),
        tint: rgbOf(ink ?? INK),
      },
    }),
    words:
      (under ? '' : move(26, 0, number.svg)) +
      (name
        ? move(
            tall ? right - name.width : 40,
            tall ? 776 : 498,
            `<g fill="${ink ?? INK}">${name.svg}</g>`
          )
        : '') +
      move(
        tall
          ? ranked
            ? right - info.width
            : (width - info.width) / 2
          : ranked
            ? right - 4 - info.width
            : x + 4,
        tall ? (ranked ? 828 : 854) : 498,
        info.svg
      ),
  };
}

/** A thin line of light around something, brightest at the top left. */
const edge = ({ x, y, width, height }: Area, radius: number, most: number) =>
  slope(`e${radius}`, [
    [INK, most],
    [INK, most / 6],
    [INK, most / 2],
  ]) +
  `<rect x="${x + 1}" y="${y + 1}" width="${width - 2}" height="${height - 2}" rx="${radius}" fill="none" stroke="url(#e${radius})" stroke-width="2"/>`;

/** A color going to another, with light on it and a shadow for the picture. */
const surface = (shape: CoverShape, [from, to]: readonly string[]) => {
  const area = whole(shape);
  const all = `width="${area.width}" height="${area.height}"`;
  return (
    slope('under', [[from], [from, 0.92], [to]]) +
    `<defs><radialGradient id="light" cx="0.12" cy="0" r="0.9"><stop offset="0" stop-color="${INK}" stop-opacity="0.26"/><stop offset="1" stop-color="${INK}" stop-opacity="0"/></radialGradient></defs>` +
    `<rect ${all} fill="${to}"/><rect ${all} fill="url(#under)"/><rect ${all} fill="url(#light)"/>` +
    edge(area, 18, 0.5)
  );
};

/** The holes along the edges of a film. */
function holes(shape: CoverShape) {
  const { width, height } = whole(shape);
  const tall = shape === 'tall';
  const long = tall ? height : width;
  let svg = `<rect width="${width}" height="${height}" fill="#0b0b0d"/>`;
  for (let at = 15; at < long; at += 60)
    for (const side of [15, (tall ? width : height) - 41])
      svg += `<rect x="${tall ? side : at}" y="${tall ? at : side}" width="${tall ? 26 : 34}" height="${tall ? 34 : 26}" rx="7" fill="#3a3b40"/>`;
  return svg;
}

/** Where everything goes, by style and shape. */
const PLANS: Record<
  NonNullable<CoverLook['style']>,
  (shape: CoverShape, cover: CoverFacts, color: string) => Plan
> = {
  /** The picture all over, with a number and a label of glass on it. */
  glass: (shape, cover) => {
    const picture = whole(shape);
    const { width, height } = picture;
    const tall = shape === 'tall';
    const end = height - 40;
    const number = rounded(cover.rank, tall ? 196 : 250, end - 4);
    const side = 44;
    const left = number.width ? side + number.width + 30 : side;
    const space = width - left - 40;
    const info = factsIn(cover, tall ? 24 : 27, space - 52);
    const label = info.width
      ? { width: info.width + 52, height: 60 }
      : undefined;
    const align = number.width ? 'right' : tall ? 'center' : 'left';
    const x = left + (space - (label?.width ?? 0)) * SIDES[align];
    const title = number.width ? (tall ? 124 : 150) : 170;
    return {
      picture,
      back:
        `<defs>${shade('d', [
          [0, 0.86],
          [0.3, 0.6],
          [0.62, 0],
        ])}</defs>` +
        `<rect width="${width}" height="${height}" fill="url(#d)"/>`,
      title: {
        x: align === 'right' && !tall ? Math.max(left, width - 480) : left,
        y: end - (label ? label.height + 22 : 0) - title,
        width: tall ? space : Math.min(440, space),
        height: title,
      },
      align,
      glass: {
        shapes:
          move(side, 0, number.svg) +
          (label
            ? `<rect x="${x}" y="${end - label.height}" width="${label.width}" height="${label.height}" rx="${label.height / 2}"/>`
            : ''),
      },
      words: move(x + 26, end - (tall ? 18 : 16.5), info.svg),
    };
  },

  /** Without color, but for a golden number. */
  noir: (shape, cover) => ({
    ...over(shape, cover, whole(shape), 'gold'),
    gray: true,
  }),

  /** One picture of a film. */
  film: (shape, cover) => {
    const { width, height } = whole(shape);
    return {
      ...over(
        shape,
        cover,
        shape === 'tall'
          ? { x: 56, y: 0, width: width - 112, height }
          : { x: 0, y: 56, width, height: height - 112 },
        'solid'
      ),
      under: holes(shape),
    };
  },

  /** In the colors of the service, or else of the picture. */
  frame: (shape, cover, color) => {
    const [from, to, ink] = cover.colors ?? [color, '#06080c', INK];
    // One that is all but black, like Netflix, is known by its letters.
    return cover.colors && ink !== INK && luminance(rgbOf(from)) < 0.02
      ? framed(shape, cover, surface(shape, [ink, to]))
      : framed(shape, cover, surface(shape, [from, to]), ink);
  },
  night: (shape, cover) =>
    framed(
      shape,
      cover,
      surface(shape, ['#16171b', '#000000']),
      cover.colors?.[2]
    ),
  /** Shows the background of the app around the picture. */
  clear: (shape, cover) => framed(shape, cover, '', INK),

  /** The picture above a band in its own color, with the words on it. */
  band: (shape, cover, color) => {
    const [width, height] = SIZES[shape];
    const band = shape === 'tall' ? 236 : 132;
    const top = height - band;
    const back =
      `<rect y="${top}" width="${width}" height="${band}" fill="${color}"/>` +
      `<rect y="${top}" width="${width}" height="3" fill="#ffffff" fill-opacity="0.22"/>`;
    const picture = { x: 0, y: 0, width, height: top };
    if (shape === 'tall') {
      const number = numeral(cover.rank, 200, height - 36);
      const left = number.width ? 34 + number.width + 24 : 44;
      const space = width - left - 40;
      const info = factsIn(cover, 22, space);
      return {
        ...{ picture, back },
        title: {
          x: left,
          y: top + 30,
          width: space,
          height: info.width ? 122 : 170,
        },
        align: number.width ? 'left' : 'center',
        words:
          move(26, 0, number.svg) +
          move(
            number.width ? left : (width - info.width) / 2,
            height - 40,
            info.svg
          ),
      };
    }
    const number = numeral(cover.rank, 190, height - 26);
    const left = number.width ? 38 + number.width + 30 : 40;
    const info = factsIn(cover, 23, 330);
    return {
      ...{ picture, back },
      title: {
        x: left,
        y: top + 26,
        width: width - left - (info.width ? info.width + 80 : 40),
        height: 80,
      },
      align: 'left',
      words:
        move(30, 0, number.svg) +
        move(width - 40 - info.width, height - band / 2 + 12, info.svg),
    };
  },

  /** Like a case on a shelf: a spine in its own color with the words along it. */
  spine: (shape, cover, color) => {
    const [width, height] = SIZES[shape];
    const spine = 84;
    const number = numeral(cover.rank, 200, height - 32);
    const info = factsIn(cover, 24, height - 60 - (number.width ? 250 : 0));
    const left = number.width ? 30 + number.width + 30 : spine + 36;
    const tall = shape === 'tall';
    const x = tall ? spine + 40 : left;
    return {
      picture: { x: spine, y: 0, width: width - spine, height },
      back:
        `<defs>${shade('d', [
          [0, 0.9],
          [0.2, 0.7],
          [0.5, 0],
        ])}</defs>` +
        `<rect x="${spine}" width="${width - spine}" height="${height}" fill="url(#d)"/>` +
        `<rect width="${spine}" height="${height}" fill="${color}"/>` +
        `<rect x="${spine - 3}" width="3" height="${height}" fill="#06080c" fill-opacity="0.35"/>`,
      title: {
        x,
        y: tall && number.width ? height - 420 : height - 196,
        width: Math.min(440, width - x - 40),
        height: 160,
      },
      align: tall ? 'center' : 'left',
      // Read from the bottom up, starting at the top.
      words:
        `<g transform="translate(${spine / 2 + 12} ${30 + info.width}) rotate(-90)">${info.svg}</g>` +
        move(20, 0, number.svg),
    };
  },
};

const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

/** Draws a cover: a JPEG, or a WebP when there is nothing behind it. */
export async function drawCover(
  shape: CoverShape,
  style: NonNullable<CoverLook['style']>,
  cover: CoverFacts,
  { picture, logo }: CoverArt
): Promise<Buffer> {
  const [width, height] = SIZES[shape];
  const svg = (inside: string, w: number = width, h: number = height) =>
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" fill="${INK}">${inside}</svg>`
    );
  const own = ['band', 'spine', 'frame'].includes(style);
  const plan = PLANS[style](shape, cover, own ? await colorOf(picture) : '');
  const { title, align, radius, picture: area } = plan;
  const mark =
    logo &&
    (await placed(logo, title, align, !!plan.gray).catch(() => undefined));
  const name = mark ? '' : lettered(cover.name, title, align);
  if (name === undefined) throw new Error('its name can not be drawn');

  const { width: has = 1, height: high = 1 } = await sharp(picture).metadata();
  let art = sharp(picture)
    .resize(area.width, area.height, {
      fit: 'cover',
      // A wide picture in a tall place needs someone to look for what matters.
      position:
        has / high > (area.width / area.height) * 1.3
          ? sharp.strategy.attention
          : 'top',
    })
    .toColourspace('srgb');
  if (plan.gray) art = art.modulate({ saturation: 0 });
  if (radius)
    art = art.ensureAlpha().composite([
      {
        input: svg(
          `<rect width="${area.width}" height="${area.height}" rx="${radius}"/>`,
          ...([area.width, area.height] as const)
        ),
        blend: 'dest-in',
      },
    ]);
  const base = sharp({
    create: { width, height, channels: 4, background: CLEAR },
  }).composite([
    ...(plan.under ? [{ input: svg(plan.under) }] : []),
    { input: await art.png().toBuffer(), left: area.x, top: area.y },
    { input: svg(plan.back) },
  ]);
  const words = [
    ...(mark ? [mark] : []),
    { input: svg(move(title.x, title.y, name) + plan.words) },
  ];
  const picked = await base.png({ compressionLevel: 1 }).toBuffer();
  const { shapes, tint } = plan.glass ?? {};
  const drawn = sharp(picked).composite([
    ...(shapes ? await glassOver(picked, svg(shapes), tint) : []),
    ...words,
  ]);
  return style === 'clear'
    ? drawn.webp({ quality: 84 }).toBuffer()
    : drawn
        .flatten({ background: '#06080c' })
        .jpeg({ quality: 84, mozjpeg: true })
        .toBuffer();
}
