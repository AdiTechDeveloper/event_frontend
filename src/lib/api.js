import axios from 'axios';
import { toast } from 'sonner';
import { friendlyError } from './errors';

export const STAFF_TOKEN_KEY = 'ev_staff_token';
export const ATTENDEE_TOKEN_KEY = 'ev_attendee_token';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { Accept: 'application/json' },
  timeout: 45000,
});

/** Full URL for things like <img src>, which do not go through axios. */
export const apiUrl = (path) => `${API_BASE_URL}${path}`;

const isAttendeeUrl = (url = '') => url.startsWith('/attendee');

// Login endpoints answer 401/422 for wrong details, that is not an expired session
const AUTH_ENDPOINTS = ['/login', '/attendee/login-code', '/attendee/verify-code'];

api.interceptors.request.use((config) => {
  const key = isAttendeeUrl(config.url) ? ATTENDEE_TOKEN_KEY : STAFF_TOKEN_KEY;
  const token = localStorage.getItem(key);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config || {};

    // Error bodies of file downloads arrive as a Blob, read them as JSON first
    if (error.response?.data instanceof Blob) {
      try {
        error.response.data = JSON.parse(await error.response.data.text());
      } catch {
        error.response.data = {};
      }
    }

    const info = friendlyError(error);
    error.isApiError = true;
    error.friendly = info.message;
    error.fieldErrors = info.fieldErrors;
    error.status = info.status;

    const url = config.url || '';

    if (info.status === 401 && !AUTH_ENDPOINTS.includes(url)) {
      const area = isAttendeeUrl(url) ? 'attendee' : 'staff';
      localStorage.removeItem(area === 'attendee' ? ATTENDEE_TOKEN_KEY : STAFF_TOKEN_KEY);
      window.dispatchEvent(new CustomEvent('auth:expired', { detail: { area } }));
    }

    // Every error is shown as a toast unless the caller handles it itself ({ silent: true })
    if (!config.silent) {
      toast.error(info.message, { id: info.message });
    }

    return Promise.reject(error);
  }
);
