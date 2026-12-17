import sharp, { type OverlayOptions } from 'sharp';

/** What is made of glass: white shapes, and the color that is in the glass. */
export interface Glass {
  shapes: string;
  tint?: readonly number[];
}

/**
 * Lays shapes of glass over a picture: what is behind them shows through, bent
 * at the edges, and light falls on them from the top left.
 */
export async function glassOver(
  picture: Buffer,
  shapes: Buffer,
  tint: readonly number[] = [255, 255, 255]
): Promise<OverlayOptions[]> {
  const { data: behind, info } = await sharp(picture)
    .removeAlpha()
    .blur(5)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const mask = await sharp(shapes).ensureAlpha().extractChannel(3).toBuffer();
  const one = (blur?: number) => {
    const image = sharp(mask);
    return (blur ? image.blur(blur) : image).extractChannel(0).raw().toBuffer();
  };
  // Blurred, the shapes are hills: how steep they are is how the glass bends.
  const [shape, hill, rim, shadow] = await Promise.all([
    ...[one(), one(8), one(1.6), one(16)],
  ]);

  const glass = Buffer.alloc(width * height * 4);
  for (let y = 2; y < height - 2; y++)
    for (let x = 2; x < width - 2; x++) {
      const at = y * width + x;
      const to = at * 4;
      const inside = shape[at] / 255;
      const dark = 0.34 * (shadow[at - Math.min(y, 7) * width] / 255);
      if (!inside) {
        glass[to + 3] = dark * 255;
        continue;
      }
      const slopeX = (hill[at + 2] - hill[at - 2]) / 255;
      const slopeY = (hill[at + 2 * width] - hill[at - 2 * width]) / 255;
      const fromX = Math.round(x - slopeX * 190);
      const fromY = Math.round(y - slopeY * 190);
      const from =
        (Math.min(height - 1, Math.max(0, fromY)) * width +
          Math.min(width - 1, Math.max(0, fromX))) *
        3;
      // Bright at the edge that faces the light, and a little where it leaves.
      const edgeX = (rim[at + 1] - rim[at - 1]) / 255;
      const edgeY = (rim[at + width] - rim[at - width]) / 255;
      const faces = (edgeX + edgeY * 1.3) * 2.4;
      const shine = Math.min(1, faces > 0 ? faces : -faces * 0.6);
      const depth = Math.max(0, slopeX + slopeY) * 0.5;
      const milk = Math.min(0.75, 0.24 + depth);
      for (let i = 0; i < 3; i++) {
        const seen = Math.min(255, behind[from + i] * 1.08 + 6);
        const tinted = seen + (tint[i] - seen) * milk;
        glass[to + i] = tinted + (255 - tinted) * shine;
      }
      glass[to + 3] = Math.max(inside, dark) * 255;
    }
  return [{ input: glass, raw: { width, height, channels: 4 } }];
}
