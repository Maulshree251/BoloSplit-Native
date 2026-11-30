import { AppConfig } from '../config/appConfig';

export type APIErrorKind =
  | 'INVALID_URL'
  | 'UNAUTHORIZED'
  | 'HTTP_ERROR'
  | 'DECODING_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT';

/** Typed networking and backend API error matching iOS APIError. */
export class APIError extends Error {
  readonly kind: APIErrorKind;
  readonly statusCode?: number;

  constructor(kind: APIErrorKind, message: string, statusCode?: number) {
    super(message);
    this.name = 'APIError';
    this.kind = kind;
    this.statusCode = statusCode;
  }
}

export interface AuthHeaderProvider {
  getAuthHeaders(forceRefresh: boolean): Promise<Record<string, string>>;
}

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  query?: QueryParams;
  body?: unknown;
  requiresAuth?: boolean;
}

/** Extracts user-friendly error messages from FastAPI / Pydantic error payloads. */
export function parseServerMessage(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';

  try {
    const parsed = JSON.parse(trimmed) as {
      detail?: string | { msg?: string }[];
      message?: string;
    };
    if (typeof parsed.detail === 'string' && parsed.detail.trim()) {
      return parsed.detail.trim();
    }
    if (Array.isArray(parsed.detail) && parsed.detail.length > 0) {
      const firstMsg = parsed.detail[0]?.msg;
      if (typeof firstMsg === 'string' && firstMsg.trim()) {
        return firstMsg.trim();
      }
    }
    if (typeof parsed.message === 'string' && parsed.message.trim()) {
      return parsed.message.trim();
    }
  } catch {
    // Non-JSON response body falls back to raw text.
  }

  return trimmed;
}

/** Joins base URL, path, and defined query parameters safely. */
export function buildApiUrl(baseUrl: string, path: string, query?: QueryParams): string {
  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!cleanBase) {
    throw new APIError('INVALID_URL', 'Invalid API URL configuration.');
  }

  const url = `${cleanBase}${normalizedPath}`;
  if (!query) return url;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined) {
      params.append(key, String(value));
    }
  }
  const queryString = params.toString();
  return queryString ? `${url}?${queryString}` : url;
}

/**
 * Fetch-based API client with 60s timeout, Firebase/Dev auth injection,
 * automatic 401 refresh-retry, and multipart audio upload.
 */
export class APIClient {
  private readonly baseUrl: string;
  private readonly authProvider: AuthHeaderProvider;
  private readonly timeoutMs: number;

  constructor(
    authProvider: AuthHeaderProvider,
    baseUrl: string = AppConfig.baseURL,
    timeoutMs: number = AppConfig.requestTimeoutMs
  ) {
    this.authProvider = authProvider;
    this.baseUrl = baseUrl;
    this.timeoutMs = timeoutMs;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const rawText = await this.executeWithRetry(path, options);
    try {
      return JSON.parse(rawText) as T;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Invalid JSON response';
      throw new APIError('DECODING_ERROR', `Failed to parse server response: ${msg}`);
    }
  }

  async requestVoid(path: string, options: RequestOptions = {}): Promise<void> {
    await this.executeWithRetry(path, options);
  }

  async uploadAudio<T>(
    path: string,
    fileUri: string,
    fields: Record<string, string>
  ): Promise<T> {
    const formData = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      formData.append(key, value);
    }

    const fileName = fileUri.split('/').pop() || 'voice.m4a';
    // React Native FormData expects { uri, name, type } for local file uploads.
    formData.append('file', {
      uri: fileUri,
      name: fileName,
      type: 'audio/m4a',
    } as unknown as Blob);

    const rawText = await this.executeWithRetry(path, {
      method: 'POST',
      body: formData,
      requiresAuth: true,
    });

    try {
      return JSON.parse(rawText) as T;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Invalid JSON response';
      throw new APIError('DECODING_ERROR', `Failed to parse server response: ${msg}`);
    }
  }

  private async executeWithRetry(path: string, options: RequestOptions): Promise<string> {
    const requiresAuth = options.requiresAuth ?? true;
    try {
      return await this.performRequest(path, options, false);
    } catch (error) {
      if (error instanceof APIError && error.kind === 'UNAUTHORIZED' && requiresAuth) {
        return await this.performRequest(path, options, true);
      }
      throw error;
    }
  }

  private async performRequest(
    path: string,
    options: RequestOptions,
    forceTokenRefresh: boolean
  ): Promise<string> {
    const url = buildApiUrl(this.baseUrl, path, options.query);
    const requiresAuth = options.requiresAuth ?? true;
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (!isFormData && options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    if (requiresAuth) {
      const authHeaders = await this.authProvider.getAuthHeaders(forceTokenRefresh);
      Object.assign(headers, authHeaders);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let response: Response;
    try {
      response = await fetch(url, {
        method: options.method ?? 'GET',
        headers,
        body:
          options.body === undefined
            ? undefined
            : isFormData
              ? (options.body as FormData)
              : JSON.stringify(options.body),
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new APIError('TIMEOUT', 'Request timed out. Please try again.');
      }
      const msg = error instanceof Error ? error.message : 'Unknown network error';
      throw new APIError('NETWORK_ERROR', `Network error: ${msg}`);
    } finally {
      clearTimeout(timer);
    }

    const text = await response.text();

    if (response.ok) {
      return text;
    }

    const serverMsg = parseServerMessage(text);
    if (response.status === 401) {
      throw new APIError(
        'UNAUTHORIZED',
        serverMsg || 'Session expired. Please sign in again.',
        401
      );
    }

    throw new APIError(
      'HTTP_ERROR',
      serverMsg || `Server error (HTTP ${response.status}).`,
      response.status
    );
  }
}
