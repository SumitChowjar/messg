import { createRequire } from 'node:module'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const require = createRequire(import.meta.url)

// Each loader returns a fresh copy of the module (fresh internal state).
const builds = {
  esm: async () => {
    vi.resetModules()
    const mod = await import('../index.js')
    return { messg: mod.default, named: mod }
  },
  cjs: async () => {
    const path = require.resolve('../index.cjs')
    delete require.cache[path]
    const messg = require(path)
    return { messg, named: messg }
  }
}

const visible = (messages) => messages.filter((m) => !m.isHidden()).map((m) => m.text)
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))

describe.each(Object.keys(builds))('%s build', (build) => {
  let messg, named

  beforeEach(async () => {
    vi.useFakeTimers()
    document.body.innerHTML = ''
    ;({ messg, named } = await builds[build]())
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('exports (backwards compatibility)', () => {
    it('default export is the Message function', () => {
      expect(typeof messg).toBe('function')
      expect(messg.Message).toBe(messg)
      expect(messg.default).toBe(messg)
    })

    it('exposes the typed helpers on the default export (documented API)', () => {
      for (const type of ['success', 'info', 'warning', 'error']) {
        expect(typeof messg[type]).toBe('function')
        expect(named[type]).toBe(messg[type])
      }
    })

    it('keeps the 2.2.2 named exports', () => {
      expect(named.Message).toBe(messg)
      expect(named.default).toBe(messg)
    })

    it('keeps the default global options', () => {
      expect(messg.speed).toBe(250)
      expect(messg.position).toBe('top')
      expect(messg.flow).toBe(true)
      expect(messg.max).toBe(null)
      expect(messg.delay).toBe(null)
    })
  })

  describe('creating messages', () => {
    it('works with and without `new`', () => {
      const a = messg('a')
      const b = new messg('b') // eslint-disable-line new-cap
      expect(a).toBeInstanceOf(messg)
      expect(b).toBeInstanceOf(messg)
      expect(document.querySelectorAll('.messg')).toHaveLength(2)
    })

    it('renders the text and type class', () => {
      const m = messg('Hello', 'warning')
      expect(m.element.className).toBe('messg messg--warning')
      expect(m.element.querySelector('.messg__text').textContent).toBe('Hello')
      expect(m.element.getAttribute('role')).toBe('warning')
    })

    it.each(['success', 'info', 'warning', 'error'])('messg.%s() creates a typed message', (type) => {
      const m = messg[type]('text')
      expect(m.type).toBe(type)
      expect(m.element.classList.contains('messg--' + type)).toBe(true)
    })

    it('helpers work when called detached (named imports)', () => {
      const { success } = named
      expect(success('ok').type).toBe('success')
    })

    it('returns undefined for empty text', () => {
      expect(messg('')).toBeUndefined()
      expect(messg()).toBeUndefined()
      expect(messg.success('')).toBeUndefined()
      expect(document.querySelectorAll('.messg')).toHaveLength(0)
    })

    it('accepts non-string text instead of throwing', () => {
      expect(messg(42).text).toBe('42')
      expect(messg.error(new Error('boom')).text).toBe('Error: boom')
    })

    it('still strips <script> tags (unchanged HTML behaviour)', () => {
      const m = messg('<b>bold</b><script>alert(1)</script>')
      expect(m.element.querySelector('b')).not.toBeNull()
      expect(m.element.querySelector('script')).toBeNull()
    })

    it('applies the horizontal position class and vertical offset', () => {
      messg.position = 'bottom-right'
      const m = messg('x')
      expect(m.element.classList.contains('messg--right')).toBe(true)
      expect(m.element.style.bottom).toBe('10px')
    })
  })

  describe('hiding', () => {
    it('hides on click when there are no buttons', () => {
      const m = messg('x')
      click(m.element)
      expect(m.isHidden()).toBe(true)
    })

    it('removes the element after the animation', () => {
      const m = messg('x')
      m.hide()
      expect(document.body.contains(m.element)).toBe(true)
      vi.advanceTimersByTime(messg.speed)
      expect(document.body.contains(m.element)).toBe(false)
    })

    it('does not throw if the page already removed the element', () => {
      const m = messg('x')
      m.element.remove()
      m.hide()
      expect(() => vi.advanceTimersByTime(messg.speed)).not.toThrow()
    })

    it('calls the hide handler once and supports chaining', () => {
      const fn = vi.fn()
      const m = messg('x')
      expect(m.hide(fn)).toBe(m)
      m.hide()
      m.hide()
      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('auto-hides after the per-message delay', () => {
      const m = messg.success('x', 1000)
      vi.advanceTimersByTime(1000 + messg.speed - 1)
      expect(m.isHidden()).toBe(false)
      vi.advanceTimersByTime(1)
      expect(m.isHidden()).toBe(true)
    })

    it('accepts the delay as the second argument of messg()', () => {
      const m = messg('x', 500)
      expect(m.type).toBe('default')
      vi.advanceTimersByTime(500 + messg.speed)
      expect(m.isHidden()).toBe(true)
    })

    it('uses the global delay', () => {
      messg.delay = 300
      const m = messg('x')
      vi.advanceTimersByTime(300 + messg.speed)
      expect(m.isHidden()).toBe(true)
    })
  })

  describe('buttons', () => {
    it('calls the handler with the lower-cased name, then hides', () => {
      const fn = vi.fn()
      const m = messg('Sure?').button('Yes', fn)
      click(m.element.querySelector('.messg__button'))
      expect(fn).toHaveBeenCalledWith('yes')
      expect(m.isHidden()).toBe(true)
    })

    it('does not hide when the message body is clicked', () => {
      const m = messg('Sure?').button('Ok')
      click(m.element.querySelector('.messg__text'))
      expect(m.isHidden()).toBe(false)
    })
  })

  describe('flow', () => {
    it('clean() hides every message', () => {
      const messages = ['a', 'b', 'c', 'd', 'e'].map((t) => messg(t))
      messg.clean()
      expect(visible(messages)).toEqual([])
    })

    it('max keeps the newest messages', () => {
      messg.max = 3
      const messages = ['1', '2', '3', '4', '5'].map((t) => messg(t))
      expect(visible(messages)).toEqual(['3', '4', '5'])
    })

    it('max = 1 shows only the latest message', () => {
      messg.max = 1
      const messages = ['1', '2', '3'].map((t) => messg(t))
      expect(visible(messages)).toEqual(['3'])
    })

    it('flow = false replaces the previous messages', () => {
      const messages = ['1', '2'].map((t) => messg(t))
      messg.flow = false
      messages.push(messg('3'))
      expect(visible(messages)).toEqual(['3'])
    })

    it('stacks messages vertically, newest first', () => {
      const first = messg('first')
      const second = messg('second')
      expect(second.element.style.top).toBe('10px')
      expect(first.element.style.top).not.toBe('')
    })
  })
})
