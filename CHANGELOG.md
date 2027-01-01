# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.2.3] - Unreleased

Backwards-compatible bug-fix release: everything that worked with 2.2.2 keeps
working, and the API documented in the README works again.

### Fixed
- `messg.success()`, `messg.info()`, `messg.warning()`, `messg.error()` and
  `messg.Message` are available on the default export again (they were lost in
  the switch to ES modules, so the documented examples threw a `TypeError`).
- `require('messg')` works again in CommonJS projects (Node.js, Jest), returning
  the original callable API; `require('messg').default` keeps working too.
- `Message.clean()` now closes every message (it skipped every other one).
- `Message.max` now keeps the newest messages and removes the oldest (it
  removed the newest existing message instead).
- `Message.flow = false` now reliably closes all previous messages.
- Passing a non-string (e.g. a number or an `Error`) as the text no longer throws.
- Hiding a message whose element was already removed from the page no longer throws.
- TypeScript: the default export is typed as the full API (call and `new`,
  options, `clean()`, typed helpers); separate CommonJS types are provided.
- Node.js no longer prints a `MODULE_TYPELESS_PACKAGE_JSON` warning.

### Added
- CommonJS build (`index.cjs`) alongside the ES module, selected automatically
  via the `exports` map. Bundlers keep using the single ES module build, so
  mixing `import` and `require` does not create two copies.
- Unit tests (Vitest + jsdom) for both builds, a consumer compatibility test
  (`npm run test:package`) and package linting (publint, are-the-types-wrong).

### Changed
- Linting moved from `standard` (ESLint 8, end of life) to `neostandard`;
  dev dependency audit is clean.
- README: CommonJS/CDN usage, corrected TypeScript example, removed the IE 11
  claim, clarified `.show()`.

### Unchanged on purpose (planned for 3.0)
- Message text and button labels are still inserted as HTML. Only pass trusted
  content, or escape user input yourself.
- Calls with empty text still return `undefined` (the types still say `Message`).
- The `role` attribute still mirrors the message type.

## [2.2.2] - 2025-11-19

### Changed
- Optimized README for npm and GitHub.

## [2.2.1] - 2025-11-18

### Added
- Added demo.html for browser testing and development
- Added comprehensive test suite for all message types and features
- Added TypeScript definitions for better IDE support
- Added .npmignore for explicit npm package control
- Added prepublishOnly script for safety checks before publishing

### Changed
- Improved package.json configuration for better npm publishing
- Enhanced documentation with more examples

### Fixed
- Improved code quality and linting standards

## [2.2.0] - Previous Release

### Added
- Initial maintained fork of the original messg package
- Full ES6 module support
- Responsive CSS with media queries
- Support for multiple message positions
- Message flow management with max limit
- Global options for speed, position, and flow control

### Features
- Default, success, info, warning, and error message types
- Button support with custom handlers
- Hide handlers for message lifecycle management
- Auto-hide with configurable delay
- Message stacking and flow control
- Responsive design for mobile and desktop

## [1.0.0] - Original Release

### Initial Release
- Original messg package by Andrey Polischuk
- Basic message notification system
- CSS3 animations
- Multiple message types

