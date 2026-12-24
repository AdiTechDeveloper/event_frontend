import { Navigate, useLocation } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAttendee } from '../context/AttendeeContext';
import { EmptyState, PageLoader } from './ui';

export function RequireStaff({ children }) {
  const { ready, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!ready) return <PageLoader fullscreen label="Checking your session…" />;
  if (!isAuthenticated) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;

  return children;
}

export function RequireAttendee({ children }) {
  const { ready, isAuthenticated } = useAttendee();
  const location = useLocation();

  if (!ready) return <PageLoader fullscreen label="Checking your session…" />;
  if (!isAuthenticated) return <Navigate to="/my/login" replace state={{ from: location.pathname }} />;

  return children;
}

export function RequirePermission({ permission, children }) {
  const { can } = useAuth();
  if (can(permission)) return children;

  return (
    <EmptyState
      icon={Lock}
      title="You do not have access to this section"
      text="Please ask your event admin to give you access if you need it."
    />
  );
}

export function RequireSuperAdmin({ children }) {
  const { isSuperAdmin } = useAuth();
  if (isSuperAdmin) return children;

  return (
    <EmptyState icon={Lock} title="Super admin only" text="Only the super admin can open this section." />
  );
}
