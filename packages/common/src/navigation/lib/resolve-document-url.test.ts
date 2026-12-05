import { expect, test } from 'vitest';
import { resolveDocumentUrl } from './resolve-document-url';

test('resolves a backend endpoint against the application origin', () => {
  expect(
    resolveDocumentUrl('/api/auth/login', 'https://admin.example.test'),
  ).toBe('https://admin.example.test/api/auth/login');
});

test('normalizes an absolute URL', () => {
  expect(
    resolveDocumentUrl(
      'HTTPS://EXAMPLE.TEST:443/path',
      'https://admin.example.test',
    ),
  ).toBe('https://example.test/path');
});

test.each([
  'javascript:alert(1)',
  'data:text/html,test',
  'ftp://example.test',
  'https://[invalid',
])('rejects unsupported or malformed document URL %s', (target) => {
  expect(() => {
    return resolveDocumentUrl(target, 'https://admin.example.test');
  }).toThrow(Error);
});

test('includes module and stage when URL parsing fails and preserves the cause', () => {
  try {
    resolveDocumentUrl('https://[invalid', 'https://admin.example.test');

    expect.unreachable('Expected URL parsing to fail');
  } catch (error) {
    expect(error).toMatchObject({
      message:
        '[navigation] [document] Document navigation requires an HTTP(S) URL',
      cause: expect.any(TypeError),
    });
  }
});
