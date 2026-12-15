import React from 'react';
import type { NuvioBadge, NuvioBadgePack } from '@aiostreams/core';
import { Button, IconButton } from '@aiostreams/ui/button';
import { cn } from '@aiostreams/ui/core/styling';
import { TextInput } from '@aiostreams/ui/text-input';
import { DndContext } from '@dnd-kit/core';
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { FiPlus } from 'react-icons/fi';
import {
  LuEye,
  LuEyeOff,
  LuGripVertical,
  LuPencil,
  LuSearch,
} from 'react-icons/lu';
import {
  ItemActions,
  SortableList,
  SortableRow,
  useSortableRows,
} from '../../shared/sortable-rows';
import { nuvioBadgePreset } from '../../../../../core/src/utils/nuvio-badges';
import { newId } from '../nuvio/collection-editor';
import { BadgeImage } from './badge-image';

export const MAX_BADGES = 300;
const MAX_GROUPS = 50;
const GREY = '#64748b';

type Change = (change: Partial<NuvioBadgePack>) => void;

function BadgeTile({
  id,
  badge,
  pack,
  onToggle,
  onEdit,
}: {
  id: string;
  badge: NuvioBadge;
  pack: NuvioBadgePack;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'flex min-w-0 items-center gap-1 rounded-lg border border-[--border] bg-gray-950 pr-1',
        isDragging && 'relative z-10 opacity-70'
      )}
    >
      <span
        {...attributes}
        {...listeners}
        aria-label={`Move ${badge.name}`}
        className="cursor-grab touch-none self-stretch px-2 py-4 text-[--muted] hover:text-white active:cursor-grabbing"
      >
        <LuGripVertical className="h-4 w-4" />
      </span>
      <button
        type="button"
        aria-pressed={!badge.off}
        aria-label={`Show ${badge.name}`}
        onClick={onToggle}
        className={cn(
          'flex min-w-0 flex-1 items-center gap-3 rounded py-2.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-white',
          badge.off && 'opacity-40'
        )}
      >
        <BadgeImage badge={badge} pack={pack} className="max-w-[60%]" />
        <span className="min-w-0 flex-1 truncate">{badge.name}</span>
        {badge.off ? (
          <LuEyeOff className="h-4 w-4 shrink-0" />
        ) : (
          <LuEye className="h-4 w-4 shrink-0 text-[--muted]" />
        )}
      </button>
      <IconButton
        size="sm"
        intent="gray-basic"
        icon={<LuPencil />}
        aria-label={`Edit ${badge.name}`}
        onClick={onEdit}
      />
    </li>
  );
}

function Group({
  name,
  badges,
  pack,
  onReorder,
  onToggle,
  onEdit,
  onAdd,
}: {
  name: string;
  badges: NuvioBadge[];
  pack: NuvioBadgePack;
  onReorder: (badges: NuvioBadge[]) => void;
  onToggle: (badge: NuvioBadge) => void;
  onEdit: (badge: NuvioBadge) => void;
  onAdd?: () => void;
}) {
  const rows = useSortableRows(badges, onReorder);
  return (
    <section className="space-y-2">
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-white">
          {name}{' '}
          <span className="font-normal text-[--muted]">({badges.length})</span>
        </h4>
        {onAdd && (
          <Button
            size="sm"
            intent="gray-outline"
            leftIcon={<FiPlus />}
            onClick={onAdd}
          >
            Add badge
          </Button>
        )}
      </div>
      <DndContext {...rows.dndProps} modifiers={[]}>
        <SortableContext
          items={rows.sortableIds}
          strategy={rectSortingStrategy}
        >
          <ul className="grid gap-2 sm:grid-cols-2">
            {badges.map((badge, index) => (
              <BadgeTile
                key={rows.keyAt(index)}
                id={rows.keyAt(index)}
                badge={badge}
                pack={pack}
                onToggle={() => onToggle(badge)}
                onEdit={() => onEdit(badge)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </section>
  );
}

/** One color for each group's drawn badges. */
function GroupColors({
  pack,
  onChange,
}: {
  pack: NuvioBadgePack;
  onChange: Change;
}) {
  const drawn = (b: NuvioBadge) => !!b.text && !b.imageUrl;
  const groups = pack.groups.flatMap((group) => {
    const first = pack.badges.find((b) => b.group === group.id && drawn(b));
    return first ? [{ ...group, color: first.color ?? GREY }] : [];
  });
  if (!groups.length) return null;
  const reset = () => {
    const colors = new Map(
      nuvioBadgePreset().badges.map((b) => [b.name, b.color] as const)
    );
    onChange({
      badges: pack.badges.map((b) =>
        drawn(b)
          ? {
              ...b,
              color: colors.get(b.name) ?? b.color,
              fill: undefined,
              border: undefined,
              ink: undefined,
            }
          : b
      ),
    });
  };
  return (
    <details className="rounded-lg border border-[--border] px-3 py-2.5">
      <summary className="cursor-pointer text-sm font-medium text-white">
        Colors by group
      </summary>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pb-1 pt-4">
        {groups.map(({ id, name, color }) => (
          <label key={id} className="flex items-center gap-2 text-sm">
            <input
              type="color"
              value={color}
              onChange={(e) => {
                const next = e.currentTarget.value;
                onChange({
                  badges: pack.badges.map((b) =>
                    b.group === id && drawn(b) ? { ...b, color: next } : b
                  ),
                });
              }}
              className="h-7 w-9 cursor-pointer rounded border border-[--border] bg-transparent p-0.5"
            />
            {name}
          </label>
        ))}
        <Button size="sm" intent="gray-outline" onClick={reset}>
          Reset colors
        </Button>
      </div>
      <p className="pb-1 pt-2 text-xs text-[--muted]">
        Frost, Ink, Gold and Bare look the same in every color.
      </p>
    </details>
  );
}

export function BadgeList({
  pack,
  onChange,
  onEdit,
}: {
  pack: NuvioBadgePack;
  onChange: Change;
  onEdit: (id: string) => void;
}) {
  const [search, setSearch] = React.useState('');
  const term = search.trim().toLowerCase();
  const { badges, groups } = pack;
  const shown = badges.filter((b) =>
    `${b.name} ${b.text ?? ''}`.toLowerCase().includes(term)
  );
  const inGroup = (id?: string) =>
    shown.filter((b) =>
      id ? b.group === id : !groups.some((g) => g.id === b.group)
    );
  const setAll = (off: true | undefined) =>
    onChange({
      badges: badges.map((b) => (shown.includes(b) ? { ...b, off } : b)),
    });
  // The ones that moved take each other's places; the rest stay put.
  const reorder = (next: NuvioBadge[]) => {
    const moved = new Set(next);
    const queue = [...next];
    onChange({
      badges: badges.map((b) => (moved.has(b) ? queue.shift()! : b)),
    });
  };
  const add = (group?: string) => {
    const id = newId();
    onChange({
      badges: [
        ...badges,
        {
          id,
          name: 'New badge',
          text: 'NEW',
          pattern: '(?i)word',
          group,
          color: badges.find((b) => b.group === group)?.color ?? GREY,
        },
      ],
    });
    onEdit(id);
  };
  const sections = [
    ...groups.map((g) => ({ id: g.id, name: g.name || 'Group' })),
    { id: undefined, name: groups.length ? 'No group' : 'Badges' },
  ];
  return (
    <div className="space-y-5">
      <GroupColors pack={pack} onChange={onChange} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-[1_1_12rem]">
          <TextInput
            aria-label="Search badges"
            placeholder="Search badges…"
            leftIcon={<LuSearch />}
            value={search}
            onValueChange={setSearch}
          />
        </div>
        <span className="px-1 text-sm text-[--muted]">
          {badges.filter((b) => !b.off).length} of {badges.length} on
        </span>
        <Button
          size="sm"
          intent="gray-outline"
          onClick={() => setAll(undefined)}
        >
          {term ? 'Turn on found' : 'Turn all on'}
        </Button>
        <Button size="sm" intent="gray-outline" onClick={() => setAll(true)}>
          {term ? 'Turn off found' : 'Turn all off'}
        </Button>
      </div>
      {sections.map(({ id, name }) => {
        const own = inGroup(id);
        // An empty group stays, to add to; not while searching.
        if (!own.length && (term || (!id && groups.length))) return null;
        return (
          <Group
            key={id ?? 'none'}
            name={name}
            badges={own}
            pack={pack}
            onReorder={reorder}
            onToggle={(badge) =>
              onChange({
                badges: badges.map((b) =>
                  b === badge ? { ...b, off: b.off ? undefined : true } : b
                ),
              })
            }
            onEdit={(badge) => onEdit(badge.id)}
            onAdd={
              term || badges.length >= MAX_BADGES ? undefined : () => add(id)
            }
          />
        );
      })}
      {term && !shown.length && (
        <p className="text-sm text-[--muted]">No badge has that name.</p>
      )}
    </div>
  );
}

export function GroupList({
  pack,
  onChange,
}: {
  pack: NuvioBadgePack;
  onChange: Change;
}) {
  const { groups, badges } = pack;
  const rows = useSortableRows(groups, (next) =>
    onChange({
      groups: next,
      badges: badges.map((b) =>
        b.group && !next.some((g) => g.id === b.group)
          ? { ...b, group: undefined }
          : b
      ),
    })
  );
  return (
    <div className="space-y-3">
      <p className="text-sm text-[--muted]">
        Nuvio shows badges in the order of these groups. When you remove a
        group, its badges stay, in no group.
      </p>
      <SortableList rows={rows}>
        {groups.map((group, index) => (
          <SortableRow key={rows.keyAt(index)} id={rows.keyAt(index)}>
            <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap">
              <div className="min-w-0 flex-[1_1_10rem]">
                <TextInput
                  aria-label="Name of the group"
                  value={group.name}
                  maxLength={60}
                  onValueChange={(name) =>
                    onChange({
                      groups: groups.map((g) =>
                        g.id === group.id ? { ...g, name } : g
                      ),
                    })
                  }
                />
              </div>
              <span className="w-20 shrink-0 text-sm text-[--muted]">
                {badges.filter((b) => b.group === group.id).length} badges
              </span>
              <div className="flex shrink-0 gap-1">
                <ItemActions rows={rows} index={index} />
              </div>
            </div>
          </SortableRow>
        ))}
      </SortableList>
      <Button
        size="sm"
        intent="gray-outline"
        leftIcon={<FiPlus />}
        disabled={groups.length >= MAX_GROUPS}
        onClick={() =>
          onChange({ groups: [...groups, { id: newId(), name: 'New group' }] })
        }
      >
        Add group
      </Button>
    </div>
  );
}
