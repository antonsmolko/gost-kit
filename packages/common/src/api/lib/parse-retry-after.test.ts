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
  'Friday, 31-Feb-27 12:00:00 GMT',
  'Fri Feb 31 12:00:00 2027',
  'Thu Jan  1 24:00:00 2099',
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

test.each(['Thu Jan  1 00:00:00 2026', 'Thursday, 01-Jan-26 00:00:00 GMT'])(
  'accepts a valid single-digit day in %s',
  (value) => {
    expect(parseRetryAfter(value, Date.UTC(2025, 11, 31))).toBe(
      Date.UTC(2026, 0, 1),
    );
  },
);

test.each([
  ['Sunday, 01-Jan-51 00:00:00 GMT', 'Sun, 01 Jan 2051 00:00:00 GMT', 2051],
  ['Saturday, 01-Jan-01 00:00:00 GMT', 'Sat, 01 Jan 2101 00:00:00 GMT', 2101],
] as const)(
  'resolves %s relative to the response time',
  (legacy, standard, year) => {
    const deadline = Date.UTC(year, 0, 1);
    const received = deadline - 60000;

    expect(parseRetryAfter(legacy, received)).toBe(deadline);

    expect(parseRetryAfter(standard, received)).toBe(deadline);
  },
);

test('applies the 50-year cutoff only to RFC 850 dates', () => {
  const received = Date.UTC(2026, 0, 1);

  expect(parseRetryAfter('Wednesday, 01-Jan-76 00:00:00 GMT', received)).toBe(
    Date.UTC(2076, 0, 1),
  );

  expect(
    parseRetryAfter('Wednesday, 01-Jan-76 00:00:01 GMT', received),
  ).toBeUndefined();

  expect(parseRetryAfter('Wed, 01 Jan 2076 00:00:01 GMT', received)).toBe(
    Date.UTC(2076, 0, 1, 0, 0, 1),
  );
});
