import React from 'react';
import { BiChevronLeft, BiMenu, BiSearch } from 'react-icons/bi';
import { cn } from '@aiostreams/ui/core/styling';

export function SearchButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="rounded-full p-2 text-[--muted] hover:text-white"
    >
      <BiSearch className="h-5 w-5" />
    </button>
  );
}

export function NavIconButton({
  icon,
  label,
  onClick,
}: {
  icon: 'menu' | 'back';
  label: string;
  onClick: () => void;
}) {
  const Icon = icon === 'menu' ? BiMenu : BiChevronLeft;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="-ml-2 rounded-full p-2 text-[--muted] hover:text-white"
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}

/** A phone's header; wider screens have the top bar and a page title. */
export function ShellHeader({
  leading,
  title,
  actions,
  below,
}: {
  leading?: React.ReactNode;
  title: React.ReactNode;
  actions?: React.ReactNode;
  below?: React.ReactNode;
}) {
  return (
    <header
      data-slide-above
      className="sticky top-0 z-20 border-b border-[--border] bg-[--background]"
    >
      <div className="flex min-h-14 items-center gap-3 px-4">
        {leading}
        <h1 className="min-w-0 flex-1 truncate text-lg font-medium tracking-normal text-white lg:text-lg">
          {title}
        </h1>
        {actions && (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        )}
      </div>
      {below && <div className="-mb-px px-4">{below}</div>}
    </header>
  );
}

export function PageTitle({
  leading,
  title,
  description,
  actions,
  below,
  className,
}: {
  leading?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  below?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="flex min-w-0 gap-2">
          {leading}
          <div className="min-w-0">
            <h1 className="text-3xl font-medium tracking-normal text-white lg:text-3xl">
              {title}
            </h1>
            {description && (
              <p className="mt-2 max-w-2xl text-sm text-[--muted]">
                {description}
              </p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
      {below && <div className="mt-6">{below}</div>}
    </div>
  );
}

export const tabClass = (current: boolean) =>
  cn(
    'shrink-0 border-b-2 pb-2.5 pt-1 text-left text-sm font-medium transition-colors focus-visible:outline-none',
    current
      ? 'border-brand-400 text-white'
      : 'border-transparent text-[--muted] hover:text-white'
  );

/** Tabs under a header's title; the current one, marked `aria-current`, scrolls into view. */
export function TabRow({
  label,
  current,
  children,
}: {
  label: string;
  /** Changes whenever another tab becomes current. */
  current: string | null;
  children: React.ReactNode;
}) {
  const nav = React.useRef<HTMLElement>(null);
  // Not scrollIntoView: it also scrolls the window, cutting short a jump in progress.
  React.useEffect(() => {
    const row = nav.current;
    const tab = row?.querySelector<HTMLElement>('[aria-current]');
    if (!row || !tab) return;
    const left = tab.offsetLeft - row.offsetLeft;
    const right = left + tab.offsetWidth;
    if (left < row.scrollLeft || right > row.scrollLeft + row.clientWidth) {
      row.scrollTo({ left: left - 16, behavior: 'smooth' });
    }
  }, [current]);
  return (
    <nav
      ref={nav}
      aria-label={label}
      className="flex gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {children}
    </nav>
  );
}
