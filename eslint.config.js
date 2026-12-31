import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist', 'reports'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ['server/**', 'eslint.config.js'], languageOptions: { globals: globals.node } },
  { files: ['src/**'], plugins: { 'react-hooks': hooks }, languageOptions: { globals: globals.browser }, rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' } },
);
