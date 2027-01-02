import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsv, recordsToCsv } from '../src/csv.ts';

const q = String.fromCharCode(34);

test('escapeCsv leaves simple values alone', () => {
  assert.equal(escapeCsv('plain'), 'plain');
  assert.equal(escapeCsv('192.0.2.1'), '192.0.2.1');
});

test('escapeCsv wraps commas and quotes', () => {
  assert.equal(escapeCsv('a,b' + q + 'c'), q + 'a,b' + q + q + 'c' + q);
  assert.equal(escapeCsv('line\nbreak'), q + 'line\nbreak' + q);
});

test('recordsToCsv writes header and rows', () => {
  const csv = recordsToCsv([
    { domain: 'example.org', type: 'A', status: 'ok', value: '192.0.2.1', error: '' },
    { domain: 'bad.test', type: 'CNAME', status: 'error', value: '', error: 'no, record' },
  ]);
  assert.match(csv, /^domain,type,status,value,error\n/);
  assert.ok(csv.includes(q + 'no, record' + q));
});
