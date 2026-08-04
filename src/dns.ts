import { Resolver } from 'node:dns/promises';

export type RecordType = 'A' | 'CNAME';

export interface DnsRecord {
  domain: string;
  type: RecordType;
  status: 'ok' | 'error';
  value: string;
  error: string;
}

export interface ResolveOptions {
  concurrency: number;
  timeoutMs: number;
}

export interface DnsResolver {
  resolve4(domain: string): Promise<string[]>;
  resolveCname(domain: string): Promise<string[]>;
}

const DOMAIN_RE = /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(?:\.(?!-)[a-z0-9-]{1,63}(?<!-))*$/i;

export function parseTypes(raw: string): RecordType[] {
  const seen = new Set<RecordType>();
  for (const part of raw.split(',')) {
    const token = part.trim().toUpperCase();
    if (!token) continue;
    if (token !== 'A' && token !== 'CNAME') {
      throw new Error(`unsupported record type: ${token}`);
    }
    seen.add(token);
  }
  if (seen.size === 0) throw new Error('at least one record type is required');
  return [...seen];
}

export function parseDomains(text: string): string[] {
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const value = line.trim().toLowerCase();
    if (!value || value.startsWith('#')) continue;
    if (!DOMAIN_RE.test(value)) throw new Error(`invalid domain: ${value}`);
    seen.add(value);
  }
  return [...seen];
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${timeoutMs}ms: ${label}`)), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

export async function resolveOne(
  domain: string,
  types: RecordType[],
  resolver: DnsResolver,
  timeoutMs: number,
): Promise<DnsRecord[]> {
  const out: DnsRecord[] = [];
  for (const type of types) {
    try {
      const values = type === 'A'
        ? await withTimeout(resolver.resolve4(domain), timeoutMs, `${domain} A`)
        : await withTimeout(resolver.resolveCname(domain), timeoutMs, `${domain} CNAME`);
      if (values.length === 0) {
        out.push({ domain, type, status: 'error', value: '', error: 'no records' });
        continue;
      }
      for (const value of values) {
        out.push({ domain, type, status: 'ok', value, error: '' });
      }
    } catch (error) {
      out.push({ domain, type, status: 'error', value: '', error: errorText(error) });
    }
  }
  return out;
}

export async function resolveBatch(
  domains: string[],
  types: RecordType[],
  resolver: DnsResolver,
  options: ResolveOptions,
): Promise<DnsRecord[]> {
  const concurrency = Math.max(1, Math.floor(options.concurrency));
  const results: DnsRecord[] = [];
  let cursor = 0;

  async function worker(): Promise<void> {
    while (true) {
      const index = cursor;
      cursor += 1;
      if (index >= domains.length) return;
      const domain = domains[index];
      const records = await resolveOne(domain, types, resolver, options.timeoutMs);
      results.push(...records);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, domains.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

export function defaultResolver(): DnsResolver {
  return new Resolver();
}
