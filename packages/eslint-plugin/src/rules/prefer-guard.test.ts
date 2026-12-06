import { Linter } from 'eslint';
import ts from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import { plugin, type PreferGuardOptions } from '../index';
import svelte from 'svelte-eslint-parser';

const check = (
  code: string,
  options: PreferGuardOptions = { checks: 'all' },
  filename = '/project/src/feature.ts',
) => {
  return new Linter({ cwd: '/project' }).verifyAndFix(
    code,
    {
      files: ['**/*.{ts,svelte}'],
      languageOptions: {
        parser: filename.endsWith('.svelte') ? svelte : ts.parser,
        parserOptions: { parser: ts.parser },
      },
      plugins: { gost: plugin },
      rules: { 'gost/prefer-guard': ['error', options] },
    },
    { filename },
  );
};

describe('prefer-guard frontend migration', () => {
  it('fixes equivalent undefined checks', () => {
    const result = check(
      "export const read = (value: unknown) => [typeof value === 'undefined', typeof value !== 'undefined'];",
    );

    expect(result.messages).toEqual([]);

    expect(result.output).toContain('guard.ulx(value)');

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
    const options: PreferGuardOptions = {
      checks: 'all',
      source: '$shared/lib',
      implementation: '/project/src/shared/lib/guard.ts',
    };
    const code =
      "export const read = (value: unknown) => typeof value === 'string';";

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

describe('review regressions', () => {
  it('does not fix function narrowing from Function to never-argument AnyFn', () => {
    const code =
      "export const invoke = (value: unknown) => typeof value === 'function' ? value('ok') : 0;";
    const result = check(code);

    expect(result.output).toBe(code);

    expect(result.messages).toHaveLength(1);
  });

  it('retains the original common-only checks without opting into frontend parity', () => {
    const result = check(
      "export const read = (value: unknown) => [Array.isArray(value), typeof value === 'function', typeof value === 'undefined'];",
      {},
    );

    expect(result.messages).toEqual([]);

    expect(result.fixed).toBe(false);
  });

  it.each([
    '<script lang="ts">let value: unknown;</script>{#if value === null}missing{/if}',
    '<script>let value = null; const empty = value === null;</script>',
  ])(
    'keeps diagnostics when an import cannot be safely created: %s',
    (code) => {
      const result = check(
        code,
        {
          checks: 'all',
          reportUnsafe: true,
        },
        '/project/src/View.svelte',
      );

      expect(result.output).toBe(code);

      expect(
        result.messages.map(({ ruleId }) => {
          return ruleId;
        }),
      ).toEqual(['gost/prefer-guard']);
    },
  );
});
