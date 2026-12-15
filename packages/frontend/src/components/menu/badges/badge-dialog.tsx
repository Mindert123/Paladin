import React from 'react';
import type { NuvioBadge, NuvioBadgePack } from '@aiostreams/core';
import { Button } from '@aiostreams/ui/button';
import { ColorInput } from '@aiostreams/ui/color-input';
import { cn } from '@aiostreams/ui/core/styling';
import { Modal } from '@aiostreams/ui/modal';
import { Select } from '@aiostreams/ui/select';
import { Textarea } from '@aiostreams/ui/textarea';
import { TextInput } from '@aiostreams/ui/text-input';
import { LuCopy, LuTrash2 } from 'react-icons/lu';
import {
  NUVIO_BADGE_ICONS,
  NUVIO_BADGE_STYLES,
  nuvioBadgeImage,
  nuvioBadgeRegExp,
  nuvioBadgeWordings,
} from '../../../../../core/src/utils/nuvio-badges';
import { BadgeImage, css, isImageUrl } from './badge-image';

const NONE = { value: '#00000000', name: 'Transparent' };
const SWATCHES = [
  { value: '#ffffff', name: 'White' },
  { value: '#000000', name: 'Black' },
  { value: '#14b8a6', name: 'Teal' },
  { value: '#22c55e', name: 'Green' },
  { value: '#3b82f6', name: 'Blue' },
  { value: '#8b5cf6', name: 'Purple' },
  { value: '#ec4899', name: 'Pink' },
  { value: '#ef4444', name: 'Red' },
  { value: '#f59e0b', name: 'Orange' },
];

const LABEL = 'text-sm font-medium text-white';

function Looks({
  badge,
  pack,
  onChange,
}: {
  badge: NuvioBadge;
  pack: NuvioBadgePack;
  onChange: (change: Partial<NuvioBadge>) => void;
}) {
  const option = (
    key: string,
    look: Partial<NuvioBadge>,
    name: string | undefined,
    current: boolean
  ) => (
    <button
      key={key}
      type="button"
      aria-pressed={current}
      aria-label={name ?? [look.text, look.sub].filter(Boolean).join(' ')}
      onClick={() => onChange(look)}
      className={cn(
        'flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg border bg-black p-2 outline-none focus-visible:ring-2 focus-visible:ring-white',
        current ? 'border-brand-400' : 'border-[--border] hover:border-gray-500'
      )}
    >
      <BadgeImage badge={{ ...badge, ...look }} pack={pack} />
      {name && <span className="text-xs text-[--muted]">{name}</span>}
    </button>
  );
  const wordings = nuvioBadgeWordings(badge.name);
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className={LABEL}>Look</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[undefined, ...NUVIO_BADGE_STYLES.map((s) => s.id)].map((style) =>
            option(
              style ?? 'pack',
              { style },
              NUVIO_BADGE_STYLES.find((s) => s.id === style)?.name ??
                'As the pack',
              badge.style === style
            )
          )}
        </div>
      </div>
      {wordings.length > 1 && (
        <div className="space-y-2">
          <p className={LABEL}>Wording</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {wordings.map(({ text, sub, icon }, i) =>
              option(
                `${i}`,
                { text, sub, icon },
                undefined,
                badge.text === text && badge.sub === sub && badge.icon === icon
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Everything about one badge. */
export function BadgeDialog({
  badge,
  pack,
  sample,
  onChange,
  onDuplicate,
  onDelete,
  onClose,
}: {
  badge: NuvioBadge | undefined;
  pack: NuvioBadgePack;
  /** The file name in the live preview. */
  sample: string;
  onChange: (change: Partial<NuvioBadge>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={!!badge}
      onOpenChange={onClose}
      title={badge?.name || 'Badge'}
      contentClass="max-w-4xl"
      footer={
        <>
          <div className="mr-auto flex flex-wrap gap-2">
            <Button
              size="sm"
              intent="gray-outline"
              leftIcon={<LuCopy />}
              onClick={onDuplicate}
            >
              Duplicate
            </Button>
            <Button
              size="sm"
              intent="alert-subtle"
              leftIcon={<LuTrash2 />}
              onClick={onDelete}
            >
              Delete
            </Button>
          </div>
          <Button intent="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      {badge && (
        <Fields
          key={badge.id}
          badge={badge}
          pack={pack}
          sample={sample}
          onChange={onChange}
        />
      )}
    </Modal>
  );
}

function Fields({
  badge,
  pack,
  sample,
  onChange,
}: {
  badge: NuvioBadge;
  pack: NuvioBadgePack;
  sample: string;
  onChange: (change: Partial<NuvioBadge>) => void;
}) {
  const regex = nuvioBadgeRegExp(badge.pattern);
  const drawn = !badge.imageUrl;
  const color = (
    key: 'color' | 'fill' | 'border' | 'ink',
    label: string,
    help?: string
  ) => (
    <ColorInput
      label={label}
      help={help}
      placeholder="From the look"
      allowEmpty
      swatches={
        key === 'color' || key === 'ink' ? SWATCHES : [NONE, ...SWATCHES]
      }
      value={css(badge[key]) ?? ''}
      onValueChange={(value) => {
        // Nuvio has a color's alpha in front, this field has it last.
        const alpha = key === 'color' ? '' : value.slice(7);
        onChange({
          [key]: value ? `#${alpha}${value.slice(1, 7)}` : undefined,
        });
      }}
    />
  );
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <div className="flex h-24 items-center justify-center overflow-hidden rounded-lg border border-[--border] bg-black">
          {nuvioBadgeImage(badge, pack.style) ? (
            <BadgeImage badge={badge} pack={pack} scale={2.2} />
          ) : (
            <p className="text-sm text-[--muted]">
              Enter a text or an image address
            </p>
          )}
        </div>
        {drawn && badge.text && (
          <Looks badge={badge} pack={pack} onChange={onChange} />
        )}
      </div>
      <div className="min-w-0 space-y-4">
        <TextInput
          label="Name"
          value={badge.name}
          maxLength={60}
          error={badge.name ? undefined : 'Enter a name'}
          onValueChange={(name) => onChange({ name })}
        />
        {drawn && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <TextInput
                label="Text"
                value={badge.text ?? ''}
                maxLength={20}
                onValueChange={(text) => onChange({ text: text || undefined })}
              />
              <TextInput
                label="Second line"
                value={badge.sub ?? ''}
                maxLength={20}
                onValueChange={(sub) => onChange({ sub: sub || undefined })}
              />
            </div>
            <Select
              label="Icon"
              placeholder="None"
              options={Object.entries(NUVIO_BADGE_ICONS).map(
                ([value, { name }]) => ({ value, label: name })
              )}
              value={badge.icon ?? ''}
              onValueChange={(icon) =>
                onChange({ icon: (icon || undefined) as NuvioBadge['icon'] })
              }
            />
            {color(
              'color',
              'Color',
              'The look is made from this color. Frost, Ink, Gold and Bare don’t use it.'
            )}
          </>
        )}
        {color('fill', 'Background')}
        {color('border', 'Border')}
        {drawn && color('ink', 'Letters')}
        <Select
          label="Group"
          placeholder="None"
          options={pack.groups.map((g) => ({
            value: g.id,
            label: g.name || 'Group',
          }))}
          value={badge.group ?? ''}
          onValueChange={(group) => onChange({ group: group || undefined })}
        />
        <Textarea
          label="Shows on streams that match"
          help={
            regex
              ? regex.test(sample)
                ? 'Matches the stream in the live preview.'
                : 'Doesn’t match the stream in the live preview.'
              : undefined
          }
          error={
            !badge.pattern
              ? 'Enter a pattern'
              : regex
                ? undefined
                : 'This browser can’t read this pattern. Nuvio skips a pattern with a mistake in it.'
          }
          className="font-mono text-sm"
          rows={3}
          spellCheck={false}
          maxLength={5000}
          value={badge.pattern}
          onValueChange={(pattern) => onChange({ pattern })}
        />
        <TextInput
          label="Image address"
          help="Shows your own image instead of a drawn one. PNG, SVG and GIF work."
          placeholder="https://"
          value={badge.imageUrl ?? ''}
          error={
            badge.imageUrl && !isImageUrl(badge.imageUrl)
              ? 'Enter an address that starts with http:// or https://'
              : undefined
          }
          onValueChange={(url) =>
            onChange({ imageUrl: url.trim() || undefined })
          }
        />
      </div>
    </div>
  );
}
