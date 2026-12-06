import { createSvelteConfig } from '@gost-kit/eslint-config-svelte';

export default await createSvelteConfig({
  tsconfigRootDir: import.meta.dirname,
  common: true,
  profiles: ['frontend', 'fsd'],
  project: {
    ignores: ['src/shared/api/schema.d.ts'],
    generated: [
      'src/shared/ui/**',
      'src/shared/lib/utils.ts',
      'src/shared/lib/*.svelte.ts',
    ],
    typescript: {
      defaultProject: 'tsconfig.node.json',
      allowDefaultProject: ['*.config.ts', 'e2e/*.ts'],
    },
    browser: [
      'src/**/*.{ts,svelte}',
      'e2e/auth-v2/{main.ts,app/bootstrap-auth-stand.ts}',
      'e2e/auth-v2/**/*.{svelte,svelte.ts}',
    ],
    defaultExports: [
      '*.{config,auth-v2.config}.{js,ts}',
      'src/{main.ts,app/index.ts,features/auth/login/ui/index.ts}',
      'src/{pages,widgets}/*/index.ts',
    ],
    iteration: [
      'src/**/*.test.ts',
      'e2e/auth.spec.ts',
      'scripts/**/*.{js,mjs}',
      'src/app/mdw/create-sequence.ts',
      'src/entities/session/{coordination,session}.ts',
      'src/features/media/media-upload-task.ts',
      'src/shared/lib/cookies.ts',
    ],
    sequentialAsync: [
      'e2e/auth.spec.ts',
      'scripts/{auth-audit.mjs,eslint-rules/use-boundaries-fixture.js}',
      'src/app/mdw/create-sequence.ts',
    ],
    mutableCounters: { 'scripts/auth-audit.mjs': ['counts'] },
    guard: {
      source: '$shared/lib',
      implementation: 'src/shared/lib/guard.ts',
    },
  },
  fsd: {
    rootFiles: ['src/{main.ts,setupTests.ts,vite-env.d.ts}'],
    modules: [
      {
        path: 'src/features/auth',
        role: 'feature-group',
      },
      {
        path: 'src/features/auth/login',
        role: 'features',
      },
      {
        path: 'src/features/auth/login/ui',
        role: 'feature-ui',
      },
      {
        path: 'src/features/auth-v2/session',
        role: 'features',
        routing: 'app/routing/index.ts',
      },
      {
        path: 'src/app/mdw',
        role: 'middleware',
      },
      {
        path: 'src/app/routing',
        role: 'routing',
      },
      {
        path: 'e2e/auth-v2',
        role: 'stand',
        routingRegistry: 'app/routing/routes.ts',
      },
    ],
    stores: [
      {
        path: 'src/store',
        publicApi: 'index.ts',
        bootstrap: 'bootstrap.ts',
        publicConsumers: [
          'src/{app,pages,widgets,features,entities}/**/*.{ts,svelte}',
        ],
        compositionRoots: ['src/app/App.svelte'],
        sharedFactory: {
          file: 'create-store.ts',
          consumers: ['src/store/auth-v2-stand/bootstrap.ts'],
        },
      },
      {
        path: 'src/store/auth-v2-stand',
        publicApi: 'index.ts',
        stateFactory: 'fc/state.ts',
        fcTypes: 'fc/{action,effect,state}.ts',
        bootstrap: 'bootstrap.ts',
        features: ['src/features/auth-v2/session'],
        components: ['e2e/auth-v2/**/*.svelte'],
        middleware: ['src/features/auth-v2/**/*.mdw.ts'],
        reducers: ['src/features/auth-v2/**/domain/fc/reducer.ts'],
        reducerTests: ['src/features/auth-v2/**/domain/fc/reducer.test.ts'],
        compositionRoots: ['e2e/auth-v2/app/bootstrap-auth-stand.ts'],
      },
    ],
  },
});
