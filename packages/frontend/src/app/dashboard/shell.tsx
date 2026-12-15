import React from 'react';
import { useLocation, useNavigate, useRouter } from '@tanstack/react-router';
import { BiLogOutCircle, BiSearch, BiSliderAlt } from 'react-icons/bi';
import { useMediaQuery } from '@aiostreams/ui/hooks/media-query';
import { CommandPaletteButton } from '@/components/shared/command-palette/search-button';
import { PHONE_LAYOUT } from '@/components/shell/breakpoints';
import { NavList } from '@/components/shell/nav-list';
import { Brand, MenuFooter, PhoneMenu } from '@/components/shell/phone-menu';
import { BarButton, TopBar } from '@/components/shell/top-bar';
import { useDashboardCommandPalette } from '@/context/dashboard-command-palette';
import { useStatus } from '@/context/status';
import {
  DASHBOARD_GROUPS,
  DASHBOARD_PAGES,
  dashboardPageAt,
  type DashboardPageInfo,
} from './nav';

export const PAGE_LIST = '/dashboard/pages';

/** Set on an entry opened from its parent, so Back returns to it. */
const FROM_PARENT = 'dashboardFromParent';

interface DashboardShellValue {
  /** The header's menu or back button, where the layout has one. */
  leading: React.ReactNode;
  signOut: () => void;
}

export const DashboardShell = React.createContext<DashboardShellValue>({
  leading: null,
  signOut: () => {},
});

/** Opens a child page so that Back returns to its parent. */
export function useParentNav() {
  const router = useRouter();
  return {
    down: (href: string) => router.history.push(href, { [FROM_PARENT]: true }),
    up: (parent: string) => {
      const state = router.history.location.state as {
        [FROM_PARENT]?: boolean;
      };
      if (state[FROM_PARENT]) router.history.back();
      else router.history.replace(parent);
    },
  };
}

const GROUPS = DASHBOARD_GROUPS.map((group) => ({
  label: group.label,
  items: group.pages.map((id) => {
    const page: DashboardPageInfo = DASHBOARD_PAGES[id];
    const first = page.sections?.[0];
    return {
      id: page.href,
      title: page.title,
      icon: page.icon,
      // Past the redirect a page's own address makes.
      href: first ? `${page.href}/${first.id}` : page.href,
    };
  }),
}));

const HREFS = new Map<string, string>(
  GROUPS.flatMap((group) => group.items.map((item) => [item.id, item.href]))
);
const hrefOf = (id: string) => HREFS.get(id) ?? id;

function DashboardBrand() {
  const { status } = useStatus();
  return (
    <Brand
      logo="/logo.png"
      title={status?.settings?.addonName || 'Paladin'}
      subtitle="Dashboard"
    />
  );
}

function useFooterItems() {
  const navigate = useNavigate();
  const shell = React.useContext(DashboardShell);
  return [
    {
      label: 'Configure',
      icon: BiSliderAlt,
      onClick: (e: React.MouseEvent) =>
        e.ctrlKey || e.metaKey
          ? window.open('/stremio/configure', '_blank')
          : navigate({ to: '/stremio/configure' }),
    },
    { label: 'Sign out', icon: BiLogOutCircle, onClick: shell.signOut },
  ];
}

export function DashboardTopBar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { open } = useDashboardCommandPalette();
  const footer = useFooterItems();
  return (
    <TopBar
      brand={<DashboardBrand />}
      groups={GROUPS}
      current={DASHBOARD_PAGES[dashboardPageAt(pathname)].href}
      onOpen={(id) => navigate({ to: hrefOf(id) })}
      actions={
        <>
          <BarButton
            label="Search dashboard"
            icon={BiSearch}
            onClick={open}
            iconOnly
          />
          {footer.map((item) => (
            <BarButton key={item.label} {...item} />
          ))}
        </>
      }
    />
  );
}

/** Only a phone shows the page list as a page. */
export function DashboardPageList() {
  const phone = useMediaQuery(PHONE_LAYOUT);
  const navigate = useNavigate();
  const { down, up } = useParentNav();
  const { open } = useDashboardCommandPalette();
  const footer = useFooterItems();
  React.useEffect(() => {
    if (!phone) void navigate({ to: '/dashboard', replace: true });
  }, [phone, navigate]);
  if (!phone) return null;
  return (
    <PhoneMenu
      backLabel="Overview"
      onBack={() => up('/dashboard')}
      brand={<DashboardBrand />}
    >
      <div className="flex">
        <CommandPaletteButton label="Search dashboard" onOpen={open} />
      </div>
      <NavList groups={GROUPS} onOpen={(id) => down(hrefOf(id))} />
      <MenuFooter items={footer} />
    </PhoneMenu>
  );
}
