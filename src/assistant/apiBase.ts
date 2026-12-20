export function getApiBase(): string {
  try {
    const win = window as unknown as { SUBHAM_AI_API_BASE?: string };
    const fromWindow = typeof win.SUBHAM_AI_API_BASE === 'string' ? win.SUBHAM_AI_API_BASE.trim() : '';
    const fromEnv = typeof import.meta.env?.VITE_ASSISTANT_API_ORIGIN === 'string'
      ? import.meta.env.VITE_ASSISTANT_API_ORIGIN.trim()
      : '';
    const raw = fromWindow || fromEnv;
    return raw.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function buildApiUrl(path: string): string {
  const base = getApiBase();
  return base ? `${base}${path}` : path;
}

export function buildWsUrl(path: string): string {
  const base = getApiBase();
  if (base) {
    const parsed = new URL(base);
    const proto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${parsed.host}${path}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${path}`;
}
