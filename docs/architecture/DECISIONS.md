# DECISIONS.md

> This document records all architectural decisions made for Project Relay.
>
> These decisions are considered final unless explicitly updated.

---

# Decision 001

## Target Platform

Status: Final

Project Relay is Windows-first.

Windows receives priority for:

- Features
- Performance
- Testing
- Packaging
- Bug fixes

Cross-platform compatibility is optional and may be added later.

---

# Decision 002

## Application Framework

Status: Final

Desktop framework: Electron

Frontend: React

Language: TypeScript (strict mode)

Build Tool: Vite

Reason:

- Mature ecosystem
- Excellent Windows support
- Strong community
- Easy packaging
- Rich desktop capabilities
- Supports transparent overlay windows

---

# Decision 003

## User Interface

Status: Final

The UI philosophy is: Minimal.

Avoid:

- Chat application layouts
- Sidebars
- Complex navigation
- Large buttons
- Decorative animations
- Marketing UI

The overlay is the primary interface.

---

# Decision 004

## Provider Independence

Status: Final

Business logic must never depend on a specific provider.

Every provider implements the same interface.

Initial supported providers:

- OmniRoute
- Gemini
- OpenAI-Compatible

Future providers:

- Anthropic
- Groq
- NVIDIA NIM
- Ollama
- LM Studio
- OpenRouter
- Azure OpenAI
- Azure AI Foundry

Adding a new provider should require only a new provider implementation.

---

# Decision 005

## Streaming

Status: Final

Streaming is enabled whenever supported.

Responses should begin rendering immediately.

The UI must never wait for a complete response before displaying output.

---

# Decision 006

## Audio Processing

Status: Final

Audio capture remains active only during an active session.

Preferred pipeline:

Audio Capture → Voice Activity Detection → Local Transcription (Faster Whisper) → Question Detection → Provider Request → Streaming Response

Raw audio should remain local whenever possible.

See [TRANSCRIPTION.md](../TRANSCRIPTION.md) for the complete transcription architecture.

---

# Decision 007

## Vision

Status: Final

Screenshots are always user initiated.

No automatic screenshot capture.

No periodic screenshots.

Vision requests are attached only when explicitly requested through a hotkey.

---

# Decision 008

## Sessions

Status: Final

The application operates using sessions.

Each session contains:

- Transcript
- Requests
- Responses
- Screenshot references
- Timing information

Sessions remain local.

---

# Decision 009

## Configuration

Status: Final

Only one configuration source exists.

The Settings screen edits the same configuration.

No duplicated settings.

Only ConfigService may read or write config.json.

Secrets (API keys) are stored separately via SecretService.

See [SECURITY.md](../SECURITY.md) §Secret Management.

---

# Decision 010

## Storage

Status: Final

Configuration: Local JSON (versioned)

Secrets: Windows Credential Manager

Future session storage: SQLite if required.

No cloud database.

---

# Decision 011

## Privacy

Status: Final

Project Relay collects: Nothing.

No telemetry.

No analytics.

No advertisements.

No cloud synchronization.

---

# Decision 012

## Prompt System

Status: Final

Prompts use hierarchical composition: System → Role → Domain → Specialization.

Prompt profiles are composed from Markdown templates stored in the `prompts/` folder.

Default prompt hierarchy:

- System (always included)
  - Role (interview, assistant, coding)
    - Domain (data-engineering, backend, frontend, devops, ai-ml)
      - Specialization (azure, databricks, pyspark, sql, llm, rag, langchain, azure-openai)

See [docs/PROMPTS.md](PROMPTS.md) for the full specification.

---

# Decision 013

## Overlay

Status: Final

Exactly one overlay window.

The overlay must support:

- Transparency
- Always-on-top
- Click-through mode
- Opacity adjustment
- Font scaling
- Markdown rendering
- Streaming updates

---

# Decision 014

## Hotkeys

Status: Final

Every major workflow must have a configurable Ctrl-based shortcut.

Default hotkeys:

| Shortcut | Action |
|---|---|
| Ctrl + \ | Show / Hide Overlay |
| Ctrl + Enter | Send Transcript |
| Ctrl + S | Capture Screenshot + Attach |
| Ctrl + M | Toggle Send Mode |
| Ctrl + R | Start / Stop Session |
| Ctrl + L | Clear Current Session |
| Ctrl + D | Toggle Developer Mode |
| Ctrl + , | Open Settings |

---

# Decision 015

## Startup Experience

Status: Final

The application should not require a lengthy setup wizard.

First launch should:

1. Select provider
2. Configure endpoint if required
3. Enter API key if required (stored in Windows Credential Manager)
4. Test connection
5. Save configuration

The user should be ready within one minute.

---

# Decision 016

## Developer Mode

Status: Final

Developer Mode is optional.

When enabled it displays:

- Transcript
- Current provider
- Current model
- API latency
- First token latency
- Total response time
- Errors
- Logs

Developer Mode should never appear for normal users.

---

# Decision 017

## Extensibility

Status: Final

Every subsystem should be replaceable.

Examples:

- Replace Faster Whisper → whisper.cpp without changing application logic
- Replace Gemini → OpenAI without changing UI code

---

# Decision 018

## Performance Priority

Status: Final

Performance takes priority over feature count.

The preferred order is:

1. Stability
2. Performance
3. Simplicity
4. New Features

---

# Decision 019

## Code Organization

Status: Final

No feature may directly depend on another feature's implementation.

Modules communicate through interfaces and the Event Bus.

Avoid circular dependencies.

Favor composition over inheritance.

See [PROJECT_STRUCTURE.md](../PROJECT_STRUCTURE.md) for the canonical folder structure.

---

# Phase 0 Decisions

---

# Decision 020

## Folder Structure Authority

Status: Phase 0 — Final

[PROJECT_STRUCTURE.md](../PROJECT_STRUCTURE.md) is the single source of truth for all folder structure.

No other document defines a folder structure.

All existing documents have been updated to reference PROJECT_STRUCTURE.md instead of defining their own.

---

# Decision 021

## Transcription Engine

Status: Phase 0 — Final

Faster Whisper (Python sidecar) is the MVP transcription engine.

Model: base (default), with configurable model size.

Communication: stdin/stdout JSON protocol.

Sidecar lifecycle: On-demand (starts at session start, stops at session end).

Rationale: Best accuracy for technical interview content. The Python sidecar pattern is proven in Electron applications.

See [TRANSCRIPTION.md](../TRANSCRIPTION.md) for full architecture.

---

# Decision 022

## API Key Storage

Status: Phase 0 — Final

API keys and secrets are stored in Windows Credential Manager.

They never appear in config.json.

SecretService is the only module that accesses secrets.

The renderer process never receives raw API keys.

See [SECURITY.md](../SECURITY.md) §4 for secret management specification.

---

# Decision 023

## Prompt Hierarchy

Status: Phase 0 — Final

The prompt hierarchy is: System → Role → Domain → Specialization.

Profiles are composed from separate Markdown files in the `prompts/` folder.

MVP ships with the following:

- 1 system prompt
- 3 roles (interview, assistant, coding)
- 5 domains (data-engineering, backend, frontend, devops, ai-ml)
- 8 specializations (azure, databricks, pyspark, sql, llm, rag, langchain, azure-openai)

See [docs/PROMPTS.md](PROMPTS.md) for the complete specification.

---

# Decision 024

## Process Model

Status: Phase 0 — Final

All business logic lives in the Electron main process.

The renderer process contains only UI components, hooks, and Zustand stores.

Communication between processes is strictly through typed IPC (preload contextBridge).

Rationale: Simpler architecture, better security, direct native API access.

---

# Decision 025

## Request Router

Status: Phase 0 — Final

RequestRouter is formalized as an independent service.

Responsibility: Selecting the appropriate model (text vs. vision vs. tools) for each request.

The RequestRouter decides WHICH model. ProviderManager sends the request.

Official flow:

```
PromptEngine → RequestRouter → ProviderManager → Provider
```

---

# Decision 026

## Folder Structure Convention

Status: Phase 0 — Final

Project uses a flat `src/` with `main/`, `renderer/`, and `shared/` subdirectories.

No monorepo. No `packages/` directory.

One application, one source tree.

---

# Decision 027

## Testing Framework

Status: Phase 0 — Final

Primary: Vitest (unit and integration tests)

E2E: Playwright with Electron support

Mocking: vitest-mock-extended for typed mocks, MSW for API mocking

Every service must be independently testable without Electron.

See [TESTING.md](../TESTING.md) for the complete testing strategy.

---

# Decision 028

## Guiding Principle

Status: Final

Project Relay should feel invisible.

The best compliment a user can give is:

"I forgot it was even running."
