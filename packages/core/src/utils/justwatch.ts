import { makeRequest } from './http/index.js';

/** What is on which service, and who is in it. Needs no key. */
export async function justWatch<T>(
  query: string,
  variables: Record<string, unknown>
): Promise<T> {
  const response = await makeRequest('https://apis.justwatch.com/graphql', {
    method: 'POST',
    timeout: 10000,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    ignoreRecursion: true,
  });
  if (!response.ok) throw new Error(`JustWatch: HTTP ${response.status}`);
  const { data } = (await response.json()) as { data?: T | null };
  if (!data) throw new Error('JustWatch: unexpected answer');
  return data;
}
