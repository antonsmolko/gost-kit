import { expect, test } from 'vitest';
import { parseRetryAfter } from './parse-retry-after';

const now = Date.UTC(2026, 9, 21, 7, 27);

test.each([
  '60',
  ' 060 ',
  'Wed, 21 Oct 2026 07:28:00 GMT',
  'Wednesday, 21-Oct-26 07:28:00 GMT',
  'Wed Oct 21 07:28:00 2026',
])('converts %s to an absolute deadline', (value) => {
  expect(parseRetryAfter(value, now)).toBe(now + 60000);
});

test.each([
  null,
  '',
  '0',
  '-1',
  '+1',
  '1.5',
  '1e3',
  '60s',
  '60, 120',
  '9'.repeat(320),
  'Wed, 21 Oct 2026 07:27:00 GMT',
  'Wed, 21 Oct 2026 07:26:00 GMT',
])('ignores unusable delay %s', (value) => {
  expect(parseRetryAfter(value, now)).toBeUndefined();
});
