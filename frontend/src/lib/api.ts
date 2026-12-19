// Every call from the browser to the backend (/api/...) goes through this one function.
// - Sends JSON, and a POST whenever a body is given (otherwise a GET).
// - Gives up after 55 seconds (the AI can be slow, the server stops at 120 s).
// - A 401 means "not logged in (any more)": go to /login.
// - Any error becomes a short message the user can read.
export async function api<T = any>(path: string, body?: object): Promise<T> {
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(55000)
  });
  if (response.status === 401) {
    location.assign('/login');
    throw new Error('Please log in again.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : "Can't connect right now. Please try again shortly.");
  return data as T;
}

/** The text to show for a failed call. */
export function errorText(error: unknown): string {
  if (error instanceof Error && error.name === 'TimeoutError') return 'The server took too long. Please try again.';
  return error instanceof Error ? error.message : 'Something went wrong.';
}
