import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { MoreVerticalIcon } from 'lucide-react';
import type { ManagedAddon } from '@aiostreams/core';
import { Alert } from '@aiostreams/ui/alert';
import { Button, IconButton } from '@aiostreams/ui/button';
import { relativeTime } from '@aiostreams/ui/core/format';
import { cn } from '@aiostreams/ui/core/styling';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@aiostreams/ui/dropdown-menu';
import { LoadingSpinner } from '@aiostreams/ui/loading-spinner';
import { Modal } from '@aiostreams/ui/modal';
import { Switch } from '@aiostreams/ui/switch';
import {
  SortableList,
  SortableRow,
  useSortableRows,
} from '@/components/shared/sortable-rows';
import { useMenu } from '@/context/menu';
import { fetchNuvioBackups } from '@/lib/api';
import { copy } from '../nuvio/nuvio-link';
import { Avatar } from '../nuvio/push';
import { messageOf, NameDialog, type Naming } from '../setups/dialogs';
import type { Draft } from './change-dialog';
import { hostOf, type AddonList, type Manager } from './use-addon-manager';

export function AddonLogo({
  addon,
  manager,
  className,
}: {
  addon: ManagedAddon;
  manager: Manager;
  className?: string;
}) {
  const logo = manager.infoOf(addon)?.logo;
  const [broken, setBroken] = React.useState<string>();
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-800 text-sm font-medium text-gray-200',
        className
      )}
    >
      {logo && logo !== broken ? (
        <img
          src={logo}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
          onError={() => setBroken(logo)}
        />
      ) : (
        manager.nameOf(addon).slice(0, 1).toUpperCase()
      )}
    </span>
  );
}

function EarlierVersions({
  list,
  manager,
  onClose,
}: {
  list: AddonList;
  manager: Manager;
  onClose: () => void;
}) {
  const { data, error } = useQuery({
    queryKey: ['nuvio-backups', list.id],
    queryFn: () => fetchNuvioBackups(list),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  return (
    <Modal
      open
      onOpenChange={(open) => !open && !manager.busy && onClose()}
      title="Earlier versions"
      description="Paladin keeps the list as it was before each of its last 20 changes."
    >
      {error ? (
        <Alert intent="alert" description={messageOf(error)} />
      ) : !data ? (
        <LoadingSpinner />
      ) : !data.length ? (
        <p className="text-sm text-[--muted]">Nothing was changed here yet.</p>
      ) : (
        <ul className="divide-y divide-[--border]">
          {data.map((version) => (
            <li
              key={version.id}
              className="flex items-center justify-between gap-4 py-3"
            >
              <span className="text-sm text-white">
                {relativeTime(version.createdAt)}
                <span className="text-[--muted]">
                  {' '}
                  · {version.count} {version.count === 1 ? 'addon' : 'addons'}
                </span>
              </span>
              <Button
                size="sm"
                intent="gray-outline"
                disabled={manager.busy}
                onClick={() =>
                  void manager
                    .restore([version.id], 'Put back')
                    .then((ok) => ok && onClose())
                }
              >
                Put back
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

/** A profile's addons, to edit. */
export function ProfileAddons({
  list,
  manager,
  onDraft,
}: {
  list: AddonList;
  manager: Manager;
  /** Opens the dialog that can do it on more profiles too. */
  onDraft: (draft: Draft) => void;
}) {
  const { setPage } = useMenu();
  const { busy, setups, infoOf, nameOf, change, changeList, check } = manager;
  const [naming, setNaming] = React.useState<Naming | null>(null);
  const [versions, setVersions] = React.useState(false);
  const { addons, owner, sharedWith } = list;
  const here = [list.id];

  const rows = useSortableRows(addons, (next) => {
    if (busy) return;
    void changeList(
      list,
      next,
      { op: 'order', keys: next.map((a) => a.key) },
      'Moved'
    );
  });

  const about = (addon: ManagedAddon) =>
    [
      setups.find((s) => s.id === addon.setup)?.label,
      hostOf(addon.url),
      infoOf(addon)?.version && `v${infoOf(addon)?.version}`,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar profile={owner} style={{ width: 48, height: 48 }} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-medium text-white">
            {owner.name}
          </h2>
          <p className="truncate text-sm text-[--muted]">{list.identity}</p>
        </div>
        <div className="flex gap-2">
          <Button
            intent="white"
            disabled={busy}
            onClick={() => onDraft({ op: 'add', targets: here })}
          >
            Add an addon
          </Button>
          <DropdownMenu
            align="end"
            trigger={
              <IconButton
                intent="gray-outline"
                icon={<MoreVerticalIcon className="h-4 w-4" />}
                aria-label={`More for ${owner.name}`}
                disabled={busy}
              />
            }
          >
            {setups.length > 0 && (
              <DropdownMenuItem
                onSelect={() =>
                  onDraft({
                    op: 'setup',
                    targets: here,
                    setup: addons.find((a) => a.setup)?.setup,
                  })
                }
              >
                Choose its setup
              </DropdownMenuItem>
            )}
            {manager.lists.length > 1 && (
              <DropdownMenuItem
                onSelect={() =>
                  onDraft({ op: 'copy', targets: [], from: list.id })
                }
              >
                Copy this list to other profiles
              </DropdownMenuItem>
            )}
            {addons.length > 0 && (
              <DropdownMenuItem
                onSelect={() =>
                  void change([list], { op: 'reinstall' }, 'Reinstalled')
                }
              >
                Reinstall all addons
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => void check(addons)}>
              Check all addons
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setVersions(true)}>
              Earlier versions
            </DropdownMenuItem>
          </DropdownMenu>
        </div>
      </div>

      {sharedWith.length > 0 && (
        <Alert
          intent="info"
          description={`${sharedWith.map((p) => p.name).join(', ')} ${sharedWith.length > 1 ? 'use' : 'uses'} this list too, so what you change here changes there as well. You can turn that off in Nuvio.`}
        />
      )}

      {!addons.length && (
        <p className="rounded-xl bg-gray-950 p-5 text-sm text-[--muted]">
          There are no addons on this profile yet.
        </p>
      )}
      <SortableList rows={rows}>
        {addons.map((addon, index) => {
          const info = infoOf(addon);
          const name = nameOf(addon);
          return (
            <SortableRow key={rows.keyAt(index)} id={rows.keyAt(index)}>
              <div className="flex w-full min-w-0 items-center gap-3">
                <AddonLogo
                  addon={addon}
                  manager={manager}
                  className={cn(!addon.enabled && 'opacity-40')}
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'truncate text-sm font-medium',
                      addon.enabled ? 'text-white' : 'text-[--muted]'
                    )}
                  >
                    {name}
                  </p>
                  <p className="truncate text-sm text-[--muted]">
                    {info?.state === 'down' && (
                      <span className="text-red-300">Does not answer · </span>
                    )}
                    {about(addon)}
                  </p>
                </div>
                <Switch
                  aria-label={`${name} is on`}
                  value={addon.enabled}
                  disabled={busy}
                  containerClass="shrink-0"
                  fieldClass="w-fit"
                  onValueChange={(enabled) =>
                    void changeList(
                      list,
                      addons.map((a) =>
                        a.key === addon.key ? { ...a, enabled } : a
                      ),
                      { op: 'enable', key: addon.key, enabled },
                      `${name} is ${enabled ? 'on' : 'off'}`
                    )
                  }
                />
                <DropdownMenu
                  align="end"
                  trigger={
                    <IconButton
                      size="sm"
                      intent="gray-basic"
                      icon={<MoreVerticalIcon className="h-4 w-4" />}
                      aria-label={`More for ${name}`}
                      disabled={busy}
                    />
                  }
                >
                  {addon.setup ? (
                    <DropdownMenuItem onSelect={() => setPage('setups')}>
                      Go to my setups
                    </DropdownMenuItem>
                  ) : (
                    info?.configurable && (
                      <DropdownMenuItem
                        onSelect={() =>
                          window.open(
                            addon.url
                              .split('?')[0]
                              .replace(
                                /(\/manifest\.json|\/)?$/i,
                                '/configure'
                              ),
                            '_blank',
                            'noopener,noreferrer'
                          )
                        }
                      >
                        Configure
                      </DropdownMenuItem>
                    )
                  )}
                  <DropdownMenuItem
                    onSelect={() =>
                      setNaming({
                        ...{ title: 'Rename', name, action: 'Rename' },
                        help: 'What Nuvio calls it on this profile.',
                        submit: async (next) => {
                          await change(
                            [list],
                            { op: 'rename', key: addon.key, name: next },
                            'Renamed'
                          );
                        },
                      })
                    }
                  >
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() =>
                      onDraft({ op: 'replace', targets: here, key: addon.key })
                    }
                  >
                    Replace its link
                  </DropdownMenuItem>
                  {manager.lists.length > 1 && (
                    <DropdownMenuItem
                      onSelect={() =>
                        onDraft(
                          addon.setup
                            ? { op: 'setup', targets: [], setup: addon.setup }
                            : { op: 'add', targets: [], url: addon.url }
                        )
                      }
                    >
                      Put on other profiles
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onSelect={() =>
                      void change(
                        [list],
                        { op: 'reinstall', key: addon.key },
                        `${name} is reinstalled`
                      )
                    }
                  >
                    Reinstall
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void check([addon])}>
                    Check it
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => void copy(addon.url, 'Link')}
                  >
                    Copy its link
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={index === 0}
                    onSelect={() => rows.move(index, index - 1)}
                  >
                    Move up
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={index === addons.length - 1}
                    onSelect={() => rows.move(index, index + 1)}
                  >
                    Move down
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-red-300"
                    onSelect={() =>
                      void change(
                        [list],
                        { op: 'remove', key: addon.key },
                        `${name} is removed`
                      )
                    }
                  >
                    Remove
                  </DropdownMenuItem>
                </DropdownMenu>
              </div>
            </SortableRow>
          );
        })}
      </SortableList>

      {naming && <NameDialog naming={naming} onClose={() => setNaming(null)} />}
      {versions && (
        <EarlierVersions
          list={list}
          manager={manager}
          onClose={() => setVersions(false)}
        />
      )}
    </div>
  );
}
