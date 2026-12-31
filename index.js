'use strict'
const flow = []
const margin = 10
const prefix = 'messg'

const template = '<div class="' + prefix + '">' +
    '<div class="' + prefix + '__buttons"></div>' +
    '<div class="' + prefix + '__text"></div>' +
  '</div>'

Message.speed = 250
Message.position = 'top'
Message.flow = true
Message.max = null
Message.delay = null

function Message (text, type, delay) {
  if (!text) return
  if (!(this instanceof Message)) return new Message(text, type, delay)
  this.delay = (typeof type === 'number' ? type : delay) || Message.delay
  this.type = typeof type === 'string' ? type : 'default'
  this.text = String(text).replace(/(<script.*>.*<\/script>)/gim, '')
  this.element = document.createElement('div')
  this.element.innerHTML = template
  this.element = this.element.children[0]
  this.element.className += ' ' + prefix + '--' + this.type

  if (/-/.test(Message.position)) {
    this.element.className += ' ' + prefix + '--' + Message.position.split(/-/)[1]
  }

  this.element.setAttribute('role', this.type)
  this.element.children[1].innerHTML = this.text
  document.body.appendChild(this.element)
  this.element.style.opacity = '0.0'
  this.element.style.transition = 'all ' + Message.speed + 'ms ease-in-out'
  this.element.offsetWidth // eslint-disable-line no-unused-expressions

  if (!Message.flow) {
    hideOldest(0)
  } else if (Message.max) {
    // Make room for this message so that at most `max` are visible.
    hideOldest(Math.max(Math.floor(Message.max) - 1, 0))
  }

  flow.unshift(this)
  this.hide = this.hide.bind(this)
  this.element.addEventListener('click', this.hide, false)
  this.show()
}

Message.prototype.show = function () {
  this.element.style.opacity = '1.0'
  Message.reposition()

  if (this.delay) {
    setTimeout(this.hide, this.delay + Message.speed)
  }

  return this
}

Message.prototype.hide = function (fn) {
  if (typeof fn === 'function') {
    this.fn = fn
    return this
  }

  if (this.isHidden()) return
  this.element.style.opacity = '0.0'
  if (this.fn) this.fn()
  flow.splice(flow.indexOf(this), 1)
  Message.reposition()

  setTimeout(function () {
    // The element may already have been removed by the host page.
    if (this.element.parentNode) this.element.parentNode.removeChild(this.element)
  }.bind(this), Message.speed)
}

Message.prototype.button = function (name, fn) {
  const button = document.createElement('button')
  button.innerHTML = name
  button.className = prefix + '__button'
  this.element.children[0].appendChild(button)
  this.element.removeEventListener('click', this.hide, false)

  button.addEventListener('click', function () {
    if (this.isHidden()) return
    if (typeof fn === 'function') fn(String(name).toLowerCase())
    this.hide()
  }.bind(this), false)

  return this
}

Message.prototype.isHidden = function () {
  return flow.indexOf(this) < 0
}

Message.reposition = function () {
  let top = margin
  const verticalPosition = Message.position.split(/-/)[0]

  flow.forEach(function (message) {
    message.element.style[verticalPosition] = top + 'px'
    top += message.element.offsetHeight + margin
  })
}

Message.clean = function () {
  // Iterate over a copy: hide() removes the message from `flow`.
  flow.slice().forEach(function (message) {
    message.hide()
  })
}

// Hide the oldest visible messages until at most `keep` remain.
function hideOldest (keep) {
  while (flow.length > keep) {
    const before = flow.length
    flow[flow.length - 1].hide()
    if (flow.length >= before) break // guard against a hide handler re-adding messages
  }
}

function getMessageByType (type) {
  return function (text, delay) {
    if (!text) return
    return new Message(text, type, delay)
  }
}

const success = getMessageByType('success')
const info = getMessageByType('info')
const warning = getMessageByType('warning')
const error = getMessageByType('error')

// Expose every export as a property of the default export as well, so that
// all of these keep working:
//   import messg from 'messg'; messg.success(...); messg.Message.clean()
//   import { success, Message } from 'messg'
//   const messg = require('messg'); messg(...); messg.success(...)
//   require('messg').default(...)
Message.Message = Message
Message.default = Message
Message.success = success
Message.info = info
Message.warning = warning
Message.error = error

// --- exports (scripts/build.js rewrites this block for index.cjs) ---
export default Message
export { Message, success, info, warning, error }
