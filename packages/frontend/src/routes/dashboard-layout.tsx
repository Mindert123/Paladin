import { Outlet, useLocation } from '@tanstack/react-router';
import { useMediaQuery } from '@aiostreams/ui/hooks/media-query';
import {
  ConfirmationDialog,
  useConfirmationDialog,
} from '@aiostreams/ui/shared/confirmation-dialog';
import { useSession } from '@/context/session';
import { dashboardPageAt } from '@/app/dashboard/nav';
import {
  DashboardShell,
  DashboardTopBar,
  PAGE_LIST,
  useParentNav,
} from '@/app/dashboard/shell';
import { PHONE_LAYOUT } from '@/components/shell/breakpoints';
import { NavIconButton } from '@/components/shell/header';
import { DashboardCommandPaletteProvider } from '@/context/dashboard-command-palette';
import { DashboardCommandPalette } from '@/components/shared/command-palette';

export function DashboardLayout() {
  return (
    <DashboardCommandPaletteProvider>
      <DashboardFrame />
      <DashboardCommandPalette />
    </DashboardCommandPaletteProvider>
  );
}

function DashboardFrame() {
  // session is guaranteed by the route's beforeLoad — no loading gate needed
  const { signOut } = useSession();
  const { pathname } = useLocation();
  const page = dashboardPageAt(pathname);
  const phone = useMediaQuery(PHONE_LAYOUT);
  const { down, up } = useParentNav();

  const confirmSignOut = useConfirmationDialog({
    title: 'Sign Out',
    description: 'Are you sure you want to sign out?',
    onConfirm: async () => {
      await signOut();
      window.location.href = '/login';
    },
  });
  const openSignOut = confirmSignOut.open;

  const leading = !phone ? null : page === 'overview' ? (
    <NavIconButton
      icon="menu"
      label="All pages"
      onClick={() => down(PAGE_LIST)}
    />
  ) : (
    <NavIconButton icon="back" label="Back" onClick={() => up(PAGE_LIST)} />
  );
  return (
    <DashboardShell.Provider value={{ leading, signOut: openSignOut }}>
      <main className="flex min-h-screen flex-col">
        {!phone && <DashboardTopBar />}
        <Outlet />
      </main>
      <ConfirmationDialog {...confirmSignOut} />
    </DashboardShell.Provider>
  );
}
