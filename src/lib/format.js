const TIME_ZONE = 'Asia/Kolkata';

const toDate = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export function formatDate(value, options = {}) {
  const date = toDate(value);
  if (!date) return '—';

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: TIME_ZONE,
    ...options,
  }).format(date);
}

export function formatTime(value) {
  const date = toDate(value);
  if (!date) return '—';

  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: TIME_ZONE,
  }).format(date);
}

export function formatDateTime(value) {
  const date = toDate(value);
  if (!date) return '—';
  return `${formatDate(date)}, ${formatTime(date)}`;
}

export function formatDateRange(start, end) {
  const from = toDate(start);
  const to = toDate(end);
  if (!from) return '—';
  if (!to) return formatDateTime(from);

  if (formatDate(from) === formatDate(to)) {
    return `${formatDate(from, { weekday: 'short' })} · ${formatTime(from)} – ${formatTime(to)}`;
  }

  return `${formatDate(from, { year: undefined })} – ${formatDate(to)}`;
}

export function dayAndMonth(value) {
  const date = toDate(value);
  if (!date) return { day: '--', month: '' };

  return {
    day: new Intl.DateTimeFormat('en-IN', { day: '2-digit', timeZone: TIME_ZONE }).format(date),
    month: new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: TIME_ZONE }).format(date).toUpperCase(),
  };
}

export function money(amount) {
  const number = Number(amount);
  if (!Number.isFinite(number)) return '—';

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: number % 1 === 0 ? 0 : 2,
  }).format(number);
}

export function formatNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? new Intl.NumberFormat('en-IN').format(number) : '—';
}

export function humanize(key = '') {
  return String(key)
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** ISO date from the API -> value for <input type="datetime-local"> in Indian time */
export function toInputDateTime(value) {
  const date = toDate(value);
  if (!date) return '';

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value])
  );

  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** Value of <input type="datetime-local"> -> "YYYY-MM-DD HH:mm:00" for Laravel */
export function fromInputDateTime(value) {
  return value ? `${value.replace('T', ' ')}:00` : '';
}

/**
 * During development, file URLs from Laravel may point to a different host or port
 * (APP_URL). They are turned into relative paths so the Vite proxy serves them.
 */
export function mediaUrl(url) {
  if (!url) return null;

  if (import.meta.env.DEV && /^https?:\/\//.test(url)) {
    const storageIndex = url.indexOf('/storage/');
    if (storageIndex > -1) return url.slice(storageIndex);

    const apiIndex = url.indexOf('/api/');
    if (apiIndex > -1) return url.slice(apiIndex);
  }

  return url;
}

/** "T-shirt Size" -> "t_shirt_size" */
export function toFieldKey(text = '') {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
}
