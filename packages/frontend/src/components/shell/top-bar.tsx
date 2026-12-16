import React from 'react';
import type { IconType } from 'react-icons';
import { BiChevronLeft } from 'react-icons/bi';
import { cn } from '@aiostreams/ui/core/styling';
import { PAGE_WIDTH } from './breakpoints';
import { NavRow, type NavGroup } from './nav-list';

function Mark({ text }: { text?: string }) {
  return text ? (
    <span
      role="img"
      aria-label={text}
      title={text}
      className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400"
    />
  ) : null;
}

/** A quiet action at the bar's end; its text shows where there is room. */
export function BarButton({
  label,
  icon: Icon,
  onClick,
  iconOnly,
}: {
  label: string;
  icon: IconType;
  onClick: (e: React.MouseEvent) => void;
  iconOnly?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm text-[--muted] transition-colors hover:bg-[--subtle] hover:text-white focus-visible:bg-[--subtle] focus-visible:text-white focus-visible:outline-none"
    >
      <Icon className="h-[18px] w-[18px] shrink-0" />
      {!iconOnly && <span className="hidden xl:inline">{label}</span>}
    </button>
  );
}

/** The groups along the top, with the open one's pages below them. */
export function TopBar({
  brand,
  groups,
  current,
  onOpen,
  actions,
}: {
  brand: React.ReactNode;
  groups: NavGroup[];
  current: string;
  onOpen: (id: string) => void;
  actions: React.ReactNode;
}) {
  const shown = groups.filter((g) => g.items.length);
  const open = shown.find((g) => g.items.some((i) => i.id === current));
  return (
    <header
      data-slide-above
      className="sticky top-0 z-20 border-b border-[--border] bg-[--background]"
    >
      <div
        className={cn('mx-auto flex h-14 items-center gap-6 px-8', PAGE_WIDTH)}
      >
        {brand}
        <nav aria-label="Sections" className="flex self-stretch">
          {shown.map((group) => {
            const here = group === open;
            return (
              <NavRow
                key={group.items[0].id}
                link={group.items[0]}
                current={here && 'true'}
                onOpen={onOpen}
                className={cn(
                  'relative flex items-center gap-1.5 whitespace-nowrap px-3 text-sm transition-colors focus-visible:text-white focus-visible:underline focus-visible:outline-none',
                  here
                    ? 'text-white after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-brand-400'
                    : 'text-[--muted] hover:text-white',
                  group.out &&
                    'mr-3 pr-6 before:absolute before:inset-y-4 before:right-0 before:border-r before:border-[--border]'
                )}
              >
                {group.out && (
                  <BiChevronLeft aria-hidden className="-ml-1 h-4 w-4" />
                )}
                {group.label ?? group.items[0].title}
                {!here && <Mark text={group.items.find((i) => i.mark)?.mark} />}
              </NavRow>
            );
          })}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {actions}
        </div>
      </div>
      {open && open.items.length > 1 && (
        <nav
          aria-label={open.label}
          className={cn(
            'mx-auto flex h-12 items-center gap-1 border-t border-[--border] px-5',
            PAGE_WIDTH
          )}
        >
          {open.items.map((item) => (
            <NavRow
              key={item.id}
              link={item}
              current={item.id === current && 'page'}
              onOpen={onOpen}
              className={cn(
                'flex h-8 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm transition-colors hover:text-white focus-visible:bg-[--subtle] focus-visible:text-white focus-visible:outline-none',
                item.id === current
                  ? 'bg-[--subtle-highlight] text-white'
                  : 'text-[--muted]'
              )}
            >
              {item.title}
              <Mark text={item.mark} />
            </NavRow>
          ))}
        </nav>
      )}
    </header>
  );
}
