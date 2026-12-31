// @vitest-environment node
import { createRequire } from 'node:module'
import { expect, it } from 'vitest'

// Importing must not touch the DOM, so server-side rendering keeps working.
it('can be imported without a DOM (ESM)', async () => {
  expect(typeof globalThis.document).toBe('undefined')
  const mod = await import('../index.js')
  expect(typeof mod.default.success).toBe('function')
})

it('can be required without a DOM (CJS)', () => {
  const messg = createRequire(import.meta.url)('../index.cjs')
  expect(typeof messg).toBe('function')
  expect(typeof messg.success).toBe('function')
})
