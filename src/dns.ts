export type RecordType = 'A' | 'CNAME';

export interface DnsRecord {
  domain: string;
  type: RecordType;
  status: 'ok' | 'error';
  value: string;
  error: string;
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
