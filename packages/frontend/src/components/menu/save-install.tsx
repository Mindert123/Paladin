import React from 'react';
import { Button } from '@aiostreams/ui/button';
import { TextInput } from '@aiostreams/ui/text-input';
import { applyMigrations, useUserData } from '@/context/userData';
import {
  createUserConfig,
  deleteUserConfig,
  changePassword,
  createConfigSession,
  CreateUserResponse,
} from '@/lib/api';
import { Alert } from '@aiostreams/ui/alert';
import { SettingsCard, SettingsRows } from '../shared/settings-card';
import { toast } from 'sonner';
import {
  Code2,
  CopyIcon,
  Settings2,
  DownloadIcon,
  PlusIcon,
  Rss,
  UploadIcon,
} from 'lucide-react';
import { LuChevronRight } from 'react-icons/lu';
import { Checkbox } from '@aiostreams/ui/checkbox';
import { useStatus } from '@/context/status';
import { BiCopy } from 'react-icons/bi';
import { copyToClipboard } from '@aiostreams/ui/utils/clipboard';
import { useDisclosure } from '@aiostreams/ui/hooks/disclosure';
import { Modal } from '@aiostreams/ui/modal';
import { Select } from '@aiostreams/ui/select';
import { Switch } from '@aiostreams/ui/switch';
import { TemplateExportModal } from '../shared/templates/export-modal';
import { ConfigTemplatesModal } from '../shared/templates';
import { PasswordInput } from '@aiostreams/ui/password-input';
import { useMenu } from '@/context/menu';
import {
  encodeVariantId,
  variantSelectionFromLocation,
} from '@/lib/manifest-url';
import {
  ConfirmationDialog,
  useConfirmationDialog,
} from '@aiostreams/ui/shared/confirmation-dialog';
import { UserData, VariantSelectorLocation } from '@aiostreams/core';
import { sanitiseTemplateConfig } from '../../../../core/src/utils/template-sanitise';
import { useSave } from '@/context/save';
import { LinkOfferModal, linkOfferDismissed } from './link-offer-modal';
import { VariantPills } from '@/components/shared/variant-pills';
import { useSession } from '@/context/session';
import { useQuery } from '@tanstack/react-query';
import { configProfilesQuery, linkedAccountsQuery } from '@/lib/queries';

// Reusable modal option button component
interface ModalOptionButtonProps {
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  description: string;
}

function ModalOptionButton({
  onClick,
  icon,
  title,
  description,
}: ModalOptionButtonProps) {
  return (
    <button
      onClick={onClick}
      className="group relative flex flex-col items-center gap-4 rounded-xl border-2 border-gray-700 bg-gradient-to-br from-gray-800/50 to-gray-800/30 p-6 text-center transition-all hover:border-brand-400 hover:from-brand-400/10 hover:to-brand-400/5 focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-400"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-500 text-gray-950 group-hover:scale-110">
        {icon}
      </div>
      <div>
        <h3 className="text-lg font-bold text-white">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-gray-400">
          {description}
        </p>
      </div>
    </button>
  );
}

interface AppCardProps {
  /** Brand logo image. Omit and pass `icon` for a generic (non-brand) entry. */
  logoSrc?: string;
  /** Generic icon shown when there is no `logoSrc` (e.g. API/indexer entries). */
  icon?: React.ReactNode;
  name: string;
  description: string;
  onClick: () => void;
  unofficial?: boolean;
  author?: string;
  disabled?: boolean;
  disabledReason?: string;
}

function AppCard({
  logoSrc,
  icon,
  name,
  description,
  onClick,
  unofficial,
  author,
  disabled,
  disabledReason,
}: AppCardProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors first:rounded-t-xl last:rounded-b-xl enabled:hover:bg-[--subtle] focus-visible:bg-[--subtle] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg text-brand-400">
        {logoSrc ? (
          <img src={logoSrc} alt="" className="h-full w-full object-contain" />
        ) : (
          icon
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm text-white">
          {name}
          {unofficial && (
            <span className="text-[11px] text-[--muted]">Unofficial</span>
          )}
        </span>
        <span className="block truncate text-xs text-[--muted]">
          {disabledReason ??
            (author ? `${description}, by ${author}` : description)}
        </span>
      </span>
      <LuChevronRight className="h-4 w-4 shrink-0 text-[--muted]" />
    </button>
  );
}

interface CreateConfigCardProps {
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  passwordRequirements: string[];
  newPassword: string;
  confirmNewPassword: string;
  onNewPasswordChange: (value: string) => void;
  onConfirmNewPasswordChange: (value: string) => void;
  staySignedIn: boolean | null;
  onStaySignedInChange: (value: boolean) => void;
  createLoading: boolean;
}

function CreateConfigCard({
  onSubmit,
  passwordRequirements,
  newPassword,
  confirmNewPassword,
  onNewPasswordChange,
  onConfirmNewPasswordChange,
  staySignedIn,
  onStaySignedInChange,
  createLoading,
}: CreateConfigCardProps) {
  return (
    <SettingsCard
      title="Create Configuration"
      description="Set up your personalised addon configuration"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          {passwordRequirements.length > 0 && newPassword?.length > 0 && (
            <Alert
              intent="alert"
              title="Password Requirements"
              description={
                <ul className="list-disc list-inside">
                  {passwordRequirements.map((requirement) => (
                    <li key={requirement}>{requirement}</li>
                  ))}
                </ul>
              }
            />
          )}
          <PasswordInput
            label="Password"
            id="password"
            name="new-password"
            value={newPassword}
            onValueChange={onNewPasswordChange}
            placeholder="Enter a password to protect your configuration"
            required
            autoComplete="new-password"
          />
          <div className="pt-2">
            <PasswordInput
              label="Confirm Password"
              id="confirm-password"
              name="confirm-new-password"
              value={confirmNewPassword}
              onValueChange={onConfirmNewPasswordChange}
              placeholder="Re-enter your password"
              required
              autoComplete="new-password"
            />
          </div>
          <p className="text-sm text-[--muted] mt-1">
            This is the password you will use to access and update your
            configuration later. You can change your password later using the
            Change Password option, but please remember your current password as
            it is required to make changes.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Button intent="white" type="submit" loading={createLoading} rounded>
            Create
          </Button>
          {staySignedIn !== null && (
            <Checkbox
              label="Remember me"
              fieldClass="flex w-auto gap-2"
              value={staySignedIn}
              onValueChange={(v) => onStaySignedInChange(v === true)}
            />
          )}
        </div>
      </form>
    </SettingsCard>
  );
}

type ManifestNotice = 'always' | 'significant' | 'never';
type PushBehaviour = 'ask' | 'auto' | 'never';

interface SavePreferencesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  showChanges: boolean;
  onShowChangesChange: (value: boolean) => void;
  manifestNotice: ManifestNotice;
  onManifestNoticeChange: (value: ManifestNotice) => void;
  pushBehaviour: PushBehaviour;
  onPushBehaviourChange: (value: PushBehaviour) => void;
  /**
   * Hides the push preference when there is nowhere to push to, unless it has
   * been set to something, which must stay reachable to be undone.
   */
  hasLinkedAccounts: boolean;
}

/**
 * The notice's own switches can only ever turn things off, and once off the
 * notice never appears again to turn them back on. This is where they are
 * reachable from.
 */
function SavePreferencesModal({
  open,
  onOpenChange,
  showChanges,
  onShowChangesChange,
  manifestNotice,
  onManifestNoticeChange,
  pushBehaviour,
  onPushBehaviourChange,
  hasLinkedAccounts,
}: SavePreferencesModalProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Save preferences"
      description="These apply wherever you open this configuration. Remember to save."
      contentClass="max-w-lg"
    >
      <div className="min-w-0 space-y-4">
        <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
          <div className="flex-1 pr-3">
            <div className="text-sm font-medium text-white">
              Show changes before saving
            </div>
            <div className="text-xs text-gray-400 mt-1">
              Review a diff of what you changed before it is written
            </div>
          </div>
          <Switch
            id="show-changes"
            value={showChanges}
            onValueChange={onShowChangesChange}
          />
        </div>
        <Select
          label="Manifest change notices"
          help="Some clients (e.g. Stremio) cache your manifest, so a change can need a reinstall. This is when you get told."
          value={manifestNotice}
          onValueChange={(value) =>
            onManifestNoticeChange(value as ManifestNotice)
          }
          options={[
            { value: 'always', label: 'On every change' },
            { value: 'significant', label: 'Only significant changes' },
            { value: 'never', label: 'Never' },
          ]}
        />
        {hasLinkedAccounts && (
          <Select
            label="Push to linked accounts"
            help="What happens when a saved change means your linked accounts need the update."
            value={pushBehaviour}
            onValueChange={(value) =>
              onPushBehaviourChange(value as PushBehaviour)
            }
            options={[
              { value: 'ask', label: 'Ask each time' },
              { value: 'auto', label: 'Push automatically' },
              { value: 'never', label: 'Never push' },
            ]}
          />
        )}
      </div>
    </Modal>
  );
}

interface SaveConfigCardProps {
  uuid: string;
  onCopyUuid: () => void;
  onSave: (e: React.FormEvent<HTMLFormElement>) => void;
  saveLoading: boolean;
  onOpenPreferences: () => void;
}

function SaveConfigCard({
  uuid,
  onCopyUuid,
  onSave,
  saveLoading,
  onOpenPreferences,
}: SaveConfigCardProps) {
  return (
    <SettingsCard
      id="saveConfiguration"
      title="Save Configuration"
      description="Save your configuration to your account by clicking Save below."
    >
      <div className="flex items-start gap-1">
        <Alert
          intent="info"
          isClosable={false}
          description={
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="text-md text-[--primary]">
                  Your UUID: <span className="font-bold">{uuid}</span>
                </span>
                <BiCopy
                  className="min-h-5 min-w-5 cursor-pointer"
                  onClick={onCopyUuid}
                />
              </div>
              <p className="text-sm text-[--muted]">
                Save your UUID and password - you'll need them to update your
                configuration later
              </p>
            </div>
          }
          className="flex-1"
        />
      </div>
      <form onSubmit={onSave}>
        <div className="flex items-center justify-between gap-4 mt-4">
          <Button type="submit" intent="white" loading={saveLoading} rounded>
            Save
          </Button>
          <Button
            type="button"
            intent="gray-outline"
            size="sm"
            rounded
            leftIcon={<Settings2 className="h-4 w-4" />}
            onClick={onOpenPreferences}
          >
            Preferences
          </Button>
        </div>
      </form>
    </SettingsCard>
  );
}

const COMPATIBLE_CLIENTS: {
  name: string;
  logoSrc: string;
  url: string;
  imgClassName?: string;
}[] = [
  {
    name: 'Nuvio',
    logoSrc: 'https://nuvio.tv/assets/Logo_1080x1080.png',
    url: 'https://nuvio.tv/',
  },
  {
    name: 'RealStream',
    logoSrc: 'https://rstream.app/logo-realstream.png',
    url: 'https://rstream.app/',
    imgClassName: 'scale-150',
  },
  {
    name: 'Aurora',
    logoSrc: 'https://auroramediacenter.com/logo.png',
    url: 'https://auroramediacenter.com/',
    imgClassName: 'scale-150',
  },
];

function CompatibleClientLogos() {
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1.5 ml-1">
      {COMPATIBLE_CLIENTS.map((client) => (
        <a
          key={client.name}
          href={client.url}
          target="_blank"
          rel="noopener noreferrer"
          title={client.name}
          aria-label={`${client.name} (opens in a new tab)`}
          className="flex-shrink-0 h-7 w-7 rounded-md overflow-hidden transition-transform hover:scale-110 focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-400"
        >
          <img
            src={client.logoSrc}
            alt={client.name}
            className={`h-full w-full object-contain ${client.imgClassName ?? ''}`}
          />
        </a>
      ))}
    </div>
  );
}

interface VariantSelectorProps {
  variants: NonNullable<UserData['variants']>;
  selected: string[];
  onChange: (selected: string[]) => void;
  location: VariantSelectorLocation;
  onLocationChange: (location: VariantSelectorLocation) => void;
}

function VariantSelector({
  variants,
  selected,
  onChange,
  location,
  onLocationChange,
}: VariantSelectorProps) {
  return (
    <div className="w-full rounded-xl border border-gray-700 bg-gray-800/30 p-5 shadow-inner">
      <h3 className="text-lg font-semibold text-white">Variant</h3>
      <p className="text-sm text-[--muted] mt-1">
        The links below install the selected variant. Each one appears as a
        separate addon in your client; pick more than one to combine them.
      </p>
      <VariantPills
        className="mt-4"
        variants={variants}
        value={selected}
        onChange={onChange}
      />
      {selected.length > 0 && (
        <div className="mt-5 pt-4 border-t border-gray-700/50 max-w-md">
          <Select
            label="Selector location"
            help={
              location === 'path'
                ? 'In the path, as /v/id. Survives clients that rebuild request URLs from the base and would drop a query string.'
                : 'In the query string, as ?v=id. Some clients drop it after the manifest.'
            }
            value={location}
            onValueChange={(value) =>
              onLocationChange(value as VariantSelectorLocation)
            }
            options={[
              { value: 'path', label: 'Path segment (/v/)' },
              { value: 'query', label: 'Query parameter (?v=)' },
            ]}
          />
        </div>
      )}
    </div>
  );
}

export interface InstallProps {
  encodedManifest: string;
  manifestUrl: string;
  usingAlias: boolean;
  onCopyManifestUrl: () => void;
  onOpenChillio: () => void;
  onOpenNabIndexer: () => void;
  onOpenSearchApi: () => void;
  disableNabIndexerCard?: boolean;
  nabIndexerDisabledReason?: string;
  disableSearchApiCard?: boolean;
  searchApiDisabledReason?: string;
  variantSelector?: React.ReactNode;
}

export function StremioInstall({
  encodedManifest,
  manifestUrl,
  usingAlias,
  onCopyManifestUrl,
}: InstallProps) {
  return (
    <div className="w-full rounded-xl border border-gray-700 bg-gray-800/30 p-5 shadow-inner">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 lg:items-center">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <div className="flex-shrink-0 h-12 w-12 rounded-lg bg-gray-900 flex items-center justify-center p-2 shadow-sm">
              <img
                src="https://raw.githubusercontent.com/Stremio/stremio-brand/refs/heads/master/logos/PNG/stremio-logo-800px.png"
                alt="Stremio"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">Stremio</h3>
              <p className="text-sm text-gray-400">
                Install to Stremio or other Stremio addon compatible clients
                using the Manifest URL.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Button
              onClick={() =>
                window.open(manifestUrl.replace(/^https?:\/\//, 'stremio://'))
              }
              intent="primary"
              className="w-full shadow-md"
            >
              Install to Stremio
            </Button>
            <Button
              onClick={() =>
                window.open(
                  `https://web.stremio.com/#/addons?addon=${encodedManifest}`
                )
              }
              intent="gray-outline"
              className="w-full"
            >
              Install to Stremio Web
            </Button>
          </div>
        </div>

        <div className="space-y-1.5 lg:border-l lg:border-gray-700/50 lg:pl-8">
          <label className="text-xs font-medium text-gray-400 ml-1">
            {usingAlias ? 'Manifest URL (alias)' : 'Direct Manifest URL'}
          </label>
          <div className="flex items-center gap-2">
            <TextInput
              type="text"
              readOnly
              value={manifestUrl}
              className="flex-1 font-mono text-sm bg-black/20"
              onClick={(e) => e.currentTarget.select()}
            />
            <Button
              onClick={onCopyManifestUrl}
              intent="primary"
              className="shrink-0 px-3"
              aria-label="Copy install link"
            >
              <CopyIcon className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-gray-500 ml-1">
            Install manually to Stremio or any Stremio addon compatible client.
            {usingAlias &&
              ' Your alias stands in for the UUID and password; the long URL still works.'}
          </p>
          <CompatibleClientLogos />
        </div>
      </div>
    </div>
  );
}

export function OtherAppCards({ onOpenChillio }: InstallProps) {
  return (
    <SettingsRows>
      <AppCard
        logoSrc="https://link.chillio.app/app-icon.png"
        name="Chillio"
        description="Via ChillLink protocol"
        onClick={onOpenChillio}
      />
    </SettingsRows>
  );
}

export function ApiCards({
  onOpenNabIndexer,
  onOpenSearchApi,
  disableNabIndexerCard,
  nabIndexerDisabledReason,
  disableSearchApiCard,
  searchApiDisabledReason,
}: InstallProps) {
  return (
    <SettingsRows>
      <AppCard
        icon={<Rss className="h-5 w-5" />}
        name="Newznab / Torznab"
        description="Indexer for Prowlarr, NZBHydra & *Arr apps"
        onClick={onOpenNabIndexer}
        disabled={disableNabIndexerCard}
        disabledReason={nabIndexerDisabledReason}
      />
      <AppCard
        icon={<Code2 className="h-5 w-5" />}
        name="Search API"
        description="JSON stream search endpoint"
        onClick={onOpenSearchApi}
        disabled={disableSearchApiCard}
        disabledReason={searchApiDisabledReason}
      />
    </SettingsRows>
  );
}

interface BackupCardProps {
  onExportOpen: () => void;
  onImportOpen: () => void;
  onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  importFileRef: React.RefObject<HTMLInputElement | null>;
}

function BackupCard({
  onExportOpen,
  onImportOpen,
  onImport,
  importFileRef,
}: BackupCardProps) {
  return (
    <SettingsCard
      title="Backups"
      description="Export your settings or restore from a backup file"
    >
      <div className="flex flex-wrap gap-3">
        <Button onClick={onExportOpen} leftIcon={<UploadIcon />} intent="gray">
          Export
        </Button>
        <input
          type="file"
          accept=".json"
          className="hidden"
          id="import-file"
          onChange={onImport}
          ref={importFileRef}
        />
        <Button
          onClick={onImportOpen}
          leftIcon={<DownloadIcon />}
          intent="gray"
        >
          Import
        </Button>
      </div>
    </SettingsCard>
  );
}

interface DangerZoneCardProps {
  hasUser: boolean;
  onChangePasswordOpen: () => void;
  onDeleteUserOpen: () => void;
  onResetOpen: () => void;
}

function DangerZoneCard({
  hasUser,
  onChangePasswordOpen,
  onDeleteUserOpen,
  onResetOpen,
}: DangerZoneCardProps) {
  return (
    <SettingsCard
      title="Danger Zone"
      description="Perform potentially destructive actions that cannot be undone"
      danger
    >
      <div className="flex flex-wrap items-center gap-3">
        {hasUser && (
          <>
            <Button intent="alert" rounded onClick={onChangePasswordOpen}>
              Change Password
            </Button>
            <Button intent="alert" rounded onClick={onDeleteUserOpen}>
              Delete Configuration
            </Button>
          </>
        )}
        <Button intent="alert" rounded onClick={onResetOpen}>
          Reset Configuration
        </Button>
      </div>
    </SettingsCard>
  );
}

// ---- Stremio Catalog Custom Source modal --------------------------------

type ManifestExtra = { name: string; isRequired?: boolean };
const VARIANT_LOCATION_STORAGE_KEY = 'aiostreams:install:variant-location';

const safeGetLocalStorageItem = (key: string): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSetLocalStorageItem = (key: string, value: string) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // noop
  }
};

/** `offerStremio`: a configuration created here offers to install it in Stremio. */
export function useSaveInstall({ offerStremio = true } = {}) {
  const {
    userData,
    setUserData,
    uuid,
    setBaseline,
    setUuid,
    password,
    setPassword,
    encryptedPassword,
    setEncryptedPassword,
  } = useUserData();
  const { data: linkedAccounts } = useQuery(
    linkedAccountsQuery(uuid ? { uuid, password } : null)
  );
  const preferencesModal = useDisclosure(false);
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmNewPassword, setConfirmNewPassword] = React.useState('');
  const [staySignedIn, setStaySignedIn] = React.useState(true);
  const [createLoading, setCreateLoading] = React.useState(false);
  // Set only by a successful create, so the offer is never shown to an
  // existing configuration.
  const [linkOfferFor, setLinkOfferFor] = React.useState<{
    uuid: string;
    password: string;
  } | null>(null);
  const [passwordRequirements, setPasswordRequirements] = React.useState<
    string[]
  >([]);
  const { status } = useStatus();
  const sessionsEnabled = status?.settings.configSessionsEnabled !== false;
  const { user: sessionUser } = useSession();
  const { data: profileData } = useQuery({
    ...configProfilesQuery,
    enabled: Boolean(sessionUser),
  });
  const profileAlias =
    profileData?.profiles.find((p) => p.uuid === uuid)?.alias ?? null;
  const baseUrl = status?.settings?.baseUrl || window.location.origin;
  const searchApiDisabled = status?.settings?.searchApiDisabled ?? false;
  const nabApiDisabled = status?.settings?.nabApiDisabled ?? false;
  const importFileRef = React.useRef<HTMLInputElement>(null);
  const deleteUserModal = useDisclosure(false);
  const [confirmDeletionPassword, setConfirmDeletionPassword] =
    React.useState('');
  const { setPage } = useMenu();
  const templateExportModal = useDisclosure(false);
  const templatesModal = useDisclosure(false);
  const exportMenuModal = useDisclosure(false);
  const importMenuModal = useDisclosure(false);
  const [filterCredentialsInExport, setFilterCredentialsInExport] =
    React.useState(true);

  const selectionFromUrl = React.useMemo(
    () =>
      typeof window === 'undefined'
        ? null
        : variantSelectionFromLocation(
            window.location.pathname,
            window.location.search
          ),
    []
  );
  const [selectedVariants, setSelectedVariants] = React.useState<string[]>(
    selectionFromUrl?.ids ?? []
  );
  const [variantLocation, setVariantLocation] =
    React.useState<VariantSelectorLocation>(() =>
      selectionFromUrl
        ? selectionFromUrl.location
        : safeGetLocalStorageItem(VARIANT_LOCATION_STORAGE_KEY) === 'query'
          ? 'query'
          : 'path'
    );
  React.useEffect(() => {
    safeSetLocalStorageItem(VARIANT_LOCATION_STORAGE_KEY, variantLocation);
  }, [variantLocation]);
  const chillLinkModal = useDisclosure(false);
  const nabIndexerModal = useDisclosure(false);
  const searchApiModal = useDisclosure(false);
  const { handleSave: handleSaveContext, loading: saveLoading } = useSave();
  const confirmResetProps = useConfirmationDialog({
    title: 'Confirm Reset',
    description: `Are you sure you want to reset your configuration? This will clear all your settings${uuid ? ` but keep your user account` : ''}. This action cannot be undone.`,
    actionText: 'Reset',
    actionIntent: 'alert',
    onConfirm: () => {
      setUserData(null);
      setPage('home');
      toast.success('Configuration reset successfully');
    },
  });
  const confirmDelete = useConfirmationDialog({
    title: 'Confirm Deletion',
    description:
      'Are you sure you want to delete your configuration? This will permanently remove all your data. This action cannot be undone.',
    actionText: 'Delete',
    actionIntent: 'alert',
    onConfirm: () => {
      setCreateLoading(true);
      handleDelete();
    },
  });
  React.useEffect(() => {
    const requirements: string[] = [];

    // already created a config
    if (uuid) {
      setPasswordRequirements([]);
      return;
    }

    if (newPassword.length < 6) {
      requirements.push('Password must be at least 6 characters long');
    }

    if (confirmNewPassword.length > 0 && newPassword !== confirmNewPassword) {
      requirements.push('Passwords do not match');
    }

    setPasswordRequirements(requirements);
  }, [newPassword, confirmNewPassword, uuid, password]);

  const handleCreate = async (e?: React.FormEvent<HTMLFormElement>) => {
    e?.preventDefault();
    if (passwordRequirements.length > 0) {
      toast.error('Password requirements not met');
      return;
    }
    setCreateLoading(true);
    try {
      const result = await createUserConfig(userData, newPassword);
      toast.success('Configuration created', {
        description:
          'Keep its UUID and password somewhere safe: neither can be recovered. Copy the UUID from the Configuration page.',
        duration: 10_000,
      });
      setBaseline(userData);
      setUuid(result.uuid);
      setEncryptedPassword((result as CreateUserResponse).encryptedPassword);
      setPassword(newPassword);
      if (sessionsEnabled) {
        void createConfigSession(result.uuid, newPassword, staySignedIn).catch(
          () => {}
        );
      }
      if (offerStremio && !linkOfferDismissed()) {
        setLinkOfferFor({ uuid: result.uuid, password: newPassword });
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to create configuration'
      );
    } finally {
      setCreateLoading(false);
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.metadata) {
          toast.error(
            'The imported file is a template, please use the template import option instead.'
          );
          return;
        }
        delete parsed.uuid;
        delete parsed.trusted;
        setUserData((prev) => ({
          ...prev,
          ...applyMigrations(parsed),
        }));
        toast.success('Configuration imported successfully');
      } catch (err) {
        toast.error('Failed to import configuration: Invalid JSON file');
      }
    };
    reader.readAsText(file);
  };

  const filterCredentials = (data: UserData): UserData =>
    sanitiseTemplateConfig(
      data,
      (type: string) =>
        status?.settings.presets.find((p) => p.ID === type)?.OPTIONS
    );

  const handleExport = () => {
    try {
      const exportData = filterCredentialsInExport
        ? filterCredentials(userData)
        : structuredClone(userData);
      const dataStr = JSON.stringify(exportData, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      // format date as YYYY-MM-DD.HH-MM-SS
      const now = new Date();
      const pad = (n: number) => n.toString().padStart(2, '0');
      const formattedDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
      a.download = `paladin-config-${formattedDate}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Configuration exported successfully');
      exportMenuModal.close();
    } catch (err) {
      toast.error('Failed to export configuration');
    }
  };
  const uuidRegex =
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
  // An alias stands in for the uuid and password, so prefer it when there is one.
  const aliasForInstall = !uuid
    ? null
    : uuidRegex.test(uuid)
      ? (profileAlias ?? null)
      : uuid;
  const enabledVariants = (userData.variants ?? []).filter(
    (variant) => variant.enabled !== false
  );
  const activeVariants = selectedVariants.filter((id) =>
    enabledVariants.some((variant) => variant.id === id)
  );
  const variantIds = activeVariants.map(encodeVariantId).join(',');
  const variantPath =
    activeVariants.length && variantLocation === 'path'
      ? `/v/${variantIds}`
      : '';
  const variantQuery =
    activeVariants.length && variantLocation === 'query'
      ? `?v=${variantIds}`
      : '';

  const manifestUrl = !uuid
    ? ''
    : aliasForInstall
      ? `${baseUrl}/stremio/u/${aliasForInstall}${variantPath}/manifest.json${variantQuery}`
      : `${baseUrl}/stremio/${uuid}/${encryptedPassword}${variantPath}/manifest.json${variantQuery}`;
  const chillLinkUrl = uuid
    ? `${baseUrl}/chilllink/${uuid}/${encryptedPassword}${variantPath}${variantQuery}`
    : '';
  const encodedManifest = encodeURIComponent(manifestUrl);

  const copyManifestUrl = async () => {
    await copyToClipboard(manifestUrl, {
      onSuccess: () => toast.success('Manifest URL copied to clipboard'),
      onError: () => toast.error('Failed to copy manifest URL'),
    });
  };

  const copyChillLinkUrl = async () => {
    await copyToClipboard(chillLinkUrl, {
      onSuccess: () => toast.success('ChillLink URL copied to clipboard'),
      onError: () => toast.error('Failed to copy ChillLink URL'),
    });
  };

  const newznabUrl = `${baseUrl}/api/v1/newznab/api`;
  const torznabUrl = `${baseUrl}/api/v1/torznab/api`;
  const nabApiKey =
    uuid && encryptedPassword ? btoa(`${uuid}:${encryptedPassword}`) : '';
  const searchApiUrl = `${baseUrl}/api/v1/search`;

  const copyNewznabUrl = async () => {
    await copyToClipboard(newznabUrl, {
      onSuccess: () => toast.success('Newznab URL copied to clipboard'),
      onError: () => toast.error('Failed to copy URL'),
    });
  };
  const copyTorznabUrl = async () => {
    await copyToClipboard(torznabUrl, {
      onSuccess: () => toast.success('Torznab URL copied to clipboard'),
      onError: () => toast.error('Failed to copy URL'),
    });
  };
  const copyNabApiKey = async () => {
    await copyToClipboard(nabApiKey, {
      onSuccess: () => toast.success('API key copied to clipboard'),
      onError: () => toast.error('Failed to copy API key'),
    });
  };
  const copySearchApiUrl = async () => {
    await copyToClipboard(searchApiUrl, {
      onSuccess: () => toast.success('Search API URL copied to clipboard'),
      onError: () => toast.error('Failed to copy URL'),
    });
  };

  const handleDelete = async () => {
    try {
      if (!uuid) {
        toast.error('No UUID found');
        return;
      }

      await deleteUserConfig(uuid, confirmDeletionPassword);

      // Only clear data after successful deletion
      toast.success('Configuration deleted successfully');
      setUuid(null);
      setEncryptedPassword(null);
      setPassword(null);
      setUserData(null);
      setPage('home');
      deleteUserModal.close();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete configuration'
      );
    } finally {
      setCreateLoading(false);
    }
  };

  const changePasswordModal = useDisclosure(false);
  const [changePasswordLoading, setChangePasswordLoading] =
    React.useState(false);
  const [changePasswordData, setChangePasswordData] = React.useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uuid) {
      toast.error('No UUID found');
      return;
    }
    if (changePasswordData.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters long');
      return;
    }
    if (
      changePasswordData.newPassword !== changePasswordData.confirmNewPassword
    ) {
      toast.error('New passwords do not match');
      return;
    }
    if (changePasswordData.newPassword === changePasswordData.currentPassword) {
      toast.error('New password cannot be the same as current password');
      return;
    }
    setChangePasswordLoading(true);
    try {
      const result = await changePassword(
        uuid,
        changePasswordData.currentPassword,
        changePasswordData.newPassword
      );

      toast.success('Password changed successfully. Please reinstall Paladin.');
      setPassword(changePasswordData.newPassword);
      setEncryptedPassword(result.encryptedPassword);
      changePasswordModal.close();
      setChangePasswordData({
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: '',
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to change password'
      );
    } finally {
      setChangePasswordLoading(false);
    }
  };

  const installProps: InstallProps = {
    encodedManifest,
    manifestUrl,
    usingAlias: !!aliasForInstall,
    variantSelector:
      enabledVariants.length > 0 ? (
        <VariantSelector
          variants={enabledVariants}
          selected={activeVariants}
          onChange={setSelectedVariants}
          location={variantLocation}
          onLocationChange={setVariantLocation}
        />
      ) : undefined,
    onCopyManifestUrl: copyManifestUrl,
    onOpenChillio: chillLinkModal.open,
    onOpenNabIndexer: nabIndexerModal.open,
    onOpenSearchApi: searchApiModal.open,
    disableNabIndexerCard: nabApiDisabled,
    nabIndexerDisabledReason: nabApiDisabled
      ? 'Newznab/Torznab API (disabled on this instance)'
      : undefined,
    disableSearchApiCard: searchApiDisabled,
    searchApiDisabledReason: searchApiDisabled
      ? 'Search API (disabled on this instance)'
      : undefined,
  };

  return {
    installProps,
    account: !uuid ? (
      <CreateConfigCard
        onSubmit={handleCreate}
        passwordRequirements={passwordRequirements}
        newPassword={newPassword}
        confirmNewPassword={confirmNewPassword}
        onNewPasswordChange={setNewPassword}
        onConfirmNewPasswordChange={setConfirmNewPassword}
        staySignedIn={sessionsEnabled ? staySignedIn : null}
        onStaySignedInChange={setStaySignedIn}
        createLoading={createLoading}
      />
    ) : (
      <SaveConfigCard
        uuid={uuid}
        onCopyUuid={() =>
          copyToClipboard(uuid, {
            onSuccess: () => toast.success('UUID copied to clipboard'),
            onError: () => toast.error('Failed to copy UUID'),
          })
        }
        onSave={(e) => {
          e.preventDefault();
          handleSaveContext();
        }}
        saveLoading={saveLoading}
        onOpenPreferences={preferencesModal.open}
      />
    ),
    backup: (
      <BackupCard
        onExportOpen={exportMenuModal.open}
        onImportOpen={importMenuModal.open}
        onImport={handleImport}
        importFileRef={importFileRef}
      />
    ),
    dangerZone: (
      <DangerZoneCard
        hasUser={!!uuid}
        onChangePasswordOpen={changePasswordModal.open}
        onDeleteUserOpen={deleteUserModal.open}
        onResetOpen={confirmResetProps.open}
      />
    ),
    modals: (
      <>
        <Modal
          open={changePasswordModal.isOpen}
          onOpenChange={(open) => {
            if (changePasswordLoading) return;
            changePasswordModal.toggle();
            if (!open) {
              setChangePasswordData({
                currentPassword: '',
                newPassword: '',
                confirmNewPassword: '',
              });
            }
          }}
          title="Change Password"
          description={
            <Alert
              intent="warning"
              description="Changing your password will invalidate ALL existing installations. You will need to re-install Paladin after this change."
            />
          }
        >
          <form onSubmit={handleChangePassword} className="space-y-4">
            {/* invisible but not display:none, so password managers pair the
                new password with the UUID and update the right entry */}
            <input
              type="text"
              name="username"
              autoComplete="username"
              value={uuid ?? ''}
              readOnly
              aria-hidden="true"
              tabIndex={-1}
              className="sr-only"
            />
            <PasswordInput
              id="change-current-password"
              label="Current Password"
              name="current-password"
              autoComplete="current-password"
              value={changePasswordData.currentPassword}
              required
              placeholder="Enter your current password"
              onValueChange={(value) =>
                setChangePasswordData((prev) => ({
                  ...prev,
                  currentPassword: value,
                }))
              }
            />
            <PasswordInput
              id="change-new-password"
              label="New Password"
              name="new-password"
              autoComplete="new-password"
              value={changePasswordData.newPassword}
              required
              placeholder="Enter your new password"
              onValueChange={(value) =>
                setChangePasswordData((prev) => ({
                  ...prev,
                  newPassword: value,
                }))
              }
            />
            <PasswordInput
              id="change-confirm-new-password"
              label="Confirm New Password"
              name="confirm-new-password"
              autoComplete="new-password"
              value={changePasswordData.confirmNewPassword}
              required
              placeholder="Re-enter your new password"
              onValueChange={(value) =>
                setChangePasswordData((prev) => ({
                  ...prev,
                  confirmNewPassword: value,
                }))
              }
            />
            <div className="pt-2 flex justify-end gap-3">
              <Button
                type="button"
                intent="gray-outline"
                onClick={() => {
                  if (!changePasswordLoading) changePasswordModal.close();
                }}
                disabled={changePasswordLoading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                intent="alert"
                loading={changePasswordLoading}
              >
                Change Password
              </Button>
            </div>
          </form>
        </Modal>

        <Modal
          open={deleteUserModal.isOpen}
          onOpenChange={deleteUserModal.toggle}
          title="Delete Configuration"
          description={
            <Alert
              intent="warning"
              description="Please enter your password to confirm deletion of your user and all associated data. This action cannot be undone."
            />
          }
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!confirmDeletionPassword) {
                toast.error('Please enter your password');
                return;
              }
              confirmDelete.open();
            }}
          >
            <div className="space-y-4">
              <PasswordInput
                label="Password"
                id="delete-confirm-password"
                name="password"
                value={confirmDeletionPassword}
                required
                placeholder="Enter your password to confirm deletion"
                onValueChange={(value) => setConfirmDeletionPassword(value)}
              />
              <div className="pt-2">
                <div className="grid grid-cols-2 gap-3 w-full">
                  <Button
                    type="button"
                    intent="gray-outline"
                    onClick={deleteUserModal.close}
                    className="w-full"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    intent="alert"
                    loading={createLoading}
                    className="w-full"
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </div>
          </form>
        </Modal>
        {/* ChillLink modal */}
        <Modal
          open={chillLinkModal.isOpen}
          onOpenChange={chillLinkModal.toggle}
          title="Install in Chillio"
          description="Add your Paladin addon via the ChillLink protocol"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <TextInput
                type="text"
                readOnly
                value={chillLinkUrl}
                className="flex-1"
                onClick={(e) => e.currentTarget.select()}
              />
              <Button
                onClick={copyChillLinkUrl}
                intent="primary"
                className="shrink-0 px-3"
                aria-label="Copy ChillLink URL"
              >
                <CopyIcon className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Modal>

        {/* Newznab / Torznab indexer modal */}
        <Modal
          open={nabIndexerModal.isOpen}
          onOpenChange={nabIndexerModal.toggle}
          title="Newznab / Torznab Indexer"
          description="Use Paladin as a newznab/torznab indexer in Prowlarr, Sonarr or Radarr"
        >
          <div className="flex flex-col gap-5">
            <p className="text-xs text-gray-400">
              Add a <span className="text-gray-200">Generic Newznab</span>{' '}
              (usenet) or <span className="text-gray-200">Generic Torznab</span>{' '}
              (torrent) indexer. Only ID and season/episode searches are
              supported — free-text searches return no results.
            </p>

            <div className="space-y-2">
              <p className="text-sm font-medium text-white">Newznab URL</p>
              <div className="flex items-center gap-2">
                <TextInput
                  type="text"
                  readOnly
                  value={newznabUrl}
                  className="flex-1 font-mono text-sm"
                  onClick={(e) => e.currentTarget.select()}
                />
                <Button
                  onClick={copyNewznabUrl}
                  intent="primary"
                  className="shrink-0 px-3"
                  aria-label="Copy Newznab URL"
                >
                  <CopyIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-white">Torznab URL</p>
              <div className="flex items-center gap-2">
                <TextInput
                  type="text"
                  readOnly
                  value={torznabUrl}
                  className="flex-1 font-mono text-sm"
                  onClick={(e) => e.currentTarget.select()}
                />
                <Button
                  onClick={copyTorznabUrl}
                  intent="primary"
                  className="shrink-0 px-3"
                  aria-label="Copy Torznab URL"
                >
                  <CopyIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-white">API Key</p>
              <div className="flex items-center gap-2">
                <TextInput
                  type="text"
                  readOnly
                  value={nabApiKey}
                  className="flex-1 font-mono text-sm"
                  onClick={(e) => e.currentTarget.select()}
                />
                <Button
                  onClick={copyNabApiKey}
                  intent="primary"
                  className="shrink-0 px-3"
                  aria-label="Copy API key"
                >
                  <CopyIcon className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-gray-500">
                Paste this into the indexer's API Key field.
              </p>
            </div>
          </div>
        </Modal>

        {/* Search API modal */}
        <Modal
          open={searchApiModal.isOpen}
          onOpenChange={searchApiModal.toggle}
          title="Search API"
          description="Query your stream pipeline as JSON"
        >
          <div className="flex flex-col gap-5">
            <p className="text-xs text-gray-400">
              <span className="font-mono text-gray-200">
                GET {searchApiUrl}
              </span>{' '}
              with query params <span className="text-gray-200">type</span> and{' '}
              <span className="text-gray-200">id</span>, authenticated with an{' '}
              <span className="text-gray-200">
                Authorization: Basic base64(uuid:password)
              </span>{' '}
              header.
            </p>
            <div className="space-y-2">
              <p className="text-sm font-medium text-white">Endpoint</p>
              <div className="flex items-center gap-2">
                <TextInput
                  type="text"
                  readOnly
                  value={searchApiUrl}
                  className="flex-1 font-mono text-sm"
                  onClick={(e) => e.currentTarget.select()}
                />
                <Button
                  onClick={copySearchApiUrl}
                  intent="primary"
                  className="shrink-0 px-3"
                  aria-label="Copy Search API URL"
                >
                  <CopyIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </Modal>

        <SavePreferencesModal
          open={preferencesModal.isOpen}
          onOpenChange={(open) =>
            open ? preferencesModal.open() : preferencesModal.close()
          }
          showChanges={userData?.showChanges ?? false}
          onShowChangesChange={(val) =>
            setUserData((prev) => ({ ...prev, showChanges: val }))
          }
          manifestNotice={userData?.manifestNotice ?? 'always'}
          onManifestNoticeChange={(val) =>
            setUserData((prev) => ({ ...prev, manifestNotice: val }))
          }
          pushBehaviour={userData?.linkedAccounts?.pushBehaviour ?? 'ask'}
          onPushBehaviourChange={(val) =>
            setUserData((prev) => ({
              ...prev,
              linkedAccounts: { ...prev.linkedAccounts, pushBehaviour: val },
            }))
          }
          hasLinkedAccounts={(linkedAccounts?.length ?? 0) > 0}
        />
        {linkOfferFor && (
          <LinkOfferModal
            open
            onOpenChange={(open) => {
              if (!open) setLinkOfferFor(null);
            }}
            credentials={linkOfferFor}
            manifestUrl={manifestUrl}
          />
        )}
        <ConfirmationDialog {...confirmDelete} />
        <ConfirmationDialog {...confirmResetProps} />

        <Modal
          open={exportMenuModal.isOpen}
          onOpenChange={exportMenuModal.toggle}
          title="Export Configuration"
          description="Choose how to export your configuration"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <ModalOptionButton
                onClick={handleExport}
                icon={<UploadIcon className="h-8 w-8" />}
                title="Export Config"
                description="Download as JSON file for backup or sharing"
              />
              <ModalOptionButton
                onClick={() => {
                  exportMenuModal.close();
                  templateExportModal.open();
                }}
                icon={<PlusIcon className="h-8 w-8" />}
                title="Export as Template"
                description="Create reusable template with custom metadata"
              />
            </div>

            <div className="flex flex-col gap-3 mt-6 p-3 bg-gray-800/50 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="text-sm font-medium text-white">
                    Exclude Credentials
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    Remove sensitive API keys and passwords from the export
                  </div>
                </div>
                <Switch
                  value={filterCredentialsInExport}
                  onValueChange={setFilterCredentialsInExport}
                />
              </div>
              <Alert
                intent="warning"
                isClosable={false}
                description="While excluding credentials removes your API keys, custom addon URLs, manually overridden URLs and variant scripts are left as written. These may contain sensitive information - double-check before sharing."
              />
            </div>
          </div>
        </Modal>

        <Modal
          open={importMenuModal.isOpen}
          onOpenChange={importMenuModal.toggle}
          title="Import Configuration"
          description="Choose what type of configuration to import"
        >
          <div className="grid grid-cols-2 gap-4">
            <ModalOptionButton
              onClick={() => {
                importMenuModal.close();
                importFileRef.current?.click();
              }}
              icon={<DownloadIcon className="h-8 w-8" />}
              title="Import Config"
              description="Restore from a backup JSON file"
            />
            <ModalOptionButton
              onClick={() => {
                importMenuModal.close();
                templatesModal.open();
              }}
              icon={<PlusIcon className="h-8 w-8" />}
              title="Import Template"
              description="Load a pre-configured template"
            />
          </div>
        </Modal>

        <TemplateExportModal
          open={templateExportModal.isOpen}
          onOpenChange={templateExportModal.toggle}
          userData={userData}
          filterCredentials={filterCredentials}
        />
        <ConfigTemplatesModal
          open={templatesModal.isOpen}
          onOpenChange={templatesModal.toggle}
          openImportModal
        />
      </>
    ),
  };
}
