import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { IconType } from 'react-icons';
import { SiStremio } from 'react-icons/si';
import {
  BiBarChartAlt2,
  BiCloud,
  BiCog,
  BiDevices,
  BiLayout,
  BiCaptions,
  BiPurchaseTag,
  BiExtension,
  BiFilterAlt,
  BiGridAlt,
  BiHome,
  BiListOl,
  BiLogInCircle,
  BiLogOutCircle,
  BiPen,
  BiPlayCircle,
  BiSave,
  BiSearch,
  BiSlider,
  BiTransferAlt,
  BiUserCircle,
} from 'react-icons/bi';
import { cn } from '@aiostreams/ui/core/styling';
import { Button } from '@aiostreams/ui/button';
import { useMediaQuery } from '@aiostreams/ui/hooks/media-query';
import { CommandPaletteButton } from '@/components/shared/command-palette/search-button';
import { DraftRestoreBanner } from '@/components/shared/draft-restore-banner';
import { LoadingOverlayWithLogo } from '@/components/shared/loading-overlay';
import {
  NavIconButton,
  PageTitle,
  SearchButton,
  ShellHeader,
} from '@/components/shell/header';
import { NavList, type NavGroup } from '@/components/shell/nav-list';
import { Brand, MenuFooter, PhoneMenu } from '@/components/shell/phone-menu';
import { BarButton, TopBar } from '@/components/shell/top-bar';
import { useCommandPalette } from '@/context/command-palette';
import { useConfigAuth } from '@/context/config-auth';
import { useMenu } from '@/context/menu';
import {
  PAGE_WIDTH,
  PHONE_LAYOUT,
  WIDE_LAYOUT,
} from '@/components/shell/breakpoints';
import { useMode } from '@/context/mode';
import { useRegisterQuickAction } from '@/context/quick-actions';
import { PageWrapper } from '@/components/shared/page-wrapper';
import { useSave } from '@/context/save';
import { useSession } from '@/context/session';
import { useStatus } from '@/context/status';
import { hasWork, useUserData } from '@/context/userData';
import {
  ACCOUNT_PAGES,
  PAGE_GROUPS,
  PAGES,
  pageOfField,
  WIDE_PAGES,
  type PageId,
} from '@/lib/configure-pages';
import { configProfilesQuery } from '@/lib/queries';
import { PageBody } from './pages';
import { PageToc, useToc } from './page-toc';

const ICONS: Record<PageId, IconType> = {
  home: BiHome,
  setups: BiUserCircle,
  'addon-manager': BiTransferAlt,
  services: BiCloud,
  addons: BiExtension,
  'home-layout': BiLayout,
  badges: BiPurchaseTag,
  subtitles: BiCaptions,
  filters: BiFilterAlt,
  results: BiListOl,
  formatter: BiPen,
  playback: BiPlayCircle,
  nuvio: BiDevices,
  stremio: SiStremio,
  'other-apps': BiGridAlt,
  configuration: BiCog,
  advanced: BiSlider,
  stats: BiBarChartAlt2,
};

function useConfigureQuickActions() {
  const { isSignedIn, openSignIn, openSignOut } = useConfigAuth();
  const { mode, setMode } = useMode();

  useRegisterQuickAction(
    isSignedIn
      ? {
          id: 'sign-out',
          label: 'Sign Out',
          icon: <BiLogOutCircle />,
          keywords: ['logout', 'log out'],
          onSelect: openSignOut,
        }
      : {
          id: 'sign-in',
          label: 'Sign In',
          icon: <BiLogInCircle />,
          keywords: ['login', 'log in'],
          onSelect: () => openSignIn(),
        },
    [isSignedIn, openSignIn, openSignOut]
  );

  useRegisterQuickAction(
    {
      id: 'toggle-mode',
      label:
        mode === 'pro' ? 'Switch to Simple mode' : 'Switch to Advanced mode',
      icon: <BiCog />,
      keywords: ['mode', 'pro', 'noob', 'beginner', 'advanced'],
      onSelect: () => setMode(mode === 'pro' ? 'noob' : 'pro'),
    },
    [mode, setMode]
  );
}

function useChangedPages(): ReadonlySet<PageId> {
  const { changedFields } = useUserData();
  return React.useMemo(
    () =>
      new Set(
        changedFields.flatMap((field) => {
          const page = pageOfField(field);
          return page ? [page] : [];
        })
      ),
    [changedFields]
  );
}

function useNavGroups() {
  const { pages } = useMenu();
  const changed = useChangedPages();
  return PAGE_GROUPS.map((group) => ({
    label: group.label,
    items: group.pages
      .filter((page) => pages.includes(page))
      .map((page) => ({
        id: page,
        title: PAGES[page].title,
        icon: ICONS[page],
        mark: changed.has(page) ? 'Unsaved changes' : undefined,
      })),
  }));
}

/**
 * The sections of the top bar: those of the account, or those of the setup that
 * is open with the way back to the account. Never both, so each stays short.
 */
function topGroups(
  groups: NavGroup[],
  page: PageId,
  setup: string | undefined
): NavGroup[] {
  const [account, ...own] = groups;
  if (!ACCOUNT_PAGES.includes(page))
    return [{ out: true, items: account.items.slice(0, 1) }, ...own];
  const home = own.find((g) => g.items[0]?.id === 'home')?.items[0];
  const mark = own.flatMap((g) => g.items).find((i) => i.mark)?.mark;
  return [
    ...account.items.map((item) => ({ items: [item] })),
    ...(home
      ? [{ label: setup ?? 'Open setup', items: [{ ...home, mark }] }]
      : []),
  ];
}

/** What the open setup is called, once it is saved. */
function useSetupName() {
  const { uuid } = useUserData();
  const { user } = useSession();
  const saved = useQuery({
    ...configProfilesQuery,
    enabled: !!user && !!uuid,
  }).data?.profiles.find((p) => p.uuid === uuid);
  return uuid
    ? saved?.label || saved?.alias || `${uuid.slice(0, 8)}…`
    : undefined;
}

function ConfigureBrand() {
  const { status } = useStatus();
  const { userData } = useUserData();
  const { user } = useSession();
  const setup = useSetupName();
  return (
    <Brand
      logo={userData.addonLogo || '/logo.png'}
      title={userData.addonName || status?.settings?.addonName || 'Paladin'}
      subtitle={setup ?? (user ? 'No setup open' : 'Not created yet')}
    />
  );
}

function useFooterItems() {
  const navigate = useNavigate();
  const { isSignedIn, toggleSession } = useConfigAuth();
  const { user } = useSession();
  return [
    // Someone who signed up can't get in there.
    ...(user?.source === 'account'
      ? []
      : [
          {
            label: 'Dashboard',
            icon: BiGridAlt,
            onClick: (e: React.MouseEvent) =>
              e.ctrlKey || e.metaKey
                ? window.open('/dashboard', '_blank')
                : navigate({ to: '/dashboard' }),
          },
        ]),
    {
      label: isSignedIn ? 'Sign out' : 'Sign in',
      icon: isSignedIn ? BiLogOutCircle : BiLogInCircle,
      onClick: toggleSession,
    },
  ];
}

/**
 * Home is only about an open setup, so others go on from it: to sign in, or to
 * their setups. Opening Paladin signed in starts at the setups as well.
 * Returns whether that is still happening.
 */
function useStart(): boolean {
  const { user, loading } = useSession();
  const { restoring } = useConfigAuth();
  const { uuid, userData } = useUserData();
  const { page, listed, setPage } = useMenu();
  const navigate = useNavigate();
  const [cameFor] = React.useState(() => {
    const params = new URLSearchParams(window.location.search);
    return {
      guest: params.has('guest'),
      template: params.has('template'),
      setup: window.location.pathname !== '/stremio/configure',
    };
  });
  const [arriving, setArriving] = React.useState(true);
  // Only once: signed out, every page that mounts asks who is there again.
  const waiting = arriving && (loading || restoring);
  const empty = !uuid && !hasWork(userData);

  let to: 'setups' | 'login' | null = null;
  if (!waiting && page === 'home' && !listed && !cameFor.template) {
    if (user) {
      if (empty || (arriving && !cameFor.setup)) to = 'setups';
    } else if (empty && !cameFor.guest && !cameFor.setup) to = 'login';
  }

  React.useEffect(() => {
    if (waiting) return;
    setArriving(false);
    if (to === 'setups') setPage('setups', null, true);
    else if (to === 'login') void navigate({ to: '/login', replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, to]);

  return page === 'home' && !listed && (waiting || to !== null);
}

function SaveButton({ className }: { className?: string }) {
  const { uuid, unsaved } = useUserData();
  const { handleSave, loading } = useSave();
  const { setPage } = useMenu();
  return (
    <Button
      intent={unsaved ? 'primary' : 'gray-outline'}
      size="sm"
      className={cn('max-md:h-10', className)}
      loading={loading}
      leftIcon={<BiSave className="h-4 w-4" />}
      onClick={() => (uuid ? handleSave() : setPage('configuration'))}
    >
      {uuid ? (unsaved ? 'Save changes' : 'Saved') : 'Create'}
    </Button>
  );
}

export function ConfigureLayout() {
  const { page, pageTab, pages, listed, setPage, showPages, back, fadeIn } =
    useMenu();
  const { uuid, unsaved } = useUserData();
  const { isSignedIn, openSignIn } = useConfigAuth();
  const { open: openSearch } = useCommandPalette();
  useConfigureQuickActions();
  const starting = useStart();
  const wide = useMediaQuery(WIDE_LAYOUT);
  const phone = useMediaQuery(PHONE_LAYOUT);
  const groups = useNavGroups();
  const setup = useSetupName();
  const footer = useFooterItems();
  const info = PAGES[page];
  const body = React.useRef<HTMLDivElement>(null);
  const toc = useToc(body, `${page}:${pageTab}:${listed}`);
  const contents = toc.length > 1;
  const home = page === 'home';
  // These are about an account, so with no setup open there is nothing to save.
  const blank = ACCOUNT_PAGES.includes(page) && !uuid;
  const split = wide && !WIDE_PAGES.includes(page);

  if (starting) return <LoadingOverlayWithLogo />;

  if (phone && listed) {
    return (
      <PhoneMenu backLabel="Back" onBack={back} brand={<ConfigureBrand />}>
        <div className="flex">
          <CommandPaletteButton label="Search settings" onOpen={openSearch} />
        </div>
        <DraftRestoreBanner />
        <NavList
          // With no setup open there is only the account.
          groups={pages.includes('home') ? groups : groups.slice(0, 1)}
          onOpen={(id) => setPage(id as PageId)}
        />
        <MenuFooter items={footer} />
      </PhoneMenu>
    );
  }

  return (
    <main className="flex min-h-screen flex-col">
      {phone ? (
        <ShellHeader
          leading={
            home ? (
              <NavIconButton
                icon="menu"
                label="All pages"
                onClick={showPages}
              />
            ) : (
              <NavIconButton icon="back" label="Back" onClick={back} />
            )
          }
          title={info.title}
          actions={
            <>
              {!isSignedIn && (
                <BarButton
                  label="Sign in"
                  icon={BiLogInCircle}
                  onClick={() => openSignIn()}
                />
              )}
              <SearchButton label="Search settings" onClick={openSearch} />
            </>
          }
          below={contents && <PageToc entries={toc} layout="row" />}
        />
      ) : (
        <TopBar
          brand={<ConfigureBrand />}
          groups={topGroups(groups, page, setup)}
          current={page}
          onOpen={(id) => setPage(id as PageId)}
          actions={
            <>
              <BarButton
                label="Search settings"
                icon={BiSearch}
                onClick={openSearch}
                iconOnly
              />
              {footer.map((item) => (
                <BarButton key={item.label} {...item} />
              ))}
              {!blank && <SaveButton className="ml-2" />}
            </>
          }
        />
      )}
      {/* Down to the bottom of the window, so a short page's slide still
          covers the one beneath it. */}
      <div
        data-slide-scope
        className={cn(
          'mx-auto w-full flex-1 bg-[--background] px-4 pb-28 pt-6 md:px-8 md:pt-10',
          PAGE_WIDTH
        )}
      >
        <div
          className={cn(split && 'grid grid-cols-[16rem_minmax(0,1fr)] gap-16')}
        >
          {!phone && !home && (
            <PageTitle
              className={split ? 'sticky top-36 self-start' : 'mb-8'}
              title={info.title}
              description={info.description}
              below={
                contents && (
                  <PageToc entries={toc} layout={split ? 'column' : 'row'} />
                )
              }
            />
          )}
          <div ref={body} className="min-w-0 space-y-6">
            <DraftRestoreBanner />
            <PageWrapper
              key={page}
              className="space-y-6"
              {...(fadeIn ? {} : { initial: false })}
            >
              <PageBody page={page} />
            </PageWrapper>
          </div>
        </div>
      </div>
      {phone && !blank && (uuid ? unsaved : true) && (
        <div
          data-slide-above
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[--border] bg-[--background] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"
        >
          <SaveButton className="w-full" />
        </div>
      )}
    </main>
  );
}
