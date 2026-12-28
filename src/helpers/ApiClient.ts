export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

export interface RequestOptions {
  token?: string | null;
  params?: QueryParams;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

export interface PostOptions extends RequestOptions {
  body?: unknown;
}

export class HttpError extends Error {
  public readonly status: number;
  public readonly data: unknown;

  constructor(status: number, message: string, data: unknown) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.data = data;
  }
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly defaultToken?: string | null;

  constructor(baseUrl = '', defaultToken?: string | null) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.defaultToken = defaultToken;
  }

  get<TResponse = unknown>(endpoint: string, options: RequestOptions = {}): Promise<TResponse> {
    return this.request<TResponse>('GET', endpoint, options);
  }

  post<TResponse = unknown>(endpoint: string, options: PostOptions = {}): Promise<TResponse> {
    return this.request<TResponse>('POST', endpoint, options, options.body);
  }

  private async request<TResponse>(
    method: 'GET' | 'POST',
    endpoint: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<TResponse> {
    const url = this.buildUrl(endpoint, options.params);
    const headers = this.buildHeaders(options.token, body);

    if (options.headers) {
      new Headers(options.headers).forEach((value, key) => {
        headers.set(key, value);
      });
    }

    const init: RequestInit = {
      method,
      headers,
      signal: options.signal,
    };

    if (method === 'POST' && body !== undefined) {
      init.body =
        body instanceof FormData || typeof body === 'string'
          ? body
          : JSON.stringify(body);
    }

    const res = await fetch(url, init);
    const contentType = res.headers.get('content-type') ?? '';
    const data = contentType.includes('application/json')
      ? await res.json().catch(() => null)
      : await res.text().catch(() => '');

    if (!res.ok) {
      throw new HttpError(res.status, `HTTP ${res.status} on ${method} ${url}`, data);
    }

    return data as TResponse;
  }

  private buildUrl(endpoint: string, params?: QueryParams): string {
    const path = endpoint.startsWith('http')
      ? endpoint
      : `${this.baseUrl}/${endpoint.replace(/^\/+/, '')}`;

    if (!params) return path;

    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        searchParams.set(key, String(value));
      }
    }

    const query = searchParams.toString();
    return query ? `${path}?${query}` : path;
  }

  private buildHeaders(token: string | null | undefined, body: unknown): Headers {
    const headers = new Headers();

    const effectiveToken = token !== undefined ? token : this.defaultToken;
    if (effectiveToken && effectiveToken.trim().length > 0) {
      headers.set('Authorization', `Bearer ${effectiveToken.trim()}`);
    }

    if (body !== undefined && !(body instanceof FormData) && typeof body !== 'string') {
      headers.set('Content-Type', 'application/json');
    }

    return headers;
  }
}