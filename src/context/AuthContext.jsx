import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { staffAuthApi } from '../api/endpoints';
import { STAFF_TOKEN_KEY } from '../lib/api';
import { names } from '../lib/normalize';

const AuthContext = createContext(null);

// Permissions that open some part of the admin panel
const ADMIN_PERMISSIONS = [
  'events.manage',
  'dashboard.view',
  'registrations.view',
  'payments.verify',
  'checkpoints.manage',
  'staff.manage',
  'certificates.manage',
];

function normalizeUser(payload) {
  const user = payload?.user ?? payload?.data?.user ?? payload?.data ?? payload ?? null;
  if (!user || typeof user !== 'object') return null;

  const roleNames = names(user.roles ?? payload?.roles);
  if (typeof user.role === 'string') roleNames.push(user.role);

  const permissionNames = names(user.permissions ?? user.all_permissions ?? payload?.permissions);

  return { ...user, roleNames, permissionNames };
}

function findToken(payload) {
  return payload?.token ?? payload?.access_token ?? payload?.data?.token ?? payload?.data?.access_token ?? null;
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(STAFF_TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const clear = useCallback(() => {
    localStorage.removeItem(STAFF_TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const loadUser = useCallback(async () => {
    const payload = await staffAuthApi.me({ silent: true });
    const normalized = normalizeUser(payload);
    setUser(normalized);
    return normalized;
  }, []);

  // Restore the session when the app opens
  useEffect(() => {
    let active = true;

    if (!token) {
      setReady(true);
      return undefined;
    }

    loadUser()
      .catch(() => active && clear())
      .finally(() => active && setReady(true));

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The API layer fires this event on a 401 response
  useEffect(() => {
    const onExpired = (event) => {
      if (event.detail?.area === 'staff') clear();
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [clear]);

  const login = useCallback(
      async (username, password) => {
    const payload = await staffAuthApi.login(username, password);
      const newToken = findToken(payload);

      if (!newToken) {
        const error = new Error('Login failed. Please try again.');
        error.friendly = error.message;
        throw error;
      }

      localStorage.setItem(STAFF_TOKEN_KEY, newToken);
      setToken(newToken);

      try {
        return await loadUser();
      } catch {
        const fallback = normalizeUser(payload);
        setUser(fallback);
        return fallback;
      }
    },
    [loadUser]
  );

  const logout = useCallback(async () => {
    try {
      await staffAuthApi.logout();
    } catch {
      // The token is removed locally even if the server call fails
    }
    clear();
  }, [clear]);

  const value = useMemo(() => {
    const roleNames = user?.roleNames ?? [];
    const permissionNames = user?.permissionNames ?? [];
    const isSuperAdmin = roleNames.includes('super_admin');
    const can = (permission) => isSuperAdmin || permissionNames.includes(permission);

    return {
      token,
      user,
      ready,
      isAuthenticated: Boolean(token && user),
      isSuperAdmin,
      isAdmin: isSuperAdmin || roleNames.includes('admin'),
      roleNames,
      can,
      hasAdminAccess: isSuperAdmin || roleNames.includes('admin') || ADMIN_PERMISSIONS.some(can),
      login,
      logout,
      reloadUser: loadUser,
    };
  }, [token, user, ready, login, logout, loadUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
