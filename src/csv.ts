import type { DnsRecord } from './dns.ts';

const QUOTE = String.fromCharCode(34);
const SPECIAL = [',', '\n', '\r'];

export function escapeCsv(value: string): string {
  if (!value.includes(QUOTE) && !SPECIAL.some((token) => value.includes(token))) return value;
  return QUOTE + value.split(QUOTE).join(QUOTE + QUOTE) + QUOTE;
}

export function recordsToCsv(records: DnsRecord[]): string {
  const lines = ['domain,type,status,value,error'];
  for (const record of records) {
    lines.push([
      escapeCsv(record.domain),
      escapeCsv(record.type),
      escapeCsv(record.status),
      escapeCsv(record.value),
      escapeCsv(record.error),
    ].join(','));
  }
  return lines.join('\n') + '\n';
}
