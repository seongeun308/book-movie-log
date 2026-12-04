// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettier,
  {
    ignores: ['dist/*', '.expo/*', 'supabase/functions/*'],
  },
  {
    // 화면(app/, features/)은 supabase 클라이언트를 직접 부르지 않음 — IMPLEMENTATION §2.3
    files: ['src/app/**', 'src/features/**', 'src/components/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: '@/lib/supabase', message: 'repositories/ → queries/ 훅을 거쳐서 쓰세요.' },
          ],
          patterns: [
            { group: ['@supabase/*'], message: 'repositories/ → queries/ 훅을 거쳐서 쓰세요.' },
          ],
        },
      ],
    },
  },
]);
