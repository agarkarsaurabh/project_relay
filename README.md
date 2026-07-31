# Project Relay

A fast, local-first desktop AI assistant for technical interviews and professional workflows.

Project Relay is a Windows-first desktop application that combines local speech transcription, configurable prompt engineering, AI provider abstraction, and a lightweight transparent overlay into a single workflow.

Unlike traditional chatbot applications, Relay is designed to stay out of your way. It focuses on speed, keyboard-first interaction, and a minimal interface while remaining provider agnostic.

---

## Philosophy

Project Relay follows a few core principles:

- Windows first
- Local first
- Provider agnostic
- Keyboard first
- Streaming by default
- Minimal interface
- Modular architecture
- Documentation-driven development

The application should feel like a native desktop utility rather than a web application.

---

## Features

### Audio

- Local speech transcription (Faster Whisper)
- Voice Activity Detection (VAD)
- Microphone support
- System audio support
- Manual, Automatic and Hybrid send modes

---

### AI Providers

Supports multiple providers through a common interface.

Current providers:

- OpenAI-compatible APIs
- Gemini
- OmniRoute

Future providers:

- Anthropic
- Groq
- NVIDIA NIM
- Ollama
- LM Studio
- OpenRouter
- Azure OpenAI
- Azure AI Foundry

---

### Prompt Engine

- Hierarchical prompt composition (System → Role → Domain → Specialization)
- Modular prompt templates stored as Markdown
- Session-aware context
- Vision-aware prompting
- Custom prompt profiles

---

### Overlay

- Transparent window
- Markdown rendering
- Streaming responses
- Click-through mode
- Always-on-top
- Draggable
- Resizable

---

### Vision

- Manual screenshot capture
- Screenshot attachments
- Multi-image support (future)

Relay intentionally avoids automatic screenshot capture.

---

### Configuration

- Local JSON configuration (secrets excluded)
- Versioned configuration
- Automatic migrations
- Configurable hotkeys
- Configurable overlay
- API keys stored in Windows Credential Manager

---

## Project Structure

See [PROJECT_STRUCTURE.md](docs/architecture/PROJECT_STRUCTURE.md) for the complete canonical folder structure.

All documentation references this single source of truth for folder organization.

---

## Architecture

The application follows a service-oriented architecture with clear process boundaries.

```
Audio Service
        │
        ▼
Transcription Engine
        │
        ▼
Prompt Engine
        │
        ▼
Request Router
        │
        ▼
Provider Manager
        │
        ▼
Provider (OpenAI / Gemini / OmniRoute)
        │
        ▼
Streaming Response
        │
        ▼
Overlay
```

Services communicate through an internal Event Bus instead of direct dependencies.

See [ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) for full architectural details.

---

## Technology Stack

See [TECH_STACK.md](docs/development/TECH_STACK.md) for the complete dependency documentation.

| Category | Technologies |
|---|---|
| Frontend | React 19, TypeScript (strict), Vite 6 |
| Desktop | Electron 33, Electron Builder |
| State | Zustand 5 |
| Rendering | React Markdown |
| Validation | Zod 3 |
| Audio | Faster Whisper (Python sidecar, Phase 4) |
| Security | Electron safeStorage (DPAPI) |
| Testing | Vitest 3, Playwright, Testing Library, MSW |

---

## Design Goals

Project Relay prioritizes:

- Low latency
- Predictable behavior
- Maintainable architecture
- Privacy
- Local processing whenever practical
- Clean user experience

---

## Non-Goals

Project Relay is not intended to be:

- A chatbot platform
- A SaaS product
- A cloud-only application
- A social platform
- A browser extension
- A replacement for existing IDEs

---

## Documentation

| Document | Purpose |
|----------|---------|
| [PROJECT_STRUCTURE.md](docs/architecture/PROJECT_STRUCTURE.md) | **Canonical folder structure** |
| [SECURITY.md](docs/architecture/SECURITY.md) | Security architecture and threat model |
| [TESTING.md](docs/development/TESTING.md) | Testing strategy and infrastructure |
| [TRANSCRIPTION.md](docs/architecture/TRANSCRIPTION.md) | Transcription engine architecture |
| [OVERVIEW.md](docs/development/OVERVIEW.md) | Product vision |
| [PROJECT_RULES.md](docs/development/PROJECT_RULES.md) | Engineering principles (constitution) |
| [ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) | System architecture |
| [ENGINEERING_GUIDELINES.md](docs/development/ENGINEERING_GUIDELINES.md) | Coding standards |
| [ROADMAP.md](docs/development/ROADMAP.md) | Development roadmap |
| [TECH_STACK.md](docs/development/TECH_STACK.md) | Dependency documentation |
| [PHASE_1_REPORT.md](docs/reports/PHASE_1_REPORT.md) | Phase 1 completion report |
| [docs/AUDIO.md](docs/development/AUDIO.md) | Audio pipeline |
| [docs/PROVIDERS.md](docs/development/PROVIDERS.md) | Provider abstraction |
| [docs/PROMPTS.md](docs/architecture/PROMPTS.md) | Prompt Engine |
| [docs/SETTINGS.md](docs/development/SETTINGS.md) | Configuration system |
| [docs/OVERLAY.md](docs/development/OVERLAY.md) | Overlay behavior |
| [docs/STEALTH.md](docs/development/STEALTH.md) | Window visibility |
| [docs/UI_UX.md](docs/development/UI_UX.md) | User experience |
| [docs/HOTKEYS.md](docs/development/HOTKEYS.md) | Keyboard shortcuts |
| [docs/DECISIONS.md](docs/architecture/DECISIONS.md) | Architecture decisions |
| [docs/FEATURES.md](docs/development/FEATURES.md) | Feature specifications |

---

## Development

Development follows a documentation-first approach.

Architecture is finalized before implementation begins.

All major features should be documented before code is written.

---

## License

License to be determined.

---

## Status

✅ Phase 0 — Architecture V2 (Complete)
✅ Phase 1 — Project Foundation (Complete)
✅ Phase 2 — Core Infrastructure (Complete)
✅ Phase 3 — Provider Layer (Complete)
✅ Phase 4 — Prompt Engine (Complete)
✅ Phase 5 — Audio Pipeline (Complete)
✅ Phase 5.5 — System Integration Audit (Complete)
✅ Phase 6 — Overlay, Hotkeys & User Interaction (Complete)
✅ Phase 7 — Application Integration & Beta Readiness (Complete)
✅ Phase 8 — Internal Beta Hardening (Complete)
✅ Phase 9 — Windows Packaging & Distribution (Complete)
⏸️  Phase 10 — Release Engineering (Next)

The project builds cleanly with zero errors.
249 tests passing.
15,981 lines of TypeScript across 87 source files.
**Portable EXE (72 MB) and NSIS Installer (79 MB) produced.**
See [PHASE_9_REPORT.md](docs/reports/PHASE_9_REPORT.md) for details.
