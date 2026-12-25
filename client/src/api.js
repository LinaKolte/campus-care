export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function api(path, {
  token = localStorage.getItem('campuscare_token'),
  body,
  method = 'GET',
  headers = {}
} = {}) {
  const form = body instanceof FormData;
  const contentTypeSet = Object.keys(headers).some(key => key.toLowerCase() === 'content-type');
  const requestBody = form || typeof body === 'string' ? body : body && JSON.stringify(body);
  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: {
        ...headers,
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body && !form && !contentTypeSet && { 'Content-Type': 'application/json' })
      },
      body: requestBody
    });
  } catch {
    throw new Error('Unable to connect to CampusCare. Check that the server is running and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Request failed');
    error.status = res.status;
    throw error;
  }
  return data;
}

export function assetUrl(path) {
  if (!path || /^https?:\/\//i.test(path)) return path;
  return API_URL + (path.startsWith('/') ? path : '/' + path);
}
