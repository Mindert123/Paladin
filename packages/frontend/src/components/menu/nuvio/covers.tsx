import React from 'react';
import type { CoverLook } from '@aiostreams/core';
import { cn } from '@aiostreams/ui/core/styling';
import { Select } from '@aiostreams/ui/select';
import { Switch } from '@aiostreams/ui/switch';
import { LuCheck } from 'react-icons/lu';
import { SettingsCard } from '@/components/shared/settings-card';
import { useUserData } from '@/context/userData';

const STYLES: {
  id: NonNullable<CoverLook['style']>;
  name: string;
  about: string;
}[] = [
  { id: 'glass', name: 'Glass', about: 'See-through, over the picture' },
  { id: 'band', name: 'Band', about: 'A band in the color of the picture' },
  { id: 'spine', name: 'Spine', about: 'Like a case on a shelf' },
  { id: 'frame', name: 'Frame', about: 'On the color of the service' },
  { id: 'night', name: 'Night', about: 'On black' },
  { id: 'clear', name: 'Clear', about: 'On the background of the app' },
  { id: 'film', name: 'Film', about: 'A piece of film' },
  { id: 'noir', name: 'Noir', about: 'Black and white, with gold' },
];

const TOP10 = [
  { value: 'wide', label: 'Wide, with their number' },
  { value: 'tall', label: 'Tall, with their number' },
  { value: 'off', label: 'The same as other rows' },
];
const ROWS = [
  { value: 'tall', label: 'Tall' },
  { value: 'wide', label: 'Wide' },
];
const FACTS = [
  { key: 'genre', label: 'Genre' },
  { key: 'rating', label: 'IMDb rating' },
  { key: 'year', label: 'Year' },
] as const;

/** How the covers look that Paladin draws itself, and where they are. */
export function Covers() {
  const { userData, setUserData } = useUserData();
  const look = userData.covers ?? {};
  const set = (change: Partial<CoverLook>) =>
    setUserData((prev) => ({
      ...prev,
      covers: { ...prev.covers, ...change },
    }));
  const top10 = look.top10 ?? 'wide';
  const everywhere = userData.posterService === 'paladin';
  const example = (style: string) =>
    `/covers/example.jpg?${new URLSearchParams({
      style,
      shape: top10 === 'off' ? (look.rows ?? 'tall') : top10,
      ...(top10 !== 'off' && { rank: '1' }),
      ...Object.fromEntries(
        FACTS.filter(({ key }) => look[key] === false).map(({ key }) => [
          key,
          '0',
        ])
      ),
    })}`;

  return (
    <SettingsCard
      id="covers"
      title="Covers"
      description="Paladin draws these itself, for the rows with a Top 10. Add those with Add catalogs, above."
    >
      <div
        role="radiogroup"
        aria-label="Style"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {STYLES.map(({ id, name, about }) => {
          const on = (look.style ?? 'glass') === id;
          return (
            <label
              key={id}
              className={cn(
                'relative block cursor-pointer overflow-hidden rounded-xl border-2 bg-gray-900 transition-colors focus-within:ring-2 focus-within:ring-white',
                on
                  ? 'border-brand-400'
                  : 'border-gray-800 hover:border-gray-600'
              )}
            >
              <input
                type="radio"
                name="cover-style"
                className="sr-only"
                checked={on}
                onChange={() => set({ style: id })}
              />
              <span className="flex h-36 items-center justify-center bg-black/40 p-3">
                <img
                  src={example(id)}
                  alt={`Inception with a cover in the style ${name}`}
                  className="max-h-full max-w-full rounded-md"
                />
              </span>
              <span className="block p-3">
                <span className="block text-sm font-medium text-white">
                  {name}
                </span>
                <span className="block text-xs text-[--muted]">{about}</span>
              </span>
              {on && (
                <span className="absolute right-2 top-2 rounded-full bg-brand-500 p-1 text-gray-950">
                  <LuCheck aria-hidden className="h-3 w-3" />
                </span>
              )}
            </label>
          );
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Rows with a Top 10"
          options={TOP10}
          value={top10}
          onValueChange={(v) => set({ top10: v as CoverLook['top10'] })}
        />
        <Select
          label="Other rows"
          help={
            everywhere
              ? undefined
              : 'To have covers here too, choose Paladin at Poster Service.'
          }
          disabled={!everywhere}
          options={ROWS}
          value={look.rows ?? 'tall'}
          onValueChange={(v) => set({ rows: v as CoverLook['rows'] })}
        />
      </div>
      {FACTS.map(({ key, label }) => (
        <Switch
          key={key}
          side="right"
          label={label}
          value={look[key] ?? true}
          onValueChange={(on) => set({ [key]: on })}
        />
      ))}
    </SettingsCard>
  );
}
