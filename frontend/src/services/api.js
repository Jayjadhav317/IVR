export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace(/\/$/, '');

function withQuery(path, params = {}) {
  const used = Object.entries(params).filter(([, value]) => value !== '' && value != null);
  const query = new URLSearchParams(used).toString();
  return query ? `${path}?${query}` : path;
}

export const endpoints = {
  stats: () => '/dashboard/stats',
  recentCalls: () => '/dashboard/recent-calls',
  calls: (params) => withQuery('/calls', params),
  callRecording: (callId) => `/calls/${callId}/recording`,
  recordings: (params) => withQuery('/recordings', params),
};

export const recordingStreamUrl = (id) => `${API_URL}/recordings/${id}/stream`;
export const recordingDownloadUrl = (id) => `${API_URL}/recordings/${id}/download`;

async function request(path, options) {
  let response;
  try {
    response = await fetch(API_URL + path, options);
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error('Cannot reach the server. Check that the backend is running.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || `Request failed (${response.status})`);
  return body;
}

export const getJson = (path, { signal } = {}) => request(path, { signal });

const adminHeader = (password) => ({ 'X-Admin-Password': encodeURIComponent(password) });

export async function fetchSettings(password) {
  return (await request('/settings', { headers: adminHeader(password) })).data;
}

export async function saveDeviceKey(password, key) {
  const { data } = await request('/settings/device-key', {
    method: 'PUT',
    headers: { ...adminHeader(password), 'Content-Type': 'application/json' },
    body: JSON.stringify({ key }),
  });
  return data;
}
