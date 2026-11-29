const base = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(status, data) {
    super(data.message || 'The request could not be completed.');
    this.status = status;
    this.fields = data.fields || {};
  }
}

export async function request(path, { data, user, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (user) headers.Authorization = 'Bearer ' + await user.getIdToken();
  if (data !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(base + '/api' + path, {
      method: data === undefined ? 'GET' : 'POST',
      headers,
      body: data === undefined ? undefined : JSON.stringify(data),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('Could not reach Entriva. Check your connection and try again.');
  }

  const json = await response.json().catch(() => null);
  if (!json) throw new Error('Entriva is temporarily unavailable. Try again in a moment.');
  if (!response.ok) throw new ApiError(response.status, json);
  return json;
}
