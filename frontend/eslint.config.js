import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  { ignores: ['node_modules/', 'dist/', 'coverage/'] },
  { ...js.configs.recommended, files: ['**/*.{js,jsx}'] },
  reactHooks.configs.flat.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      // Performance advice, not bugs: existing pages copy loaded data into form state inside effects.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
    },
  },
  { files: ['tests/**', '*.config.js'], languageOptions: { globals: globals.node } },
];
