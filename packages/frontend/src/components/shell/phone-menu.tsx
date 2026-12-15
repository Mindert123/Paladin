import type React from 'react';
import type { IconType } from 'react-icons';
import { useStatus } from '@/context/status';
import { NavIconButton } from './header';

export function Brand({
  logo,
  title,
  subtitle,
}: {
  logo: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex min-w-0 max-w-52 items-center gap-3 whitespace-nowrap">
      <img src={logo} alt="" className="h-8 w-8 shrink-0 object-contain" />
      <div className="min-w-0 md:max-lg:sr-only">
        <p className="truncate text-sm font-medium text-white">{title}</p>
        <p className="truncate text-xs text-[--muted]">{subtitle}</p>
      </div>
    </div>
  );
}

/** What the top bar ends with, below the page list. */
export function MenuFooter({
  items,
}: {
  items: {
    label: string;
    icon: IconType;
    onClick: (e: React.MouseEvent) => void;
  }[];
}) {
  return (
    <div>
      {items.map(({ label, icon: Icon, onClick }) => (
        <button
          key={label}
          type="button"
          onClick={onClick}
          className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-base text-gray-300 hover:bg-[--subtle] focus-visible:bg-[--subtle] focus-visible:outline-none"
        >
          <Icon className="h-[18px] w-[18px] shrink-0 text-[--muted]" />
          {label}
        </button>
      ))}
    </div>
  );
}

/** A phone's list of pages, as a screen of its own. */
export function PhoneMenu({
  backLabel,
  onBack,
  brand,
  children,
}: {
  backLabel: string;
  onBack: () => void;
  brand: React.ReactNode;
  children: React.ReactNode;
}) {
  const { status } = useStatus();
  const version = status?.channel === 'nightly' ? 'nightly' : status?.tag;
  return (
    <div className="space-y-6 px-4 pb-10">
      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-1 bg-[--background] px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
        <NavIconButton icon="back" label={backLabel} onClick={onBack} />
        <div className="min-w-0 flex-1">{brand}</div>
      </div>
      {children}
      {version && <p className="px-4 text-xs text-[--muted]">{version}</p>}
    </div>
  );
}
