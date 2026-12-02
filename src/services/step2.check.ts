import { APIClient, APIError, buildApiUrl, parseServerMessage } from './apiClient';
import {
  AuthService,
  isValidEmail,
  makeDevUser,
  type AuthUser,
  type FirebaseTokenProvider,
  type StorageAdapter,
} from './authService';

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

  // 3b. FirebaseTokenProvider wiring (Google Sign-In, Bearer header, async restore, signOut)
  let mockFbUser: AuthUser | null = null;
  let fbSignOutCalled = false;
  const fbProvider: FirebaseTokenProvider = {
    async waitForAuthReady() {
      return mockFbUser;
    },
    getCurrentUser() {
      return mockFbUser;
    },
    async getIdToken(forceRefresh: boolean) {
      return forceRefresh ? 'fresh-fb-jwt' : 'cached-fb-jwt';
    },
    async signInWithGoogle() {
      mockFbUser = {
        uid: 'fb-uid-1',
        email: 'ansh@gmail.com',
        displayName: 'Ansh',
        photoURL: null,
        isDevMode: false,
      };
      return mockFbUser;
    },
    async signOut() {
      fbSignOutCalled = true;
      mockFbUser = null;
    },
  };

  const fbStorage = new MemoryStorage();
  const fbAuth = new AuthService(fbStorage, fbProvider);
  await fbAuth.signInWithDevEmail('dev@example.com');
  const signedInGoogle = await fbAuth.signInWithGoogle();
  assert(signedInGoogle.uid === 'fb-uid-1' && !signedInGoogle.isDevMode, 'signInWithGoogle returns Firebase user');
  assert((await fbAuth.getAuthHeaders(false)).Authorization === 'Bearer cached-fb-jwt', 'uses Bearer token');
  assert((await fbAuth.getAuthHeaders(true)).Authorization === 'Bearer fresh-fb-jwt', 'forwards forceRefresh');
  assert((await fbStorage.getItem('bolosplit.dev.userEmail')) === null, 'Google sign-in clears dev email');

  const fbAuthReloaded = new AuthService(fbStorage, fbProvider);
  assert((await fbAuthReloaded.restoreSession())?.uid === 'fb-uid-1', 'waitForAuthReady restores Firebase session');
  await fbAuthReloaded.signOut();
  assert(fbSignOutCalled && (await fbAuthReloaded.restoreSession()) === null, 'signOut invokes provider signOut');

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

    // 5. uploadAudio uses XHR multipart FormData and honors 401 refresh-retry
    const g = globalThis as { XMLHttpRequest?: unknown; FormData?: unknown };
    const originalXhr = g.XMLHttpRequest;
    const originalFormData = g.FormData;
    const appendedParts: [string, unknown][] = [];

    class MockFormData {
      append(name: string, value: unknown) {
        appendedParts.push([name, value]);
      }
    }

    let xhrAttempt = 0;
    class MockXHR {
      status = 0;
      responseText = '';
      timeout = 0;
      headers: Record<string, string> = {};
      onload: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      onerror: (() => void) | null = null;

      open(method: string, url: string) {
        assert(method === 'POST', 'uploadAudio opens POST request');
        assert(url === 'https://api.test/voice/audio', 'uploadAudio resolves URL');
      }
      setRequestHeader(key: string, value: string) {
        this.headers[key] = value;
      }
      send(body: unknown) {
        assert(body instanceof MockFormData, 'uploadAudio sends FormData');
        xhrAttempt += 1;
        if (xhrAttempt === 1) {
          assert(this.headers.Authorization === 'Bearer old-token', 'first XHR uses initial token');
          this.status = 401;
          this.responseText = JSON.stringify({ detail: 'Expired' });
        } else {
          assert(this.headers.Authorization === 'Bearer fresh-token', 'retry XHR uses fresh token');
          this.status = 200;
          this.responseText = JSON.stringify({ status: 'SUCCESS', action_type: 'GET' });
        }
        this.onload?.();
      }
    }

    g.FormData = MockFormData;
    g.XMLHttpRequest = MockXHR;
    try {
      const uploadRes = await client.uploadAudio<{ status: string }>('/voice/audio', 'file:///tmp/test.m4a', {
        client_timestamp_iso: '2026-12-02T12:00:00+05:30',
      });
      assert(uploadRes.status === 'SUCCESS', 'uploadAudio parsed XHR JSON response');
      assert(xhrAttempt === 2, 'uploadAudio retried once on 401');
      assert(
        appendedParts.some(
          ([k, v]) =>
            k === 'file' &&
            typeof v === 'object' &&
            v !== null &&
            (v as { uri?: string; name?: string; type?: string }).uri === 'file:///tmp/test.m4a' &&
            (v as { name?: string }).name === 'test.m4a' &&
            (v as { type?: string }).type === 'audio/m4a'
        ),
        'uploadAudio appended native { uri, name, type } file part'
      );
    } finally {
      g.XMLHttpRequest = originalXhr;
      g.FormData = originalFormData;
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
}
