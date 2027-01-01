// Lints the packed package with publint and are-the-types-wrong.
// Both tools run `npm pack` internally, so they get an environment without the
// parent's npm_config_* settings (e.g. under `npm publish --dry-run` the pack
// would otherwise also be a dry run and produce no tarball).
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^npm_config_/i.test(key)))

function bin (pkg, name) {
  // Not every tool exports ./package.json, so locate it from node_modules.
  const manifestPath = join(root, 'node_modules', pkg, 'package.json')
  const { bin } = JSON.parse(readFileSync(manifestPath, 'utf8'))
  return join(dirname(manifestPath), typeof bin === 'string' ? bin : bin[name])
}

const checks = [
  [bin('publint', 'publint'), ['--strict']],
  [bin('@arethetypeswrong/cli', 'attw'), [
    '--pack', '.', '--profile', 'node16',
    // index.css has no JS/types to resolve; index.cjs is an internal path whose
    // mutable settings (speed, position, ...) cannot be static named exports.
    '--exclude-entrypoints', 'index.css', 'index.cjs'
  ]]
]

for (const [script, args] of checks) {
  const { status } = spawnSync(process.execPath, [script, ...args], { cwd: root, env, stdio: 'inherit' })
  if (status !== 0) process.exit(status ?? 1)
}
