import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { defaultResolver, parseDomains, parseTypes, resolveBatch, type RecordType } from './dns.ts';
import { recordsToCsv } from './csv.ts';

export interface CliOptions {
  domainsPath: string;
  types: RecordType[];
  concurrency: number;
  timeoutMs: number;
  outPath: string;
}

function integerFlag(raw: string, name: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${name} must be a positive integer`);
  return value;
}

export function parseCliArgs(argv: string[]): CliOptions {
  let domainsPath = '';
  let types: RecordType[] = ['A', 'CNAME'];
  let concurrency = 8;
  let timeoutMs = 5000;
  let outPath = '';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--types') {
      const raw = argv[++i];
      if (!raw) throw new Error('--types needs a value');
      types = parseTypes(raw);
    } else if (arg === '--concurrency') {
      const raw = argv[++i];
      if (!raw) throw new Error('--concurrency needs a value');
      concurrency = integerFlag(raw, '--concurrency');
    } else if (arg === '--timeout') {
      const raw = argv[++i];
      if (!raw) throw new Error('--timeout needs a value');
      timeoutMs = integerFlag(raw, '--timeout');
    } else if (arg === '--out') {
      const raw = argv[++i];
      if (!raw) throw new Error('--out needs a value');
      outPath = raw;
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown flag: ${arg}`);
    } else if (!domainsPath) {
      domainsPath = arg;
    } else {
      throw new Error(`unexpected argument: ${arg}`);
    }
  }

  if (!domainsPath) throw new Error('usage: dnsbatch domains.txt [--types A,CNAME]');
  return { domainsPath, types, concurrency, timeoutMs, outPath };
}

export async function run(argv: string[]): Promise<number> {
  const options = parseCliArgs(argv);
  const text = await readFile(options.domainsPath, 'utf8');
  const domains = parseDomains(text);
  if (domains.length === 0) throw new Error('no domains found');
  const records = await resolveBatch(domains, options.types, defaultResolver(), {
    concurrency: options.concurrency,
    timeoutMs: options.timeoutMs,
  });
  const csv = recordsToCsv(records);
  if (options.outPath) {
    await writeFile(options.outPath, csv, 'utf8');
  } else {
    process.stdout.write(csv);
  }
  return records.some((record) => record.status === 'error') ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  run(process.argv.slice(2))
    .then((code) => { process.exitCode = code; })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`${message}\n`);
      process.exitCode = 2;
    });
}
