import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { useState, useEffect } from 'react';
import {
  ServiceCapability,
  ServiceId,
} from '../../../../../../core/src/utils/constants';
import {
  ACCOUNT_CATEGORIES,
  ACCOUNT_CATEGORY,
  POPULAR_ACCOUNTS,
  SERVICE_GROUPS,
} from '@/lib/services';
import { ServiceLogo } from '../../../shared/service-logo';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  DndContext,
  useSensors,
  PointerSensor,
  TouchSensor,
  useSensor,
} from '@dnd-kit/core';
import { Button, IconButton } from '@aiostreams/ui/button';
import { FiSettings, FiSearch } from 'react-icons/fi';
import { Grip } from '@/components/shared/sortable-rows';
import { TextInput } from '@aiostreams/ui/text-input';
import { cn } from '@aiostreams/ui/core/styling';
import { Switch } from '@aiostreams/ui/switch';
import { Modal } from '@aiostreams/ui/modal';
import { Alert } from '@aiostreams/ui/alert';
import { KeyField, canVerify, verifyWith } from '../../../shared/key-field';
import TemplateOption, {
  EndpointTestSummary,
  type EndpointTestResult,
} from '../../../shared/template-option';
import MarkdownLite from '../../../shared/markdown-lite';
import { Tooltip } from '@aiostreams/ui/tooltip';
import { BiChevronDown, BiTestTube } from 'react-icons/bi';
import type {
  QbittorrentTest,
  StatusResponse,
  UserData,
} from '@aiostreams/core';
import { api } from '@/lib/api';

type ConfiguredService = Exclude<UserData['services'], undefined>[number];
type CapabilityToggles = NonNullable<ConfiguredService['capabilities']>;

/** Turned off, an account stays on the list as long as it has its credentials. */
const isMine = (service: ConfiguredService) =>
  service.enabled || Object.values(service.credentials ?? {}).some(Boolean);

export function StreamServices() {
  const { status } = useStatus();
  if (!status) return null;
  const { setUserData, userData } = useUserData();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalService, setModalService] = useState<ServiceId | null>(null);
  const [modalValues, setModalValues] = useState<Record<string, any>>({});
  const [modalCapabilities, setModalCapabilities] = useState<
    CapabilityToggles | undefined
  >();
  const [isDragging, setIsDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expanded, setExpanded] = useState<string[]>([]);

  function handleDragEnd(event: any) {
    const { active, over } = event;
    if (!over) return;
    if (active.id !== over.id) {
      setUserData((prev) => {
        const services = prev.services ?? [];
        const oldIndex = services.findIndex((s) => s.id === active.id);
        const newIndex = services.findIndex((s) => s.id === over.id);
        const newServices = arrayMove(services, oldIndex, newIndex);
        return { ...prev, services: newServices };
      });
    }
    setIsDragging(false);
  }

  function handleDragStart() {
    setIsDragging(true);
  }

  const handleServiceClick = (service: ServiceId) => {
    setModalService(service);
    const svc = userData.services?.find((s) => s.id === service);
    setModalValues(svc?.credentials || {});
    setModalCapabilities(svc?.capabilities);
    setModalOpen(true);
  };

  const handleModalClose = () => {
    setModalOpen(false);
    setModalService(null);
    setModalValues({});
    setModalCapabilities(undefined);
  };

  const handleModalSubmit = (
    values: Record<string, any>,
    capabilities: CapabilityToggles | undefined
  ) => {
    setUserData((prev) => {
      const services = prev.services ?? [];
      const saved = services.find((s) => s.id === modalService);
      if (!saved) return prev;
      const next = {
        ...saved,
        enabled: true,
        credentials: values,
        capabilities,
      };
      if (isMine(saved)) {
        return {
          ...prev,
          services: services.map((s) => (s === saved ? next : s)),
        };
      }
      // A new one joins at the bottom of the priority list.
      const others = services.filter((s) => s !== saved);
      return {
        ...prev,
        services: [
          ...others.filter(isMine),
          next,
          ...others.filter((s) => !isMine(s)),
        ],
      };
    });
    handleModalClose();
  };

  const handleRemove = () => {
    setUserData((prev) => ({
      ...prev,
      services: (prev.services ?? []).map((s) =>
        s.id === modalService
          ? { id: s.id, enabled: false, credentials: {} }
          : s
      ),
    }));
    handleModalClose();
  };

  useEffect(() => {
    const allServiceIds: ServiceId[] = Object.keys(
      status.settings.services
    ) as ServiceId[];
    const currentServices = userData.services ?? [];
    let filtered = currentServices.filter((s) => allServiceIds.includes(s.id));
    const missing = allServiceIds.filter(
      (id) => !filtered.some((s) => s.id === id)
    );
    if (missing.length > 0 || filtered.length !== currentServices.length) {
      const toAdd = missing.map((id) => ({
        id,
        enabled: false,
        credentials: {},
      }));
      setUserData((prev: any) => ({
        ...prev,
        services: [...filtered, ...toAdd],
      }));
    }
  }, [status.settings.services, userData.services]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 8 },
    })
  );

  useEffect(() => {
    function preventTouchMove(e: TouchEvent) {
      if (isDragging) e.preventDefault();
    }
    function handleDragEndDoc() {
      setIsDragging(false);
    }
    if (isDragging) {
      document.body.addEventListener('touchmove', preventTouchMove, {
        passive: false,
      });
      document.addEventListener('pointerup', handleDragEndDoc);
      document.addEventListener('touchend', handleDragEndDoc);
    } else {
      document.body.removeEventListener('touchmove', preventTouchMove);
    }
    return () => {
      document.body.removeEventListener('touchmove', preventTouchMove);
      document.removeEventListener('pointerup', handleDragEndDoc);
      document.removeEventListener('touchend', handleDragEndDoc);
    };
  }, [isDragging]);

  const invalidServices =
    userData.services
      ?.filter((service) => {
        const svcMeta = status.settings.services[service.id];
        if (!svcMeta || svcMeta.disabled) return false;
        return (
          service.enabled &&
          svcMeta.credentials.some(
            (cred) => !service.credentials?.[cred.id] && cred.required
          )
        );
      })
      .map((service) => status.settings.services[service.id]?.name) ?? [];

  const services = (userData.services ?? []).filter(
    (service) => status.settings.services[service.id]
  );
  const mine = services.filter(isMine);

  const query = searchQuery.trim().toLowerCase();
  const found = services.filter((service) => {
    const meta = status.settings.services[service.id]!;
    return [meta.name, meta.shortName].some((name) =>
      name?.toLowerCase().includes(query)
    );
  });

  const rowProps = (service: ConfiguredService): ServiceItemProps => ({
    service,
    meta: status.settings.services[service.id]!,
    added: isMine(service),
    onEdit: () => handleServiceClick(service.id),
    onToggleEnabled: (enabled) =>
      setUserData((prev) => ({
        ...prev,
        services: (prev.services ?? []).map((s) =>
          s.id === service.id ? { ...s, enabled } : s
        ),
      })),
  });

  const listClass =
    'divide-y divide-[--border] overflow-hidden rounded-xl bg-gray-950';

  return (
    <>
      {invalidServices.length > 0 && (
        <Alert
          intent="alert"
          title="Missing Credentials"
          description={
            <>
              The following services are missing credentials:
              <div className="flex flex-col gap-1 mt-2">
                {invalidServices.map((service) => (
                  <div key={service} className="flex items-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-current mr-2" />
                    {service}
                  </div>
                ))}
              </div>
            </>
          }
        />
      )}

      <TextInput
        placeholder="Search accounts"
        leftIcon={<FiSearch className="w-4 h-4 text-[--muted]" />}
        value={searchQuery}
        onValueChange={setSearchQuery}
      />

      {query ? (
        found.length > 0 ? (
          <ul className={listClass}>
            {found.map((service) => (
              <li key={service.id}>
                <ServiceItemRow {...rowProps(service)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-[--muted]">
            No account with that name.
          </p>
        )
      ) : (
        <>
          {mine.length > 0 && (
            <AccountSection
              title="Priority"
              description={
                mine.length > 1
                  ? 'When several accounts have the same file, the top one is used. Drag to change the order.'
                  : 'The accounts you use. Add another to choose which goes first.'
              }
            >
              <DndContext
                modifiers={[restrictToVerticalAxis]}
                onDragEnd={handleDragEnd}
                onDragStart={handleDragStart}
                sensors={sensors}
              >
                <SortableContext
                  items={mine.map((service) => service.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <ul className={listClass}>
                    {mine.map((service) => (
                      <SortableServiceItem
                        key={service.id}
                        {...rowProps(service)}
                        sortable={mine.length > 1}
                      />
                    ))}
                  </ul>
                </SortableContext>
              </DndContext>
            </AccountSection>
          )}

          {ACCOUNT_CATEGORIES.map(({ id, label, description }) => {
            const others = services.filter(
              (service) =>
                ACCOUNT_CATEGORY[service.id] === id && !isMine(service)
            );
            if (others.length === 0) return null;
            // One that can't be used here is not worth a first look.
            const popular = POPULAR_ACCOUNTS.flatMap((popularId) =>
              others.filter(
                (service) =>
                  service.id === popularId &&
                  !status.settings.services[popularId]?.disabled
              )
            );
            const rest = others.filter((service) => !popular.includes(service));
            const open = expanded.includes(id) || popular.length === 0;
            return (
              <AccountSection key={id} title={label} description={description}>
                <ul className={listClass}>
                  {[...popular, ...(open ? rest : [])].map((service) => (
                    <li key={service.id}>
                      <ServiceItemRow {...rowProps(service)} />
                    </li>
                  ))}
                  {popular.length > 0 && rest.length > 0 && (
                    <li>
                      <button
                        type="button"
                        aria-expanded={open}
                        className="flex w-full items-center justify-center gap-1.5 px-3 py-3 text-sm text-[--muted] transition-colors hover:bg-[--subtle] hover:text-white"
                        onClick={() =>
                          setExpanded((prev) =>
                            open ? prev.filter((e) => e !== id) : [...prev, id]
                          )
                        }
                      >
                        {open ? 'See less' : `See ${rest.length} more`}
                        <BiChevronDown
                          className={cn('text-lg', open && 'rotate-180')}
                        />
                      </button>
                    </li>
                  )}
                </ul>
              </AccountSection>
            );
          })}
        </>
      )}

      <ServiceModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        serviceId={modalService}
        values={modalValues}
        capabilities={modalCapabilities}
        onSubmit={handleModalSubmit}
        onRemove={
          services.some((s) => s.id === modalService && isMine(s))
            ? handleRemove
            : undefined
        }
        onClose={handleModalClose}
      />
    </>
  );
}

function AccountSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 pt-2">
      <div>
        <h3 className="text-sm font-medium text-white">{title}</h3>
        {description && <p className="text-sm text-[--muted]">{description}</p>}
      </div>
      {children}
    </section>
  );
}

type ServiceItemProps = {
  service: ConfiguredService;
  meta: Exclude<StatusResponse['settings']['services'][ServiceId], undefined>;
  /** In use or filled in, rather than one to choose. */
  added: boolean;
  onEdit: () => void;
  onToggleEnabled: (v: boolean) => void;
  dragHandleProps?: { attributes: any; listeners: any };
};

function ServiceItemRow({
  service,
  meta,
  added,
  onEdit,
  onToggleEnabled,
  dragHandleProps,
}: ServiceItemProps) {
  const credentialsForced = meta.credentials.every((cred) => cred.forced);
  const unavailable = !!meta.disabled;
  const disableEdit =
    unavailable || (credentialsForced && meta.capabilities.length < 2);

  return (
    <div className="relative flex items-center gap-3 bg-gray-950 px-3 py-3">
      {dragHandleProps && (
        <Grip
          aria-label={`Move ${meta.name}`}
          {...dragHandleProps.attributes}
          {...dragHandleProps.listeners}
        />
      )}
      <ServiceLogo serviceId={service.id} shortName={meta.shortName} />
      <div className="flex-1 flex flex-col justify-center min-w-0">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="truncate text-sm font-medium text-white">
            {meta?.name || service.id}
          </span>
          {SERVICE_GROUPS.filter(
            ({ id }) =>
              meta.capabilities.length > 1 && meta.capabilities.includes(id)
          ).map(({ id, label }) => {
            const turnedOff = service.capabilities?.[id] === false;
            return (
              <span
                key={id}
                title={turnedOff ? `${label} turned off` : undefined}
                className={cn(
                  'shrink-0 text-xs text-[--muted]',
                  turnedOff && 'line-through'
                )}
              >
                {label}
              </span>
            );
          })}
        </div>
        {(meta.disabled || !added) && (
          <span
            className={cn(
              'text-xs text-[--muted] font-normal',
              unavailable ? 'line-clamp-2' : 'line-clamp-1'
            )}
          >
            <MarkdownLite>{meta.disabled ?? meta.signUpText}</MarkdownLite>
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {added ? (
          <>
            <Switch
              aria-label={`Use ${meta.name}`}
              value={!unavailable && !!service.enabled}
              onValueChange={onToggleEnabled}
              disabled={credentialsForced || unavailable}
            />
            <IconButton
              aria-label={`Configure ${meta.name}`}
              intent="gray-outline"
              size="sm"
              onClick={onEdit}
              disabled={disableEdit}
              icon={<FiSettings />}
            />
          </>
        ) : (
          <Button
            aria-label={`Add ${meta.name}`}
            intent="gray-outline"
            size="sm"
            onClick={onEdit}
            disabled={disableEdit}
          >
            Add
          </Button>
        )}
      </div>
    </div>
  );
}

function SortableServiceItem({
  sortable,
  ...row
}: ServiceItemProps & { sortable: boolean }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.service.id, disabled: !sortable });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <li ref={setNodeRef} style={style}>
      <ServiceItemRow
        {...row}
        dragHandleProps={sortable ? { attributes, listeners } : undefined}
      />
    </li>
  );
}

function summarise(test: QbittorrentTest): EndpointTestResult {
  if (!test.ok) {
    return { ok: false, title: "Couldn't connect", description: test.error };
  }
  const n = test.torrents;
  return {
    ok: true,
    title: `Connected to qBittorrent ${test.version}`,
    description: `It holds ${n} torrent${n === 1 ? '' : 's'} added from here.`,
  };
}

function QbittorrentTestButton({
  values,
  onResult,
}: {
  values: Record<string, any>;
  onResult: (result: EndpointTestResult | null) => void;
}) {
  const [testing, setTesting] = useState(false);

  const test = async () => {
    setTesting(true);
    onResult(null);
    try {
      const result = await api<QbittorrentTest>(
        'POST /debrid/qbittorrent/test',
        {
          body: {
            url: values.url,
            username: values.username,
            password: values.password ?? '',
          },
        }
      );
      onResult(summarise(result));
    } catch (err) {
      onResult(
        summarise({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        })
      );
    } finally {
      setTesting(false);
    }
  };

  return (
    <Tooltip
      trigger={
        <IconButton
          type="button"
          intent="gray-subtle"
          icon={<BiTestTube />}
          onClick={test}
          loading={testing}
          disabled={!values.url || !values.username || testing}
          aria-label="Test connection"
          className="shrink-0"
        />
      }
    >
      Test connection
    </Tooltip>
  );
}

function ServiceModal({
  open,
  onOpenChange,
  serviceId,
  values,
  capabilities,
  onSubmit,
  onRemove,
  onClose,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  serviceId: ServiceId | null;
  values: Record<string, any>;
  capabilities: CapabilityToggles | undefined;
  onSubmit: (
    v: Record<string, any>,
    capabilities: CapabilityToggles | undefined
  ) => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const { status } = useStatus();
  const [localValues, setLocalValues] = useState<Record<string, any>>({});
  const [localCapabilities, setLocalCapabilities] = useState<CapabilityToggles>(
    {}
  );
  const [testResult, setTestResult] = useState<EndpointTestResult | null>(null);

  useEffect(() => {
    if (open) {
      setLocalValues(values);
      setLocalCapabilities(capabilities ?? {});
      setTestResult(null);
    }
  }, [open, values, capabilities]);

  if (!status || !serviceId) return null;
  const meta = status.settings.services[serviceId]!;
  const credentials = meta.credentials || [];
  const choices = SERVICE_GROUPS.filter(({ id }) =>
    meta.capabilities.includes(id)
  );
  const onCount = choices.filter(
    ({ id }) => localCapabilities[id] !== false
  ).length;

  const setCapability = (capability: ServiceCapability, on: boolean) =>
    setLocalCapabilities((prev) => {
      const next = { ...prev };
      if (on) delete next[capability];
      else next[capability] = false;
      return next;
    });

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Configure ${meta.name}`}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(
            localValues,
            Object.keys(localCapabilities).length > 0
              ? localCapabilities
              : undefined
          );
        }}
      >
        {credentials.map((opt) => {
          const tested = serviceId === 'qbittorrent' && opt.id === 'url';
          const field = (
            <TemplateOption
              option={{
                ...opt,
                required: false,
                description: tested ? '' : opt.description,
              }}
              value={opt.forced || opt.default || localValues[opt.id]}
              onChange={(v) => {
                setTestResult(null);
                setLocalValues((prev) => ({
                  ...prev,
                  [opt.id]: v || undefined,
                }));
              }}
            />
          );
          if (canVerify(serviceId, opt.id) && !opt.forced) {
            return (
              <KeyField
                key={opt.id}
                label={opt.name}
                value={localValues[opt.id] ?? opt.default}
                onValueChange={(v) =>
                  setLocalValues((prev) => ({
                    ...prev,
                    [opt.id]: v || undefined,
                  }))
                }
                verify={verifyWith(serviceId)}
                help={
                  opt.description && (
                    <MarkdownLite>{opt.description}</MarkdownLite>
                  )
                }
              />
            );
          }
          if (tested) {
            return (
              <div key={opt.id}>
                <div className="flex items-end gap-2">
                  <div className="flex-1 min-w-0">{field}</div>
                  <QbittorrentTestButton
                    values={localValues}
                    onResult={setTestResult}
                  />
                </div>
                {opt.description && (
                  <div className="text-xs text-[--muted] mt-1">
                    <MarkdownLite>{opt.description}</MarkdownLite>
                  </div>
                )}
              </div>
            );
          }
          return (
            <div key={opt.id} className="space-y-2">
              {field}
              {serviceId === 'qbittorrent' &&
                opt.id === 'password' &&
                testResult && <EndpointTestSummary result={testResult} />}
            </div>
          );
        })}
        {choices.length > 1 && (
          <section className="space-y-1.5">
            <h3 className="text-xs font-medium text-[--muted]">Use for</h3>
            <ul className="divide-y divide-gray-800 overflow-hidden rounded-md border border-gray-800">
              {choices.map(({ id, label }) => {
                const on = localCapabilities[id] !== false;
                return (
                  <li
                    key={id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5"
                  >
                    <span className="text-sm">{label}</span>
                    <Switch
                      aria-label={label}
                      value={on}
                      disabled={on && onCount === 1}
                      onValueChange={(v) => setCapability(id, v)}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <div className="flex gap-2">
          <Button
            type="button"
            className="w-full"
            intent="primary-outline"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" className="w-full">
            Save
          </Button>
        </div>
        {onRemove && (
          <Button
            type="button"
            className="w-full"
            intent="alert-subtle"
            onClick={onRemove}
          >
            Remove account
          </Button>
        )}
      </form>
    </Modal>
  );
}
