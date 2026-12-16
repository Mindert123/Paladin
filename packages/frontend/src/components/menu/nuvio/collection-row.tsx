import React from 'react';
import type { NuvioCollection } from '@aiostreams/core';
import { IconButton } from '@aiostreams/ui/button';
import { TextInput } from '@aiostreams/ui/text-input';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { FiChevronDown, FiChevronUp } from 'react-icons/fi';
import {
  LuChevronsDown,
  LuChevronsUp,
  LuFolders,
  LuTrash2,
} from 'react-icons/lu';
import { useUserData } from '@/context/userData';
import { nuvioFolderArt } from '../../../../../core/src/utils/nuvio-services';
import { Grip } from '../../shared/sortable-rows';

/** A collection in the list of the home screen, with its editor below it. */
export function CollectionRow({
  id,
  collection,
  open,
  onOpen,
  onRename,
  onMove,
  onRemove,
  children,
}: {
  /** What it is dragged by. */
  id: string;
  collection: NuvioCollection;
  open: boolean;
  onOpen: () => void;
  onRename: (title: string) => void;
  onMove: (to: 'top' | 'bottom') => void;
  onRemove: () => void;
  /** The editor. */
  children: React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const { homeLanguage } = useUserData().userData;
  const { title, folders } = collection;
  const covers = folders.flatMap(
    (folder) => nuvioFolderArt(folder, homeLanguage).coverImageUrl ?? []
  );
  const button = (
    label: string,
    icon: React.ReactElement,
    onClick: () => void,
    className?: string
  ) => (
    <IconButton
      size="sm"
      rounded
      intent="gray-subtle"
      className={className}
      icon={icon}
      title={label}
      aria-label={`${label}: ${title}`}
      onClick={onClick}
    />
  );
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
      }}
      className="rounded-[--radius-md] border bg-[var(--background)]"
    >
      <div className="flex items-center gap-2 px-2 py-1.5 md:gap-3">
        <Grip {...attributes} {...listeners} />
        <LuFolders className="h-5 w-5 shrink-0 text-[--muted]" aria-hidden />
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-4 text-left"
          aria-expanded={open}
          onClick={onOpen}
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{title}</span>
            <span className="block truncate text-xs text-[--muted]">
              Collection · {folders.length}{' '}
              {folders.length === 1 ? 'folder' : 'folders'}
            </span>
          </span>
          <span className="hidden shrink-0 gap-1 lg:flex">
            {covers.slice(0, 5).map((cover, i) => (
              <img
                key={i}
                src={cover}
                alt=""
                loading="lazy"
                className="h-8 rounded object-cover"
              />
            ))}
          </span>
        </button>
        {button(
          'Move to top',
          <LuChevronsUp />,
          () => onMove('top'),
          'hidden md:flex'
        )}
        {button(
          'Move to bottom',
          <LuChevronsDown />,
          () => onMove('bottom'),
          'hidden md:flex'
        )}
        {button('Remove', <LuTrash2 />, onRemove)}
        {button(
          open ? 'Close' : 'Edit',
          open ? <FiChevronUp /> : <FiChevronDown />,
          onOpen
        )}
      </div>
      {open && (
        <div className="border-t border-[--border] p-4">
          <TextInput
            label="Name"
            value={title}
            maxLength={100}
            error={title ? undefined : 'Enter a name'}
            onValueChange={onRename}
          />
          {children}
        </div>
      )}
    </li>
  );
}
