import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CalendarDays,
  CreditCard,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPin,
  Palette,
  UsersRound,
  Menu,
  QrCode,
  ScanLine,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import Logo from '../components/Logo';
import { Avatar, cx } from '../components/ui';
import { useAuth } from '../context/AuthContext';

function NavItem({ to, label, icon: Icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cx(
          'group flex h-12 items-center gap-3 rounded-xl px-4 text-[15px] font-semibold transition',
          isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-500 hover:bg-ink-50 hover:text-ink-900'
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={cx('h-5 w-5 shrink-0', isActive ? 'text-brand-600' : 'text-ink-300 group-hover:text-brand-500')} />
          <span className="truncate">{label}</span>
          {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-500" />}
        </>
      )}
    </NavLink>
  );
}

export default function AdminLayout() {
  const { user, logout, can, isSuperAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const eventId = location.pathname.match(/^\/admin\/events\/(\d+)/)?.[1];

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const base = `/admin/events/${eventId}`;

  const eventNav = eventId
    ? [
      { to: base, label: 'Overview', icon: LayoutDashboard, end: true, show: true },
      { to: `${base}/registrations`, label: 'Registrations', icon: Users, show: can('registrations.view') },
      { to: `${base}/payments`, label: 'Payments', icon: CreditCard, show: can('payments.verify') },
      { to: `${base}/checkpoints`, label: 'Checkpoints', icon: MapPin, show: can('checkpoints.manage') },
      { to: `${base}/scans`, label: 'Scan log', icon: ScanLine, show: can('dashboard.view') },
      { to: `${base}/form`, label: 'Registration form', icon: ListChecks, show: can('events.manage') },
      { to: `${base}/certificate`, label: 'Certificate', icon: Award, show: can('certificates.manage') },
         { to: `${base}/members`, label: 'Members', icon: UsersRound, show: can('events.manage') },
      { to: `${base}/branding`, label: 'Branding and WhatsApp', icon: Palette, show: can('events.manage') },
      { to: `${base}/settings`, label: 'Event settings', icon: Settings, show: can('events.manage') },
    ].filter((item) => item.show)
    : [];

  const mainNav = [
    { to: '/admin', label: 'All events', icon: CalendarDays, end: true, show: true },
    { to: '/admin/team', label: 'Staff', icon: UserCog, show: can('staff.manage') },
    { to: '/admin/admins', label: 'Admins', icon: ShieldCheck, show: isSuperAdmin },
  ].filter((item) => item.show);

  const roleLabel = isSuperAdmin ? 'Super admin' : user?.roleNames?.includes('admin') ? 'Admin' : 'Staff';

  const signOut = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const sidebar = (
    <div className="flex h-full flex-col border-r border-ink-100 bg-white">
      <div className="flex h-20 items-center justify-between px-6">
        <Logo to="/admin" light />
        <button
          type="button"
          className="rounded-xl p-2 text-ink-500 hover:bg-ink-50 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      <nav className="flex-1 space-y-8 overflow-y-auto px-4 py-4">
        {eventId && (
          <div>
            <NavLink
              to="/admin"
              className="mb-3 flex items-center gap-2 px-4 text-xs font-bold uppercase tracking-[0.16em] text-brand-600 hover:text-brand-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> This event
            </NavLink>
            <div className="space-y-1">
              {eventNav.map((item) => (
                <NavItem key={item.to} {...item} />
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="mb-3 px-4 text-xs font-bold uppercase tracking-[0.16em] text-ink-400">Workspace</p>
          <div className="space-y-1">
            {mainNav.map((item) => (
              <NavItem key={item.to} {...item} />
            ))}
            <NavItem to="/scanner" label="Open scanner" icon={QrCode} />
          </div>
        </div>
      </nav>

      <div className="border-t border-ink-100 p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-ink-50 p-3">
          <Avatar name={user?.name} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink-900">{user?.name}</p>
            <p className="truncate text-xs text-ink-400">{roleLabel}</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="rounded-xl p-2.5 text-ink-400 transition hover:bg-white hover:text-ink-900"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-900/30 backdrop-blur-sm animate-fade-in" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-[85%] max-w-xs shadow-2xl animate-slide-up">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-ink-100/60 bg-canvas/85 px-4 backdrop-blur-xl lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-xl p-2.5 text-ink-700 hover:bg-ink-50"
            aria-label="Open menu"
          >
            <Menu className="h-6 w-6" />
          </button>
          <Logo to="/admin" />
          <Avatar name={user?.name} size="sm" />
        </header>

        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
