const base = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(status, data) {
    super(data.message || 'The request could not be completed.');
    this.status = status;
    this.fields = data.fields || {};
  }
}

export async function request(path, { data, user, signal, file = false, method = data === undefined ? 'GET' : 'POST' } = {}) {
  const headers = { Accept: file ? 'text/csv, application/json' : 'application/json' };
  if (user) {
    try {
      headers.Authorization = 'Bearer ' + await user.getIdToken();
    } catch (error) {
      if (error.code === 'auth/network-request-failed') throw new Error('Could not reach the sign-in service. Check your connection and try again.');
      throw new ApiError(401, { message: 'Your staff session could not be verified. Sign in again.' });
    }
  }
  if (data !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(base + '/api' + path, {
      method,
      headers,
      body: data === undefined ? undefined : JSON.stringify(data),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('Could not reach Entriva. Check your connection and try again.');
  }

  if (file && response.ok && response.headers.get('content-type')?.startsWith('text/csv')) {
    const filename = response.headers.get('content-disposition')?.match(/filename="?([\w.-]+\.csv)"?/i)?.[1] ?? 'attendees.csv';
    return { blob: await response.blob(), filename };
  }
  const json = await response.json().catch(() => null);
  if (!json) throw new Error('Entriva is temporarily unavailable. Try again in a moment.');
  if (!response.ok) throw new ApiError(response.status, json);
  return json;
}
