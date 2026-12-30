const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace(/\/$/, '');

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

export async function getJson(path, { signal } = {}) {
  let response;
  try {
    response = await fetch(API_URL + path, { signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error('Cannot reach the server. Check that the backend is running.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || `Request failed (${response.status})`);
  return body;
}
