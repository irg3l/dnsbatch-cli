import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDomains, parseTypes, resolveBatch, resolveOne, type DnsResolver } from '../src/dns.ts';
import { escapeCsv, recordsToCsv } from '../src/csv.ts';

const q = String.fromCharCode(34);

test('parseTypes normalizes and deduplicates', () => {
  assert.deepEqual(parseTypes('a, CNAME,A'), ['A', 'CNAME']);
  assert.throws(() => parseTypes('MX'), /unsupported record type/);
});

test('parseDomains skips comments and duplicates', () => {
  assert.deepEqual(parseDomains('# hosts\nExample.COM\n\nexample.com\n'), ['example.com']);
  assert.throws(() => parseDomains('bad domain'), /invalid domain/);
});

test('resolveOne captures per-type failures', async () => {
  const resolver: DnsResolver = {
    resolve4: async () => ['192.0.2.10'],
    resolveCname: async () => { throw new Error('missing'); },
  };
  const rows = await resolveOne('example.org', ['A', 'CNAME'], resolver, 100);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].status, 'ok');
  assert.equal(rows[1].status, 'error');
  assert.match(rows[1].error, /missing/);
});

test('resolveBatch keeps every domain', async () => {
  const resolver: DnsResolver = {
    resolve4: async (domain) => [domain === 'a.test' ? '192.0.2.1' : '192.0.2.2'],
    resolveCname: async () => [],
  };
  const rows = await resolveBatch(['a.test', 'b.test'], ['A'], resolver, { concurrency: 2, timeoutMs: 100 });
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((row) => row.value).sort(), ['192.0.2.1', '192.0.2.2']);
});

test('csv output escapes commas and quotes', () => {
  assert.equal(escapeCsv('plain'), 'plain');
  assert.equal(escapeCsv('a,b' + q + 'c'), q + 'a,b' + q + q + 'c' + q);
  const csv = recordsToCsv([
    { domain: 'example.org', type: 'A', status: 'ok', value: '192.0.2.1', error: '' },
    { domain: 'bad.test', type: 'CNAME', status: 'error', value: '', error: 'no, record' },
  ]);
  assert.match(csv, /^domain,type,status,value,error\n/);
  assert.ok(csv.includes(q + 'no, record' + q));
});
