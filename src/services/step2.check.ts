import { APIClient, APIError, buildApiUrl, parseServerMessage } from './apiClient';
import { AuthService, isValidEmail, makeDevUser, type StorageAdapter } from './authService';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

class MemoryStorage implements StorageAdapter {
  private map = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
  async removeItem(key: string): Promise<void> {
    this.map.delete(key);
  }
}

export async function runStep2Checks(): Promise<void> {
  // 1. FastAPI error payload parsing
  assert(
    parseServerMessage('{"detail":"Invalid invite code."}') === 'Invalid invite code.',
    'parses string detail'
  );
  assert(
    parseServerMessage('{"detail":[{"msg":"Field required"}]}') === 'Field required',
    'parses pydantic validation detail array'
  );
  assert(parseServerMessage('plain text error') === 'plain text error', 'plain text fallback');

  // 2. URL builder
  assert(
    buildApiUrl('https://bolosplit.onrender.com/', '/balances', { group_id: 'g1', empty: undefined }) ===
      'https://bolosplit.onrender.com/balances?group_id=g1',
    'buildApiUrl trims slashes and skips undefined params'
  );

  // 3. Dev email validation & AuthService persistence
  assert(isValidEmail('TestUser@Example.com') === true, 'valid email');
  assert(isValidEmail('not-an-email') === false, 'invalid email');
  assert(makeDevUser('Ansh@gmail.com').displayName === 'Ansh', 'makeDevUser displayName');

  const storage = new MemoryStorage();
  const auth = new AuthService(storage);
  assert((await auth.restoreSession()) === null, 'empty storage restores null');

  await auth.signInWithDevEmail('  DevUser@Example.com ');
  const headers = await auth.getAuthHeaders(false);
  assert(headers['X-User-Email'] === 'devuser@example.com', 'X-User-Email header set');

  const authReloaded = new AuthService(storage);
  const restored = await authReloaded.restoreSession();
  assert(restored?.email === 'devuser@example.com', 'session restored from storage');

  await authReloaded.signOut();
  assert((await authReloaded.restoreSession()) === null, 'signOut clears storage');

  // 4. APIClient 401 refresh-retry & 204 void handling (mocked global fetch)
  const originalFetch = globalThis.fetch;
  let calls = 0;
  const seenRefreshFlags: boolean[] = [];

  globalThis.fetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    calls += 1;
    const h = init?.headers as Record<string, string>;
    if (calls === 1) {
      assert(h.Authorization === 'Bearer old-token', 'first call uses initial token');
      return new Response(JSON.stringify({ detail: 'Token expired' }), { status: 401 });
    }
    if (calls === 2) {
      assert(h.Authorization === 'Bearer fresh-token', 'retry uses refreshed token');
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
    return new Response(null, { status: 204 });
  }) as typeof fetch;

  try {
    const client = new APIClient(
      {
        async getAuthHeaders(forceRefresh: boolean) {
          seenRefreshFlags.push(forceRefresh);
          return { Authorization: forceRefresh ? 'Bearer fresh-token' : 'Bearer old-token' };
        },
      },
      'https://api.test'
    );

    const res = await client.request<{ ok: boolean }>('/balances');
    assert(res.ok === true, '401 retry returned parsed JSON');
    assert(
      seenRefreshFlags[0] === false && seenRefreshFlags[1] === true,
      '401 triggered forceRefresh=true on retry'
    );

    await client.requestVoid('/expenses/1', { method: 'DELETE' });

    let caughtError: unknown = null;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ detail: 'Alias conflict' }), { status: 409 })) as typeof fetch;
    try {
      await client.request('/friends', { method: 'POST', body: {} });
    } catch (err) {
      caughtError = err;
    }
    assert(
      caughtError instanceof APIError &&
        caughtError.statusCode === 409 &&
        caughtError.message === 'Alias conflict',
      'throws typed APIError for HTTP 409'
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}
