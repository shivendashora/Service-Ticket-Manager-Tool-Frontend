import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBars,
  faGauge,
  faHeadset,
  faRightFromBracket,
  faTicket,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { useAuth, useCurrentUser } from '../context/AuthContext';
import { NotificationCenterProvider } from '../context/NotificationCenterContext';
import NotificationBell from './NotificationBell';
import { cn } from '../lib/styles';
import { Avatar, Button, IconButton } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: IconDefinition;
  end?: boolean;
}

export const BrandMark = ({ light = false }: { light?: boolean }) => (
  <span
    className={cn(
      'grid size-8 place-items-center rounded-[9px] text-[15px] text-white',
      light ? 'bg-white/15' : 'bg-linear-135 from-[#6366f1] to-[#8b5cf6] shadow-[0_4px_10px_-2px_rgb(99_102_241/0.5)]'
    )}
  >
    <FontAwesomeIcon icon={faHeadset} />
  </span>
);

const brandNameClass = 'text-[16px] font-bold tracking-[-0.02em]';

const AppLayout = () => {
  const { logout } = useAuth();
  const user = useCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => setNavOpen(false), [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const links: NavItem[] = [
    { to: '/', label: 'Dashboard', icon: faGauge, end: true },
    { to: '/tickets', label: 'Tickets', icon: faTicket },
  ];

  return (
    // Signed-in pages only: one live notification connection for the whole app
    <NotificationCenterProvider>
      <div className="min-h-screen">
        {/* Fixed on desktop; an off-canvas drawer below the md breakpoint */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-line bg-surface',
            'max-md:w-[min(280px,85vw)] max-md:shadow-lg max-md:transition-[transform,visibility] max-md:duration-200',
            !navOpen && 'max-md:invisible max-md:-translate-x-full'
          )}
        >
          <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
            <BrandMark />
            <span className={brandNameClass}>SupportDesk</span>
            <div className="ml-auto max-md:hidden">
              <NotificationBell placement="sidebar" />
            </div>
          </div>

          <nav className="flex flex-1 flex-col gap-0.5 px-3 py-2">
            <span className="px-2.5 pt-2 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-3">
              Workspace
            </span>
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  cn(
                    'flex h-9 items-center gap-2.5 rounded-sm px-2.5 font-medium text-fg-2 transition-colors max-md:h-11',
                    'hover:bg-surface-hover hover:text-fg [&_svg]:text-fg-3 [&_svg]:transition-colors',
                    isActive &&
                      'bg-primary-soft font-semibold text-primary-ink hover:bg-primary-soft hover:text-primary-ink [&_svg]:text-primary-ink'
                  )
                }
              >
                <FontAwesomeIcon icon={link.icon} fixedWidth />
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex flex-col gap-3 border-t border-line px-3.5 pt-3.5 pb-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar id={user.id} name={user.name} />
              <div className="flex min-w-0 flex-col">
                <strong className="truncate text-md font-semibold">{user.name}</strong>
                <span className="truncate text-xs text-fg-3">{user.email}</span>
              </div>
            </div>
            <div className="flex items-center justify-end">
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <FontAwesomeIcon icon={faRightFromBracket} />
                Sign out
              </Button>
            </div>
          </div>
        </aside>

        {navOpen && (
          <div className="fixed inset-0 z-30 bg-slate-900/45 md:hidden" onClick={() => setNavOpen(false)} />
        )}

        <div className="min-h-screen md:ml-[248px]">
          <header className="sticky top-0 z-20 flex min-h-14 items-center gap-2.5 border-b border-line bg-surface px-3 pt-[env(safe-area-inset-top)] md:hidden">
            <IconButton icon={faBars} className="size-10" onClick={() => setNavOpen(true)} aria-label="Open menu" />
            <span className={cn(brandNameClass, 'flex-1')}>SupportDesk</span>
            <NotificationBell placement="topbar" />
            <Avatar id={user.id} name={user.name} size="sm" />
          </header>
          <main className="mx-auto max-w-[1280px] px-10 pt-8 pb-14 max-md:px-4 max-md:pt-5 max-md:pb-12">
            <Outlet />
          </main>
        </div>
      </div>
    </NotificationCenterProvider>
  );
};

export default AppLayout;
