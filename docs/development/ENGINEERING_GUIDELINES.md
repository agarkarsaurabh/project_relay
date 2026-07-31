# ENGINEERING_GUIDELINES.md

# Project Relay Engineering Guidelines

## Purpose

This document defines the engineering standards for Project Relay.

Every contributor—human or AI—must follow these guidelines.

The goal is consistency, maintainability, readability, and long-term scalability.

If any guideline conflicts with a short-term implementation shortcut, prefer the guideline unless there is a compelling technical reason.

---

# Engineering Philosophy

Write code for the next five years, not the next five minutes.

Every feature should be:

- Understandable
- Maintainable
- Testable
- Replaceable
- Documented

Avoid clever code.

Prefer obvious code.

---

# Development Order

Never build features randomly.

Always follow this order.

1. Architecture
2. Interfaces
3. Services
4. State
5. UI
6. Integration
7. Testing
8. Optimization

Never reverse this order.

---

# Project Structure

**Canonical reference:** [PROJECT_STRUCTURE.md](../architecture/PROJECT_STRUCTURE.md)

Core application logic must never depend on UI.

All business logic lives in `src/main/`.

All UI lives in `src/renderer/`.

Shared types live in `src/shared/`.

**No document other than PROJECT_STRUCTURE.md may define a folder structure.**

---

# Single Responsibility

Every file should have one responsibility.

Bad

```
AudioService.ts
  - Recording
  - Prompt creation
  - Provider calls
  - UI updates
```

Good

```
AudioService       → Audio capture only
TranscriptService  → Transcript management only
PromptEngine       → Prompt construction only
ProviderManager    → Provider communication only
OverlayService     → Overlay display only
```

---

# File Size

Preferred: 100–300 lines

Acceptable: 500 lines

Avoid: 800+ line files

Split when necessary.

---

# Component Size

React components should remain small.

Prefer: <200 lines

Large pages should compose smaller components.

---

# TypeScript

Use strict mode.

Avoid: `any`

Prefer:

- Interfaces
- Type aliases
- Discriminated unions
- Generics when appropriate

Never disable strict typing to "make it compile."

---

# Naming

| Category | Convention | Example |
|---|---|---|
| Classes | PascalCase | `ProviderManager` |
| Interfaces | PascalCase | `ProviderConfig` |
| Components | PascalCase | `StatusBar.tsx` |
| Variables | camelCase | `providerManager` |
| Functions | camelCase | `streamRequest()` |
| Constants | UPPER_SNAKE_CASE | `MAX_RETRY_COUNT` |
| Files (TS) | camelCase | `provider-manager.ts` |
| Files (React) | PascalCase | `StatusBar.tsx` |
| Folders | lowercase | `providers/`, `overlay/` |

Avoid abbreviations.

Good: `providerManager`

Bad: `provMgr`

---

# Folder Naming

Use lowercase.

Examples: `providers`, `overlay`, `sessions`, `audio`, `config`

Avoid: `MyFolder`, `AudioFiles`, `MiscStuff`, `NewFolder2`

---

# Imports

Prefer absolute imports using `@/` alias.

Avoid long relative chains.

Bad: `../../../../provider`

Good: `@/providers/provider-manager`

---

# React

Prefer functional components.

Never use class components.

Keep rendering logic separate from business logic.

Hooks should not contain unrelated responsibilities.

---

# State Management

Use Zustand.

Do not introduce Redux.

Avoid duplicated state.

One source of truth.

Derived values should remain derived.

---

# Services

Services should not know about React.

Services should be reusable.

Services communicate using:

- Events (Event Bus)
- Interfaces (dependency injection)
- Direct invocation (rare, only within same process boundary)

Never import React into services.

---

# Event Bus

Use events for module communication.

Examples:

- `session:started`
- `provider:connected`
- `transcript:updated`
- `overlay:hidden`
- `config:changed`

Avoid direct module-to-module calls when events are more appropriate.

See [ARCHITECTURE.md](../architecture/ARCHITECTURE.md) §Event Bus for the typed event catalog.

---

# Provider Architecture

Providers must implement a common interface.

Never special-case providers throughout the application.

Capability detection should replace provider-specific conditionals.

See [docs/PROVIDERS.md](PROVIDERS.md) for the provider interface.

---

# Error Handling

Never swallow errors.

Always:

1. Log (to LoggerService)
2. Wrap (in typed error)
3. Report (via Event Bus)
4. Recover where possible

User-facing errors should be understandable.

Developer logs should remain detailed.

---

# Logging

Support levels: DEBUG, INFO, WARN, ERROR

Logs should include: Timestamp, Source, Level, Message

Avoid `console.log()` in production code.

Use the LoggerService.

---

# Configuration

Only ConfigService reads or writes configuration.

No other module accesses config.json directly.

Secrets are stored in Windows Credential Manager via SecretService.

See [SECURITY.md](../architecture/SECURITY.md) §Secret Management.

---

# IPC

All Electron IPC is centralized in IpcService.

Do not scatter `ipcMain`/`ipcRenderer` throughout the codebase.

IPC channels are defined in `src/shared/constants/ipc-channels.ts`.

IPC types are defined in `src/shared/types/ipc.types.ts`.

The preload script exposes a minimal, validated API surface.

See [SECURITY.md](../architecture/SECURITY.md) §Preload Script API.

---

# Performance

Lazy-load heavy modules.

Avoid unnecessary renders.

Avoid blocking the UI thread.

Cache where appropriate.

Measure before optimizing.

---

# Security

Never expose secrets.

Never hardcode API keys.

Never log API keys.

Validate all external input.

Use Electron security best practices (nodeIntegration: false, contextIsolation: true, sandbox: true).

See [SECURITY.md](../architecture/SECURITY.md) for the complete security specification.

---

# Dependencies

Before adding a dependency ask:

- Can this be solved with existing code?
- Does it increase bundle size significantly?
- Is it actively maintained?
- Is there a lighter alternative?

Avoid dependency bloat.

---

# Testing

Every service should be independently testable.

Business logic should not require Electron to execute.

Prefer dependency injection over mocking global objects.

See [TESTING.md](TESTING.md) for the complete testing strategy.

---

# Documentation

Whenever architecture changes:

1. Update the relevant documentation.
2. Keep documents consistent (no conflicting definitions).
3. Reference PROJECT_STRUCTURE.md for folder structure.

Documentation is part of the implementation.

Code and documentation must remain synchronized.

---

# Git

Keep commits focused.

One logical change per commit.

Suggested format:

```
feat(audio): add transcript service
fix(provider): reconnect on timeout
refactor(prompt): split prompt builder
docs(architecture): update provider flow
test(config): add migration tests
```

---

# Code Reviews

Before considering a feature complete:

- Builds successfully
- No TypeScript errors
- No lint errors
- No duplicated logic
- Documentation updated
- Architecture remains consistent
- Existing functionality verified

---

# AI Agent Rules

If you are an AI coding assistant:

- Do not generate placeholder implementations.
- Do not leave TODOs unless explicitly requested.
- Do not create dead code.
- Do not duplicate functionality.
- Ask before introducing major dependencies.
- Favor maintainability over cleverness.
- When uncertain, explain the trade-offs instead of guessing.

---

# Definition of Done

A feature is complete only when:

- ✓ Code compiles
- ✓ Tests pass
- ✓ Documentation updated
- ✓ Architecture remains consistent
- ✓ No duplicated logic introduced
- ✓ Performance impact considered
- ✓ Error handling implemented
- ✓ Security reviewed
- ✓ User experience reviewed

If these conditions are not met, the feature is not complete.
