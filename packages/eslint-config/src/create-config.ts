import { applyConfigProfiles } from './apply-config-profiles';
import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import compatibility from 'eslint-config-prettier/flat';
import { importX } from 'eslint-plugin-import-x';
import { plugin } from '@gost-kit/eslint-plugin';
import { defineConfig } from 'eslint/config';
import type { Linter } from 'eslint';
import {
  configurationFiles,
  ignoredFiles,
  javascriptFiles,
  typescriptFiles,
} from './files';
import { sharedRules } from './rules';
import { createTypeScriptPolicy } from './create-typescript-policy';
import type { ConfigOptions } from './types/config-options';

export const createConfig = (options: ConfigOptions): Linter.Config[] => {
  const { tsconfigRootDir, common } = options;
  const plugins = {
    '@stylistic': stylistic,
    'import-x': importX,
    gost: plugin,
  };

  return applyConfigProfiles(
    options,
    defineConfig(
      {
        name: 'gost/ignores',
        ignores: ignoredFiles,
      },
      {
        name: 'gost/javascript',
        files: javascriptFiles,
        extends: [js.configs.recommended, compatibility],
        plugins,
        languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
        rules: sharedRules,
      },
      {
        ...createTypeScriptPolicy({
          tsconfigRootDir,
          common,
        }),
        name: 'gost/typescript',
        files: typescriptFiles,
      },
      {
        name: 'gost/configuration-default-export',
        files: configurationFiles,
        rules: {
          'import-x/no-default-export': 'off',
        },
      },
    ),
  );
};
