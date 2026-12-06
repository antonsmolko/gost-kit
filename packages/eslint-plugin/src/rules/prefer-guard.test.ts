import { Linter } from 'eslint';
import ts from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import { plugin } from '../index';

const check = (
  code: string,
  options = {},
  filename = '/project/src/feature.ts',
) => {
  return new Linter({ cwd: '/project' }).verifyAndFix(
    code,
    {
      files: ['**/*.ts'],
      languageOptions: { parser: ts.parser },
      plugins: { gost: plugin },
      rules: { 'gost/prefer-guard': ['error', options] },
    },
    { filename },
  );
};

describe('prefer-guard frontend migration', () => {
  it('fixes equivalent function and undefined checks', () => {
    const result = check(
      "export const read = (value: unknown) => [typeof value === 'function', typeof value !== 'undefined'];",
    );

    expect(result.messages).toEqual([]);

    expect(result.output).toContain('guard.function(value)');

    expect(result.output).toContain('!guard.ulx(value)');

    expect(check(result.output).fixed).toBe(false);
  });

  it('reports array narrowing without changing any[] to unknown[] in a branch', () => {
    const code =
      'export const read = (value: unknown) => Array.isArray(value) ? value[0].name : undefined;';
    const result = check(code);

    expect(result.output).toBe(code);

    expect(result.messages).toHaveLength(1);

    expect(result.messages[0].ruleId).toBe('gost/prefer-guard');
  });

  it('preserves shadowed Array and undeclared typeof guards', () => {
    const code =
      "export const read = (Array: { isArray: (v: unknown) => boolean }, v: unknown) => [Array.isArray(v), typeof absent === 'undefined'];";

    expect(check(code).output).toBe(code);
  });

  it('uses the consumer guard and relative imports within its owning module', () => {
    const options = {
      source: '$shared/lib',
      implementation: '/project/src/shared/lib/guard.ts',
    };
    const code =
      "export const read = (value: unknown) => typeof value === 'function';";

    expect(check(code, options).output).toContain("from '$shared/lib'");

    expect(
      check(code, options, '/project/src/shared/lib/helpers/read.ts').output,
    ).toContain("from '../guard'");
  });

  it('can preserve a diagnostic without an unsafe discriminant fix', () => {
    const code =
      "export const read = (value: { tag: string }) => typeof value.tag === 'string';";
    const result = check(code, { reportUnsafe: true });

    expect(result.output).toBe(code);

    expect(result.messages).toHaveLength(1);

    expect(result.messages[0].ruleId).toBe('gost/prefer-guard');
  });
});
