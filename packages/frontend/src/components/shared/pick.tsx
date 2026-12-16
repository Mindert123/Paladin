import type { ReactNode } from 'react';
import { CheckIcon } from 'lucide-react';
import { cn } from '@aiostreams/ui/core/styling';

/** A card that is a checkbox, or a radio button when it has a group. */
export function Pick({
  selected,
  onSelect,
  group,
  icon,
  title,
  tag,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  group?: string;
  icon?: ReactNode;
  title: string;
  tag?: string;
  children?: ReactNode;
}) {
  return (
    <label
      className={cn(
        'relative flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors',
        children ? 'items-start' : 'items-center',
        'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500',
        selected
          ? 'border-brand-500/70 bg-brand-500/10'
          : 'border-gray-700/70 bg-gray-800/40 hover:border-gray-600 hover:bg-gray-800/70'
      )}
    >
      <input
        type={group ? 'radio' : 'checkbox'}
        name={group}
        checked={selected}
        onChange={onSelect}
        aria-label={title}
        className="sr-only"
      />
      <span
        aria-hidden
        className={cn(
          'flex h-5 w-5 shrink-0 items-center justify-center border transition-colors',
          children && 'mt-0.5',
          group ? 'rounded-full' : 'rounded',
          selected
            ? 'border-brand-500 bg-brand-500 text-gray-950'
            : 'border-gray-600'
        )}
      >
        {selected && <CheckIcon className="h-3.5 w-3.5" />}
      </span>
      {icon}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-white">{title}</span>
          {tag && (
            <span className="rounded bg-brand-500/20 px-1.5 py-1 text-[11px] font-medium leading-none text-[--brand]">
              {tag}
            </span>
          )}
        </div>
        {children}
      </div>
    </label>
  );
}
