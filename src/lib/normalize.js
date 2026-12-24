// Small helpers that read API responses whether they are wrapped in "data" or not.
// They keep the pages working if a controller returns { data: [...] } or a plain array.

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export function asList(payload, ...keys) {
  if (Array.isArray(payload)) return payload;
  if (!isObject(payload)) return [];

  for (const key of keys) {
    if (Array.isArray(payload[key])) return payload[key];
  }

  if (Array.isArray(payload.data)) return payload.data;

  if (isObject(payload.data)) {
    for (const key of keys) {
      if (Array.isArray(payload.data[key])) return payload.data[key];
    }
    if (Array.isArray(payload.data.data)) return payload.data.data;
  }

  return [];
}

export function asItem(payload, ...keys) {
  if (!isObject(payload)) return payload ?? null;

  for (const key of keys) {
    if (isObject(payload[key])) return payload[key];
  }

  if (isObject(payload.data)) {
    for (const key of keys) {
      if (isObject(payload.data[key])) return payload.data[key];
    }
    return payload.data;
  }

  return payload;
}

/** Laravel paginator (plain or API resource) -> { items, page, lastPage, total } */
export function asPage(payload, ...keys) {
  const items = asList(payload, ...keys);

  let source = payload || {};
  if (isObject(payload?.meta)) source = payload.meta;
  else if (isObject(payload?.data) && 'current_page' in payload.data) source = payload.data;

  const page = Number(source.current_page) || 1;
  const lastPage = Number(source.last_page) || 1;
  const total = Number(source.total ?? items.length) || items.length;

  return { items, page, lastPage, total };
}

/** ["a", {name: "b"}] -> ["a", "b"] */
export function names(list) {
  if (!Array.isArray(list)) return [];
  return list.map((item) => (typeof item === 'string' ? item : item?.name)).filter(Boolean);
}

/** Finds the QR token in any registration response shape */
export function findQrToken(payload) {
  if (!isObject(payload)) return null;

  return (
    payload.qr_token ||
    payload.registration?.qr_token ||
    payload.data?.qr_token ||
    payload.data?.registration?.qr_token ||
    null
  );
}
