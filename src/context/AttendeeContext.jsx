import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { attendeeApi } from '../api/endpoints';
import { ATTENDEE_TOKEN_KEY } from '../lib/api';

const AttendeeContext = createContext(null);

export function AttendeeProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(ATTENDEE_TOKEN_KEY));
  const [attendee, setAttendee] = useState(null);
  const [ready, setReady] = useState(false);

  const clear = useCallback(() => {
    localStorage.removeItem(ATTENDEE_TOKEN_KEY);
    setToken(null);
    setAttendee(null);
  }, []);

  useEffect(() => {
    let active = true;

    if (!token) {
      setReady(true);
      return undefined;
    }

    attendeeApi
      .me({ silent: true })
      .then((payload) => active && setAttendee(payload?.attendee ?? payload))
      .catch(() => active && clear())
      .finally(() => active && setReady(true));

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onExpired = (event) => {
      if (event.detail?.area === 'attendee') clear();
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [clear]);

  const requestCode = useCallback((login) => attendeeApi.requestCode(login), []);

  const verifyCode = useCallback(async (login, code) => {
    const payload = await attendeeApi.verifyCode(login, code);
    localStorage.setItem(ATTENDEE_TOKEN_KEY, payload.token);
    setToken(payload.token);
    setAttendee(payload.attendee);
    return payload.attendee;
  }, []);

  const logout = useCallback(async () => {
    try {
      await attendeeApi.logout();
    } catch {
      // The token is removed locally even if the server call fails
    }
    clear();
  }, [clear]);

  const value = useMemo(
    () => ({
      token,
      attendee,
      ready,
      isAuthenticated: Boolean(token && attendee),
      requestCode,
      verifyCode,
      logout,
    }),
    [token, attendee, ready, requestCode, verifyCode, logout]
  );

  return <AttendeeContext.Provider value={value}>{children}</AttendeeContext.Provider>;
}

export function useAttendee() {
  const context = useContext(AttendeeContext);
  if (!context) throw new Error('useAttendee must be used inside AttendeeProvider');
  return context;
}
