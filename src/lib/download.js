import { api } from './api';

/** Downloads a protected file (needs the Bearer token, so a plain link cannot be used). */
export async function downloadFile(url, { params, fallbackName = 'download' } = {}) {
  const response = await api.get(url, { params, responseType: 'blob' });

  const disposition = response.headers['content-disposition'] || '';
  const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  const fileName = match ? decodeURIComponent(match[1]) : fallbackName;

  const href = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(href), 2000);
}

/** Loads a protected image and returns a temporary URL for <img src>. */
export async function fetchObjectUrl(url, params, config = {}) {
  const response = await api.get(url, { params, responseType: 'blob', ...config });
  return URL.createObjectURL(response.data);
}
