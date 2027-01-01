// Consumer compatibility test: packs the package (or uses --tarball <file>),
// installs it into throwaway consumer projects and checks every supported
// way of importing it, at runtime (Node ESM/CJS + jsdom) and with TypeScript.
//
//   node scripts/test-package.js                 # test the working tree
//   node scripts/test-package.js --tarball x.tgz # test a given tarball
//   node scripts/test-package.js --json          # machine-readable results
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const requireFromRoot = createRequire(join(root, 'package.json'))
const args = process.argv.slice(2)
const asJson = args.includes('--json')
const tarballArg = args.includes('--tarball') ? resolve(args[args.indexOf('--tarball') + 1]) : null

const run = (cmd, cmdArgs, cwd, env = process.env) => spawnSync(cmd, cmdArgs, { cwd, env, encoding: 'utf8' })
// Nested npm commands must not inherit the parent's npm_config_* settings:
// under `npm publish --dry-run` they would otherwise also run as dry runs
// (no tarball, no install), and flags like --tag or --otp would leak in too.
const npmEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^npm_config_/i.test(key)))
// Run npm through node (npm_execpath is set by `npm run`) to avoid needing a shell on Windows.
const npmCli = process.env.npm_execpath
const runNpm = (npmArgs, cwd) => npmCli
  ? run(process.execPath, [npmCli, ...npmArgs], cwd, npmEnv)
  : spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', npmArgs, { cwd, env: npmEnv, encoding: 'utf8', shell: process.platform === 'win32' })

const work = mkdtempSync(join(tmpdir(), 'messg-compat-'))
const results = []

try {
  let tarball = tarballArg
  if (!tarball) {
    const res = runNpm(['pack', '--silent', '--pack-destination', work], root)
    if (res.status !== 0) throw new Error('npm pack failed:\n' + res.stderr)
    tarball = join(work, res.stdout.trim().split(/\r?\n/).pop())
  }

  const jsdomPath = requireFromRoot.resolve('jsdom')
  // MESSG_TSC=/path/to/tsc lets you run the type checks with another TypeScript version.
  const tscPath = process.env.MESSG_TSC || requireFromRoot.resolve('typescript/bin/tsc')
  const tsMajor = Number(run(process.execPath, [tscPath, '--version']).stdout.match(/(\d+)\./)?.[1])

  // -- consumer project factory ------------------------------------------
  function consumer (name, type) {
    const dir = join(work, name)
    mkdirSync(dir)
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, private: true, type }))
    const res = runNpm(['install', tarball, '--no-audit', '--no-fund', '--offline', '--silent'], dir)
    if (res.status !== 0) throw new Error(`npm install failed in ${name}:\n${res.stderr}`)
    return dir
  }

  function check (name, dir, file, source, { expectNoStderr = false } = {}) {
    writeFileSync(join(dir, file), source)
    const res = run(process.execPath, [file], dir)
    const stderr = (res.stderr || '').trim()
    const ok = res.status === 0 && (!expectNoStderr || stderr === '')
    results.push({ group: 'runtime', name, ok, detail: ok ? '' : (stderr || res.stdout).split('\n').slice(0, 6).join('\n') })
  }

  const domSetup = `
    const { JSDOM } = (await import(${JSON.stringify('file://' + jsdomPath.replace(/\\/g, '/'))})).default ?? await import(${JSON.stringify('file://' + jsdomPath.replace(/\\/g, '/'))})
    const dom = new JSDOM('<!doctype html><body></body>')
    globalThis.window = dom.window
    globalThis.document = dom.window.document
  `
  const assert = 'import assert from "node:assert/strict"\n'

  // -- runtime: ES modules -------------------------------------------------
  const esm = consumer('esm-consumer', 'module')

  check('ESM: default import + documented helpers (messg.success, messg.Message)', esm, 'default.mjs', assert + `
    import messg from 'messg'
    assert.equal(typeof messg, 'function')
    assert.equal(typeof messg.success, 'function')
    assert.equal(typeof messg.Message?.clean, 'function')
  `)

  check('ESM: named imports (2.2.2 style)', esm, 'named.mjs', assert + `
    import Message, { success, info, warning, error } from 'messg'
    for (const fn of [Message, success, info, warning, error]) assert.equal(typeof fn, 'function')
  `)

  check('ESM: named import { Message }', esm, 'named-message.mjs', assert + `
    import { Message } from 'messg'
    assert.equal(typeof Message, 'function')
  `)

  check('ESM: import without MODULE_TYPELESS_PACKAGE_JSON warning', esm, 'nowarn.mjs', `
    import messg from 'messg'
  `, { expectNoStderr: true })

  check('ESM: creates messages in a DOM', esm, 'dom.mjs', assert + domSetup + `
    const { default: messg, success } = await import('messg')
    messg('hello')
    success('done')
    assert.equal(document.querySelectorAll('.messg').length, 2)
    assert.ok(document.querySelector('.messg--success'))
  `)

  check('ESM: deep import messg/index.js', esm, 'deep.mjs', assert + `
    import messg from 'messg/index.js'
    assert.equal(typeof messg, 'function')
  `)

  check('ESM: resolve messg/index.css and messg/package.json', esm, 'resolve.mjs', assert + `
    assert.match(import.meta.resolve('messg/index.css'), /index\\.css$/)
    assert.match(import.meta.resolve('messg/package.json'), /package\\.json$/)
  `)

  // -- runtime: CommonJS ---------------------------------------------------
  const cjs = consumer('cjs-consumer', 'commonjs')

  check('CJS: require() returns a callable with helpers (original 2.x API)', cjs, 'require.cjs', `
    const assert = require('node:assert/strict')
    const messg = require('messg')
    assert.equal(typeof messg, 'function')
    assert.equal(typeof messg.success, 'function')
  `)

  check('CJS: require().default and destructuring (2.2.2 require(esm) shape)', cjs, 'require-default.cjs', `
    const assert = require('node:assert/strict')
    const { default: messg, success, Message } = require('messg')
    assert.equal(typeof messg, 'function')
    assert.equal(typeof success, 'function')
    assert.equal(typeof Message, 'function')
  `)

  check('CJS: creates messages in a DOM', cjs, 'dom.cjs', `
    const assert = require('node:assert/strict')
    const { JSDOM } = require(${JSON.stringify(jsdomPath)})
    const dom = new JSDOM('<!doctype html><body></body>')
    global.window = dom.window
    global.document = dom.window.document
    const messg = require('messg')
    messg.success('done')
    assert.ok(document.querySelector('.messg--success'))
  `)

  check('CJS: resolve messg/index.css, messg/package.json, messg/index', cjs, 'resolve.cjs', `
    const assert = require('node:assert/strict')
    assert.match(require.resolve('messg/index.css'), /index\\.css$/)
    assert.match(require.resolve('messg/package.json'), /package\\.json$/)
    require.resolve('messg/index')
  `)

  // -- TypeScript ----------------------------------------------------------
  // "documented": the API in the README (works from 2.2.3 on).
  // "2.2.2-typings": code written against the 2.2.2 index.d.ts; must keep compiling.
  // "2.2.2-quirk": node16 + 2.2.2 typed the default import as the module
  //               object, so users had to write messg.default(...).
  const fixtures = {
    documented: (esm) => (esm
      ? "import messg, { Message, success } from 'messg'\nimport type { MessageType, MessagePosition } from 'messg'\n"
      : "import messg = require('messg')\nconst Message = messg.Message\ntype Message = messg.Message\ntype MessageType = messg.MessageType\ntype MessagePosition = messg.MessagePosition\nconst success = messg.success\n") + `
const position: MessagePosition = 'top-right'
const type: MessageType = 'warning'
messg.Message.position = position
messg.Message.max = 3
messg('Be careful!', type)
messg('Auto-hide', 2000)
const m: Message = messg.success('Saved!', 2000)
m.button('Ok', (name: string) => console.log(name)).hide(() => {})
messg.warning('Sure?').button('Yes').button('No')
messg.info('i'); messg.error('e')
messg.Message.clean()
const n: Message = new Message('constructed', 'info')
n.isHidden()
success('named helper')
`,
    '2.2.2-typings': (esm) => esm
      ? `import messg, { Message, success, info, warning, error } from 'messg'
import type { MessageType, MessagePosition } from 'messg'
const t: MessageType = 'info'
const p: MessagePosition = 'bottom-left'
Message.position = p
Message.speed = 300
Message.flow = true
Message.max = null
Message.delay = 1000
const a: Message = messg('hello', 2000)
const b: Message = new Message('typed', t, 1000)
const c: Message = success('ok')
info('i', 10); warning('w'); error('e')
a.button('Ok', (name: string) => console.log(name)).button('Cancel')
const chained: Message = b.hide(() => {})
c.hide()
const hidden: boolean = c.isHidden()
const shown: Message = c.show()
Message.clean(); Message.reposition()
class Custom extends Message {}
const custom: Message = new Custom('x')
console.log(chained, hidden, shown, custom)
`
      : `import messg = require('messg')
const a = messg.default('hello', 2000)
const b: messg.Message = new messg.Message('typed', 'info', 1000)
messg.success('ok'); messg.info('i'); messg.warning('w'); messg.error('e')
messg.Message.position = 'top-left'
messg.Message.clean()
const t: messg.MessageType = 'error'
const p: messg.MessagePosition = 'bottom'
console.log(a, b, t, p)
`,
    '2.2.2-quirk': (esm) => esm
      ? "import messg, { Message, success } from 'messg'\nmessg.default('hello')\nnew Message('x', 'info')\nsuccess('y')\n"
      : null
  }

  const modes = [
    ['bundler (Vite, webpack, etc.)', 'module', { module: 'esnext', moduleResolution: 'bundler' }, true],
    ['node16, ESM project', 'module', { module: 'node16', moduleResolution: 'node16' }, true],
    ['node16, CJS project, import syntax', 'commonjs', { module: 'node16', moduleResolution: 'node16', esModuleInterop: true }, true],
    ['node16, CJS project, import = require', 'commonjs', { module: 'node16', moduleResolution: 'node16' }, false],
    // node10 was deprecated in TypeScript 6 and removed in 7.
    ...(tsMajor >= 7
      ? []
      : [['node10 (legacy), CJS', 'commonjs', { module: 'commonjs', moduleResolution: 'node10', esModuleInterop: true, ignoreDeprecations: tsMajor >= 6 ? '6.0' : '5.0' }, true]])
  ]

  for (const [label, type, compilerOptions, esmSyntax] of modes) {
    const dir = consumer('ts-' + label.replace(/\W+/g, '-').toLowerCase(), type)
    for (const [fixture, make] of Object.entries(fixtures)) {
      const source = make(esmSyntax)
      if (!source) continue
      const file = fixture + '.ts'
      writeFileSync(join(dir, file), source)
      writeFileSync(join(dir, 'tsconfig.' + fixture + '.json'), JSON.stringify({
        compilerOptions: { strict: true, noEmit: true, skipLibCheck: false, lib: ['es2020', 'dom'], ...compilerOptions },
        files: [file]
      }))
      const res = run(process.execPath, [tscPath, '-p', 'tsconfig.' + fixture + '.json'], dir)
      const ok = res.status === 0
      results.push({ group: 'typescript', name: `TS ${label}: ${fixture}`, ok, detail: ok ? '' : (res.stdout + res.stderr).trim().split('\n').slice(0, 6).join('\n') })
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}

// -- report ---------------------------------------------------------------
if (asJson) {
  console.log(JSON.stringify(results, null, 2))
} else {
  for (const r of results) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  [${r.group}] ${r.name}`)
    if (!r.ok && r.detail) console.log('      ' + r.detail.replace(/\n/g, '\n      '))
  }
  const failed = results.filter((r) => !r.ok).length
  console.log(`\n${results.length - failed}/${results.length} consumer checks passed`)
}
process.exitCode = results.every((r) => r.ok) ? 0 : 1
