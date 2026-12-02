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

function parseJsonResponse<T>(rawText: string): T {
  try {
    return JSON.parse(rawText) as T;
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Invalid JSON response';
    throw new APIError('DECODING_ERROR', `Failed to parse server response: ${msg}`);
  }
}

function handleHttpStatus(status: number, text: string): string {
  if (status >= 200 && status < 300) {
    return text;
  }

  const serverMsg = parseServerMessage(text);
  if (status === 401) {
    throw new APIError(
      'UNAUTHORIZED',
      serverMsg || 'Session expired. Please sign in again.',
      401
    );
  }

  throw new APIError(
    'HTTP_ERROR',
    serverMsg || `Server error (HTTP ${status}).`,
    status
  );
}

/**
 * API client with 60s timeout, Firebase/Dev auth injection,
 * automatic 401 refresh-retry, and native XHR multipart audio upload
 * (bypassing Expo SDK 58 expo/fetch FormDataPart restriction on { uri, name, type }).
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
    const requiresAuth = options.requiresAuth ?? true;
    const rawText = await this.executeWithRetry(requiresAuth, (forceRefresh) =>
      this.performRequest(path, options, forceRefresh)
    );
    return parseJsonResponse<T>(rawText);
  }

  async requestVoid(path: string, options: RequestOptions = {}): Promise<void> {
    const requiresAuth = options.requiresAuth ?? true;
    await this.executeWithRetry(requiresAuth, (forceRefresh) =>
      this.performRequest(path, options, forceRefresh)
    );
  }

  async uploadAudio<T>(
    path: string,
    fileUri: string,
    fields: Record<string, string>
  ): Promise<T> {
    const rawText = await this.executeWithRetry(true, (forceRefresh) =>
      this.performUploadXhr(path, fileUri, fields, forceRefresh)
    );
    return parseJsonResponse<T>(rawText);
  }

  private async executeWithRetry(
    requiresAuth: boolean,
    operation: (forceRefresh: boolean) => Promise<string>
  ): Promise<string> {
    try {
      return await operation(false);
    } catch (error) {
      if (error instanceof APIError && error.kind === 'UNAUTHORIZED' && requiresAuth) {
        return await operation(true);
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

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (options.body !== undefined) {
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
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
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
    return handleHttpStatus(response.status, text);
  }

  private async performUploadXhr(
    path: string,
    fileUri: string,
    fields: Record<string, string>,
    forceTokenRefresh: boolean
  ): Promise<string> {
    const url = buildApiUrl(this.baseUrl, path);
    const authHeaders = await this.authProvider.getAuthHeaders(forceTokenRefresh);

    const formData = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      formData.append(key, value);
    }

    const fileName = fileUri.split('/').pop() || 'voice.m4a';
    // RN XMLHttpRequest streams { uri, name, type } natively via FormData.getParts().
    formData.append('file', {
      uri: fileUri,
      name: fileName,
      type: 'audio/m4a',
    } as unknown as Blob);

    const result = await new Promise<{ status: number; text: string }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.timeout = this.timeoutMs;
      xhr.setRequestHeader('Accept', 'application/json');
      for (const [key, value] of Object.entries(authHeaders)) {
        xhr.setRequestHeader(key, value);
      }

      xhr.onload = () => {
        if (xhr.status === 0) {
          reject(new APIError('NETWORK_ERROR', 'Network error while uploading audio.'));
          return;
        }
        resolve({
          status: xhr.status,
          text: typeof xhr.responseText === 'string' ? xhr.responseText : '',
        });
      };

      xhr.ontimeout = () => {
        reject(new APIError('TIMEOUT', 'Request timed out. Please try again.'));
      };

      xhr.onerror = () => {
        reject(new APIError('NETWORK_ERROR', 'Network error while uploading audio.'));
      };

      xhr.send(formData);
    });

    return handleHttpStatus(result.status, result.text);
  }
}
