# TECH_STACK.md

# Project Relay — Technology Stack

> This is the source of truth for every dependency in the project.
>
> Every package must be documented here before it is added to `package.json`.

---

# 1. Core Framework

## Electron

- **Version:** ^33.x (latest stable)
- **Purpose:** Desktop application shell. Provides Chromium renderer + Node.js main process.
- **Why chosen:** Only mature framework for building local-first desktop apps with web UI + native access. Windows is the primary target.
- **Alternatives considered:**
  - Tauri — Rust-based, smaller binary, but ecosystem is younger and Python sidecar integration is less natural.
  - Neutralinojs — Lightweight but lacks the process isolation model we need.
- **Replacement strategy:** Unlikely to change. Electron is the industry standard for this use case.

## React

- **Version:** ^19.x
- **Purpose:** UI rendering in the renderer process.
- **Why chosen:** Component model, ecosystem maturity, team familiarity. Strict process boundary: React only renders UI.
- **Alternatives considered:**
  - Svelte — Smaller bundle, but less mature Electron integration.
  - Solid — Excellent performance but smaller ecosystem.
  - Vue — Viable, but React has better TypeScript tooling support.
- **Replacement strategy:** Would require rewriting all renderer code. Not planned.

## TypeScript

- **Version:** ^5.7.x
- **Purpose:** Type safety across the entire codebase. Strict mode enforced.
- **Why chosen:** Catch errors at compile time. Enables refactoring confidence. Required for typed IPC.
- **Alternatives considered:** None. TypeScript is non-negotiable for this project.

---

# 2. Build Tools

## Vite

- **Version:** ^6.x
- **Purpose:** Frontend build tool for the renderer process. Fast HMR, ESM-native.
- **Why chosen:** Fastest build tool for modern web. Native TypeScript support. Ecosystem integration.
- **Alternatives considered:**
  - Webpack — Slower, more config-heavy. Vite is the successor.
  - esbuild — Faster but less plugin ecosystem.
- **Replacement strategy:** Would require rewriting build configuration. Not planned.

## vite-plugin-electron

- **Version:** ^0.28.x
- **Purpose:** Integrates Electron main/preload builds with Vite. Handles HMR for main process during dev.
- **Why chosen:** Seamless Vite + Electron integration. Maintains single `vite.config.ts`. Handles main process rebuild on changes.
- **Alternatives considered:**
  - electron-vite — Similar, but less actively maintained.
  - Manual Vite + electron-builder — More config, no HMR for main process.
  - electron-forge — Heavier, opinionated, less Vite-native.
- **Replacement strategy:** Would require separate build configs for main and renderer. Not planned.

## electron-builder

- **Version:** ^25.x
- **Purpose:** Package and distribute the Electron application. Windows NSIS installer.
- **Why chosen:** Most mature Electron packaging tool. Windows support is excellent.
- **Alternatives considered:**
  - electron-forge — More opinionated, less flexible.
  - electron-packager — Simpler but fewer features.
- **Replacement strategy:** Would require rewriting packaging configuration. Not planned.

---

# 3. State Management

## Zustand

- **Version:** ^5.x
- **Purpose:** Lightweight state management for the renderer process.
- **Why chosen:** Minimal boilerplate, no providers/context wrapping, excellent TypeScript support. Business logic stays in main process — Zustand is only for UI state.
- **Alternatives considered:**
  - Redux Toolkit — Overkill for this use case. More boilerplate.
  - Jotai — Atomic model doesn't fit our state shape well.
  - Context API — Too verbose for multiple stores.
- **Replacement strategy:** Would require rewriting all stores and hooks. Not planned.

---

# 4. UI Libraries

## react-markdown

- **Version:** ^9.x
- **Purpose:** Render AI responses as formatted Markdown in the overlay window.
- **Why chosen:** Standard Markdown renderer for React. Supports rehype/remark plugins for sanitization.
- **Alternatives considered:**
  - marked — Faster but not React-native. Manual integration needed.
  - remark-html — Lower level, more work.
- **Replacement strategy:** Drop-in replacement possible if needed.

---

# 5. Schema Validation

## zod

- **Version:** ^3.x
- **Purpose:** Validate all IPC input. Validate configuration schemas. Runtime type checking.
- **Why chosen:** Best TypeScript-first validation library. Compile-time type inference from schemas.
- **Alternatives considered:**
  - yup — Less TypeScript-native.
  - joi — Heavier, less TypeScript integration.
  - Superstruct — Less popular, smaller ecosystem.
- **Replacement strategy:** Would require rewriting all validation logic. Not planned.

---

# 6. Testing

## Vitest

- **Version:** ^3.x
- **Purpose:** Unit and integration testing for main process services and engines.
- **Why chosen:** Native Vite integration. Same config as build. ESM-native. Fast.
- **Alternatives considered:**
  - Jest — Slower, requires babel, less Vite-native.
  - Mocha — Less opinionated, more setup.
- **Replacement strategy:** Would require rewriting test configuration. Not planned.

## @testing-library/react

- **Version:** ^16.x
- **Purpose:** React component testing. Tests components as users see them.
- **Why chosen:** Industry standard for React testing. Encourages testing behavior over implementation.
- **Alternatives considered:**
  - Enzyme — Outdated, not recommended for new projects.
- **Replacement strategy:** Would require rewriting React component tests. Not planned.

## @vitest/coverage-v8

- **Version:** ^3.x (matches Vitest)
- **Purpose:** Code coverage reporting using V8's native coverage.
- **Why chosen:** Native V8 coverage is faster than Istanbul. Integrates with Vitest.
- **Alternatives considered:**
  - @vitest/coverage-istanbul — Slower, less accurate.
- **Replacement strategy:** Drop-in replacement with other coverage provider.

## MSW (Mock Service Worker)

- **Version:** ^2.x
- **Purpose:** Mock provider HTTP APIs in integration tests.
- **Why chosen:** Intercepts network requests at the HTTP level. No need to mock fetch/axios directly.
- **Alternatives considered:**
  - nock — Node.js only, doesn't work with browser fetch.
  - Custom fetch mock — More brittle.
- **Replacement strategy:** Would require rewriting API mocking. Not planned.

---

# 7. Security / Secrets

## keytar

- **Version:** ^7.x
- **Purpose:** Access Windows Credential Manager for API key storage.
- **Why chosen:** Direct access to Windows Credential Manager. Well-documented. Used by VS Code, GitHub Desktop.
- **Alternatives considered:**
  - Electron safeStorage — Uses OS keychain but less control over credential naming. May use DPAPI on Windows (less portable).
  - node-keytar (fork) — Same library, different maintainer.
- **Replacement strategy:** Could migrate to Electron safeStorage in the future. Interface is isolated behind SecretService.

---

# 8. Dev Tools

## ESLint

- **Version:** ^9.x (flat config)
- **Purpose:** Static code analysis. Enforce coding standards.
- **Why chosen:** Industry standard. Integrates with VS Code. Catches common errors.
- **Alternatives considered:** Biome — Faster but less mature plugin ecosystem.

## @typescript-eslint/eslint-plugin + @typescript-eslint/parser

- **Version:** ^8.x
- **Purpose:** TypeScript-specific linting rules.
- **Why chosen:** Official TypeScript ESLint support. Catches TypeScript-specific issues.

## Prettier

- **Version:** ^3.x
- **Purpose:** Code formatting. Zero-config formatting rules.
- **Why chosen:** Eliminates formatting debates. Integrates with ESLint.
- **Alternatives considered:** Biome (includes formatting), dprint — less ecosystem integration.

## Husky

- **Version:** ^9.x
- **Purpose:** Git hooks for pre-commit checks.
- **Why chosen:** Standard Git hook manager. Works with lint-staged.
- **Alternatives considered:** lint-staged alone (no hook management), simple shell scripts.

## lint-staged

- **Version:** ^15.x
- **Purpose:** Run linters on staged files only. Faster pre-commit checks.
- **Why chosen:** Standard companion to Husky. Only checks what's being committed.

---

# 9. Type Definitions

## @types/react

- **Version:** ^19.x
- **Purpose:** TypeScript types for React.

## @types/react-dom

- **Version:** ^19.x
- **Purpose:** TypeScript types for ReactDOM.

## @types/node

- **Version:** ^22.x
- **Purpose:** TypeScript types for Node.js APIs (main process).

---

# 10. Future Dependencies (Not Yet Added)

| Package | Phase | Purpose |
|---|---|---|
| faster-whisper (Python) | Phase 4 | Transcription engine (Python sidecar) |
| @huggingface/transformers | Future | Alternative transcription engine |
| sharp | Phase 5 | Screenshot image processing |
| electron-reloader | Dev only | Hot reload for main process (may be replaced by vite-plugin-electron) |

---

# 11. Dependency Count Summary

| Category | Count | Purpose |
|---|---|---|
| Core | 3 | Electron, React, TypeScript |
| Build | 3 | Vite, vite-plugin-electron, electron-builder |
| State | 1 | Zustand |
| UI | 1 | react-markdown |
| Validation | 1 | zod |
| Testing | 4 | Vitest, @testing-library/react, coverage, MSW |
| Security | 1 | keytar |
| Dev Tools | 5 | ESLint, Prettier, Husky, lint-staged, typescript-eslint |
| Types | 3 | @types/react, @types/react-dom, @types/node |
| **Total** | **22** | |

**Total runtime dependencies: 7** (Electron, React, ReactDOM, Zustand, react-markdown, zod, keytar)

All others are dev dependencies.

---

# 12. Version Strategy

- Pin major versions to avoid breaking changes.
- Use `^` for minor/patch updates in development.
- Lock exact versions in `pnpm-lock.yaml` for reproducibility.
- Review dependency updates monthly.
- Check for security advisories before updating.

---

# 13. Package Manager

- **pnpm** — chosen for faster installs and better disk efficiency.
- Lock file: `pnpm-lock.yaml`
