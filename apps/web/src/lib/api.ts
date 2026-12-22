export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:4000';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const authHeader: Record<string, string> = {};
  const resolvedToken = token ?? (typeof window !== 'undefined' ? localStorage.getItem('krikbuzz_token') : null);

  if (resolvedToken) {
    authHeader['Authorization'] = `Bearer ${resolvedToken}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...authHeader,
      ...(headers as Record<string, string> | undefined),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, data.error || `Request failed (${res.status})`, data.code);
  }

  return data as T;
}

export function getMatchWsUrl(matchId: string, sinceSeq?: number | null): string {
  const base = WS_URL.replace(/\/$/, '');
  const sinceQuery = sinceSeq !== null && sinceSeq !== undefined ? `&since=${sinceSeq}` : '';
  return `${base}/ws?matchId=${encodeURIComponent(matchId)}${sinceQuery}`;
}
