import type React from 'react';
import type { IconType } from 'react-icons';
import { BiChevronRight } from 'react-icons/bi';

export interface NavItem {
  id: string;
  title: string;
  icon: IconType;
  /** Opens in a new tab on a modified click. */
  href?: string;
  /** Shows a dot, described by this text. */
  mark?: string;
}

export interface NavGroup {
  label?: string;
  /** Leads out of what the other groups are about. */
  out?: boolean;
  items: NavItem[];
}

const opensElsewhere = (e: React.MouseEvent) =>
  e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0;

export function NavRow({
  link,
  current,
  onOpen,
  className,
  children,
}: {
  link: NavItem;
  current?: false | 'page' | 'true';
  onOpen: (id: string) => void;
  className: string;
  children: React.ReactNode;
}) {
  const shared = { 'aria-current': current || undefined, className };
  return link.href ? (
    <a
      href={link.href}
      onClick={(e) => {
        if (opensElsewhere(e)) return;
        e.preventDefault();
        onOpen(link.id);
      }}
      {...shared}
    >
      {children}
    </a>
  ) : (
    <button type="button" onClick={() => onOpen(link.id)} {...shared}>
      {children}
    </button>
  );
}

/** Pages as rows, where the top bar has no room. */
export function NavList({
  groups,
  onOpen,
}: {
  groups: NavGroup[];
  onOpen: (id: string) => void;
}) {
  return (
    <nav className="flex flex-col gap-6">
      {groups.map(
        (group, index) =>
          group.items.length > 0 && (
            <div key={group.label ?? index} className="space-y-2">
              {group.label && (
                <p className="px-1 text-sm text-[--muted]">{group.label}</p>
              )}
              <ul className="divide-y divide-[--border] overflow-hidden rounded-xl bg-gray-950">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <NavRow
                      link={item}
                      onOpen={onOpen}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-base text-gray-200 transition-colors hover:bg-[--subtle] focus-visible:bg-[--subtle] focus-visible:outline-none"
                    >
                      <item.icon className="h-[18px] w-[18px] shrink-0 text-[--muted]" />
                      <span className="min-w-0 flex-1 truncate">
                        {item.title}
                      </span>
                      {item.mark && (
                        <span
                          role="img"
                          aria-label={item.mark}
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400"
                        />
                      )}
                      <BiChevronRight className="h-4 w-4 shrink-0 text-[--muted]" />
                    </NavRow>
                  </li>
                ))}
              </ul>
            </div>
          )
      )}
    </nav>
  );
}
