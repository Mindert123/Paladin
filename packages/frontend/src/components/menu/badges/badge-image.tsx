import type { NuvioBadge, NuvioBadgePack } from '@aiostreams/core';
import { cn } from '@aiostreams/ui/core/styling';
import { nuvioBadgeImage } from '../../../../../core/src/utils/nuvio-badges';

export const isImageUrl = (value: string) => /^https?:\/\/[^\s/]+/i.test(value);

/** `#aarrggbb`, as Nuvio has it, to what a browser reads. */
export const css = (color: string | undefined) =>
  color?.length === 9 ? `#${color.slice(3)}${color.slice(1, 3)}` : color;

/** A badge in the size and frame Nuvio gives it: 20 high, the image 16. */
export function BadgeImage({
  badge,
  pack,
  scale = 1.35,
  className,
}: {
  badge: NuvioBadge;
  pack: Pick<NuvioBadgePack, 'style'>;
  scale?: number;
  className?: string;
}) {
  const own = !!badge.imageUrl;
  return (
    <span
      className={cn('flex shrink-0 items-center justify-center', className)}
      style={{
        height: 20 * scale,
        padding: `0 ${(own ? 3 : 0) * scale}px`,
        borderRadius: 6 * scale,
        background: own ? css(badge.fill) : undefined,
        boxShadow:
          own && badge.border
            ? `inset 0 0 0 1px ${css(badge.border)}`
            : undefined,
      }}
    >
      <img
        src={nuvioBadgeImage(badge, pack.style)}
        alt={badge.name}
        loading="lazy"
        className="object-contain"
        style={{ height: 16 * scale, maxWidth: `min(100%, ${92 * scale}px)` }}
      />
    </span>
  );
}
