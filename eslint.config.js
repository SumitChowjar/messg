import neostandard from 'neostandard'

export default [
  { ignores: ['index.cjs', 'index.d.cts'] },
  ...neostandard({ ts: true }),
  {
    files: ['index.js'],
    languageOptions: { globals: { document: 'readonly' } }
  },
  {
    // `Message` is intentionally both an interface (instance) and a value.
    files: ['index.d.ts'],
    rules: { '@typescript-eslint/no-redeclare': 'off' }
  }
]
