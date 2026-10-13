import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

const layerBan = (layer, forbidden) => ({
  files: [`src/${layer}/**/*.ts`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: forbidden.map((target) => ({
          group: [`@/${target}`, `@/${target}/*`],
          message: `${layer} cannot import ${target}. See docs/ARCHITECTURE.md.`,
        })),
      },
    ],
  },
});

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'docs/**',
      'node_modules/**',
      'eslint.config.js',
      'prettier.config.js',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  prettier,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['src/core/**/*.ts', 'src/sim/**/*.ts', 'src/logic/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded random source.' },
        { object: 'Math', property: 'sin', message: 'Use detSin from core.' },
        { object: 'Math', property: 'cos', message: 'Use detCos from core.' },
        { object: 'Math', property: 'sqrt', message: 'Use detSqrt from core.' },
        { object: 'Math', property: 'atan2', message: 'Deterministic atan2 is not available yet.' },
        { object: 'Date', property: 'now', message: 'Simulation code cannot read the wall clock.' },
        {
          object: 'performance',
          property: 'now',
          message: 'Simulation code cannot read the wall clock.',
        },
      ],
    },
  },
  layerBan('core', ['platform', 'sim', 'logic', 'presentation', 'shell', 'tools', 'data']),
  layerBan('data', ['platform', 'sim', 'logic', 'presentation', 'shell', 'tools']),
  layerBan('platform', ['sim', 'logic', 'presentation', 'shell', 'tools']),
  layerBan('sim', ['presentation', 'shell', 'tools', 'platform']),
  layerBan('logic', ['presentation', 'shell', 'tools', 'platform']),
  layerBan('presentation', ['sim', 'logic', 'shell', 'tools', 'platform']),
  layerBan('shell', ['sim', 'logic', 'tools']),
  {
    files: ['vite.config.ts'],
    rules: {
      'no-console': 'off',
    },
  },
);
