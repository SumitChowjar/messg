/**
 * Messg - Messages via CSS3 animations
 * A lightweight notification library with support for multiple message types,
 * custom buttons, and configurable animations.
 */

/**
 * Message type options
 */
type MessageType = 'default' | 'success' | 'info' | 'warning' | 'error'

/**
 * Message position options
 */
type MessagePosition = 'top' | 'top-left' | 'top-right' | 'bottom' | 'bottom-left' | 'bottom-right'

/**
 * Anything that can be shown as message text. Non-string values are
 * converted with `String()`.
 */
type MessageText = string | number | { toString(): string }

/**
 * A message instance, returned by `messg(...)`, `new Message(...)` and the
 * typed helpers.
 *
 * Note: when `text` is empty, no message is created and `undefined` is
 * returned at runtime.
 */
interface Message {
  /** The message element appended to `document.body`. */
  element: HTMLElement;

  /** The message text (with `<script>` tags removed). */
  text: string;

  /** The message type. */
  type: string;

  /** Auto-hide delay in milliseconds, if any. */
  delay: number | null | undefined;

  /**
   * Add a button to the message
   * @param name - Button label text
   * @param fn - Optional callback, called with the lower-cased button name
   * @returns The Message instance for chaining
   */
  button(name: string, fn?: (buttonName: string) => void): Message;

  /**
   * Set a callback for when the message is hidden
   * @param fn - Callback function to execute when message is hidden
   * @returns The Message instance for chaining
   */
  hide(fn: () => void): Message;

  /**
   * Hide the message
   */
  hide(): void;

  /**
   * Check if the message is hidden
   * @returns true if message is hidden, false otherwise
   */
  isHidden(): boolean;

  /**
   * Show (and reposition) a visible message
   * @returns The Message instance for chaining
   */
  show(): Message;
}

/**
 * Create a message of a given type.
 * @param text - The message text
 * @param delay - Optional auto-hide delay in milliseconds
 */
type MessageHelper = (text: MessageText, delay?: number) => Message

/**
 * The default export: a function that creates messages (with or without
 * `new`), carrying the global options, static methods and typed helpers.
 */
interface MessageStatic {
  /**
   * Create a new message notification
   * @param text - The message text to display
   * @param type - The message type (default, success, info, warning, error)
   * @param delay - Optional auto-hide delay in milliseconds
   */
  (text: MessageText, type?: MessageType, delay?: number): Message;
  /**
   * Create a new default message notification
   * @param text - The message text to display
   * @param delay - Optional auto-hide delay in milliseconds
   */
  (text: MessageText, delay?: number): Message;
  new (text: MessageText, type?: MessageType, delay?: number): Message;
  new (text: MessageText, delay?: number): Message;

  readonly prototype: Message;

  /**
   * Animation speed in milliseconds
   * @default 250
   */
  speed: number;

  /**
   * Position of messages on screen
   * @default 'top'
   */
  position: MessagePosition;

  /**
   * Enable/disable message flow (stacking)
   * @default true
   */
  flow: boolean;

  /**
   * Maximum number of messages to display
   * @default null (unlimited)
   */
  max: number | null;

  /**
   * Global delay for all messages in milliseconds
   * @default null
   */
  delay: number | null;

  /**
   * Close all messages in the flow
   */
  clean(): void;

  /**
   * Reposition all messages
   */
  reposition(): void;

  /** Create a success message */
  success: MessageHelper;
  /** Create an info message */
  info: MessageHelper;
  /** Create a warning message */
  warning: MessageHelper;
  /** Create an error message */
  error: MessageHelper;

  /** Reference to the message constructor itself */
  Message: MessageStatic;
  /** Reference to the message constructor itself (CommonJS interop) */
  default: MessageStatic;
}

declare const Message: MessageStatic

/** Create a success message */
declare const success: MessageHelper
/** Create an info message */
declare const info: MessageHelper
/** Create a warning message */
declare const warning: MessageHelper
/** Create an error message */
declare const error: MessageHelper

// --- exports (scripts/build.js rewrites this block for index.d.cts) ---
export default Message
export { Message, success, info, warning, error }
export type { MessageType, MessagePosition, MessageText, MessageHelper, MessageStatic }
