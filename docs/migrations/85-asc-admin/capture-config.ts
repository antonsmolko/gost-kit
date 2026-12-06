import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
if (!process.argv[2] || !process.argv[3]) {
  throw new TypeError(
    'Usage: node capture-config.ts <consumer-root> <output.json>',
  );
}
const root = path.resolve(process.argv[2]);
const require = createRequire(path.join(root, 'package.json'));
const { ESLint } = await import(require.resolve('eslint'));
const eslint = new ESLint({ cwd: root });
const paths = {
  typescript: 'src/shared/lib/cookies.ts',
  component: 'src/app/App.svelte',
  runeModule: 'src/shared/lib/is-mobile.svelte.ts',
  nodeTooling: 'scripts/auth-audit.mjs',
  vitest: 'src/features/auth-v2/session/domain/fc/reducer.test.ts',
  e2e: 'e2e/auth.spec.ts',
  composition: 'e2e/auth-v2/app/bootstrap-auth-stand.ts',
  middleware:
    'src/features/auth-v2/session/app/routing/middlewares/auth-guard/auth-guard.mdw.ts',
  reducer: 'src/features/auth-v2/session/domain/fc/reducer.ts',
  reducerTest: 'src/features/auth-v2/session/domain/fc/reducer.test.ts',
  generatedUi: 'src/shared/ui/button/button.svelte',
  generatedUtility: 'src/shared/lib/utils.ts',
  config: 'eslint.config.ts',
};
const result: Record<string, unknown> = {};
for (const [role, file] of Object.entries(paths)) {
  const config = await eslint.calculateConfigForFile(path.join(root, file));
  const l = config.languageOptions;
  result[role] = {
    file,
    rules: config.rules,
    plugins: Object.keys(config.plugins ?? {}),
    globals: l.globals,
    parser: l.parser?.meta,
    parserOptions: {
      projectService: l.parserOptions.projectService,
      tsconfigRootDir: '<root>',
      extraFileExtensions: l.parserOptions.extraFileExtensions,
      parser: l.parserOptions.parser?.meta,
    },
    settings: config.settings,
  };
}
await fs.writeFile(
  process.argv[3],
  JSON.stringify(result, null, 2).replaceAll(root, '<root>'),
);
console.log('captured', Object.keys(result).length, 'configurations');
