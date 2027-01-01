import js from '@eslint/js';
import pluginVue from 'eslint-plugin-vue';
import vueA11y from 'eslint-plugin-vuejs-accessibility';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default [
  {
    ignores: [
      'node_modules/**',
      'site/node_modules/**',
      'site/dist/**',
      'site/coverage/**',
      'data/**',
      'ancestry-archive/**',
      'records/**',
      'media/**',
    ],
  },
  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  ...vueA11y.configs['flat/recommended'],
  prettier,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
      },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
    },
  },
  {
    files: [
      'eslint.config.js',
      'site/*.config.js',
      'site/scripts/*.mjs',
      'site/src/**/__tests__/**/*.js',
      'site/src/test/**/*.js',
      'site/src/test-setup.js',
    ],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
  },
];
