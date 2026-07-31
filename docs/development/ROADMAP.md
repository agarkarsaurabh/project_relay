# ROADMAP.md

# Project Relay Roadmap

## Vision

Project Relay aims to become a fast, local-first, provider-agnostic desktop assistant for technical interviews and professional workflows.

The roadmap prioritizes stability, usability, and maintainability over rapid feature growth.

Each phase should produce a usable application.

---

## Development Philosophy

Every release should:

- Improve stability.
- Reduce latency.
- Keep the architecture clean.
- Avoid unnecessary complexity.
- Preserve backward compatibility whenever possible.

Features should only be added if they support the project's core purpose.

---

# Phase 0 — Architecture V2 (Current)

Resolve all architectural gaps before implementation begins.

## Documentation

- Canonical folder structure (PROJECT_STRUCTURE.md)
- Transcription architecture (TRANSCRIPTION.md)
- Security architecture (SECURITY.md)
- Testing strategy (TESTING.md)
- Prompt hierarchy (System → Role → Domain → Specialization)
- Request Router formalized as independent service
- Secrets separated from configuration
- All documents cross-referenced and consistent

## Deliverables

- [x] ARCHITECTURE_REVIEW.md (initial review)
- [x] PROJECT_STRUCTURE.md (canonical folder structure)
- [x] TRANSCRIPTION.md (transcription architecture)
- [x] SECURITY.md (security architecture)
- [x] TESTING.md (testing strategy)
- [x] Prompt templates (system, roles, domains, specializations)
- [x] All existing documentation updated for consistency
- [ ] Final review — no conflicting documentation

---

# Phase 1 — Foundation (Scaffolding)

## Project Setup

- Electron + React + TypeScript + Vite
- Strict TypeScript configuration
- ESLint + Prettier
- Vitest testing infrastructure
- Git hooks (Husky + lint-staged)

## Core Infrastructure

- Event Bus with typed events
- IPC layer (channels, types, preload script)
- ConfigurationService (versioned JSON, migration, validation)
- SecretService (Windows Credential Manager integration)
- LoggerService (structured logging, Developer Mode)
- WindowManager (Electron BrowserWindow management)
- Global state store (Zustand)

## Security

- Electron WebPreferences hardened
- CSP configured
- Preload script with contextBridge API
- IPC input validation

---

# Phase 2 — Provider Layer

## Provider System

- Provider interface definition
- ProviderManager (loading, lifecycle, capabilities)
- RequestRouter (model selection)
- OpenAI-compatible provider implementation
- Gemini provider implementation
- OmniRoute provider implementation
- Provider health checking
- Provider error handling and retry

## Configuration

- Provider settings UI
- API key management (SecretService integration)
- Connection testing
- Model discovery

---

# Phase 3 — Prompt Engine

## Prompt System

- PromptEngine with hierarchical composition
- Markdown template loading and parsing
- System prompt (always included)
- Role templates (interview, assistant, coding)
- Domain templates (data-engineering, backend, frontend, devops, ai-ml)
- Specialization templates (azure, databricks, pyspark, sql, llm, rag, langchain, azure-openai)
- Context window management
- Vision prompt attachment
- Provider-specific optimizations
- PromptEngine events

---

# Phase 4 — Transcription Engine

## Audio Pipeline

- AudioService (microphone, system audio, mixed capture)
- Faster Whisper Python sidecar integration
- TranscriptionEngine interface implementation
- Voice Activity Detection (built-in Silero VAD)
- TranscriptBuffer (segment accumulation, cleanup)
- QuestionDetector (Manual, Automatic, Hybrid modes)
- Transcript cleanup (duplicate words, filler words)
- Error recovery (sidecar crash, device disconnect)

## Performance

- Model lazy-loading (on session start, not app start)
- Audio chunk optimization (30ms chunks, 16kHz mono PCM)
- Memory monitoring

---

# Phase 5 — Overlay

## Overlay Window

- Transparent, always-on-top Electron window
- Click-through mode
- Markdown rendering (React Markdown)
- Streaming token display (batched updates)
- Drag, resize, opacity
- Theme system (Dark, Light, AMOLED)
- Status bar (provider, model, session state, send mode)
- State persistence across restarts

## Overlay Optimization

- Incremental markdown parsing
- Virtualized rendering for long responses
- Smooth streaming animation

---

# Phase 6 — UI

## Settings Window

- Category-based navigation
- Provider settings (selection, endpoint, API key, model)
- Audio settings (source, model, VAD, silence threshold)
- Overlay settings (opacity, font, theme, position)
- Hotkey settings (conflict detection, customization)
- Prompt profile settings
- Developer settings
- Settings search
- Settings import/export
- Live settings application

## Welcome/Onboarding

- First-launch setup wizard
- Provider selection and configuration
- Connection testing
- Quick start guide

## Developer Mode

- Live transcript display
- Provider and model info
- Request/response preview
- Latency metrics
- Error log

---

# Phase 7 — Hotkeys & Sessions

## Hotkeys

- GlobalHotkeyService
- All default shortcuts registered
- Configurable bindings
- Conflict detection
- Clean unregistration on exit

## Sessions

- SessionManager lifecycle
- Session persistence (local storage)
- Session history
- Session export (Markdown, JSON)
- Session clear

---

# Phase 8 — Vision & Integration

## Vision

- ScreenshotService (manual capture via Ctrl+S)
- Image validation (dimensions, size, format)
- Screenshot attachment to prompts
- Temporary file cleanup

## Integration

- Full pipeline integration (audio → transcript → prompt → router → provider → overlay)
- Event Bus wiring all services
- End-to-end streaming flow
- Error handling across all services
- Performance profiling

---

# Phase 9 — Testing & Release

## Testing

- Unit test coverage >85%
- Integration tests for critical paths
- E2E tests for overlay, settings, sessions
- Provider mock testing
- Audio engine testing with fixtures

## Release

- Windows packaging (Electron Builder)
- Code signing (if applicable)
- Auto-update mechanism (future)
- Changelog and release notes
- Documentation finalization

---

# Out of Scope

The following are intentionally excluded from the roadmap:

- Chat-style social features
- Cloud-only operation
- User accounts
- Mandatory subscriptions
- Telemetry by default
- Advertisements
- Cryptocurrency integrations
- Browser-based implementation

---

# Success Metrics

Project Relay should achieve:

- Startup time under 2 seconds.
- Overlay visibility toggle under 100 ms.
- Streaming begins within 1 second after provider response.
- Stable operation during long interview sessions.
- Clean, maintainable architecture.

---

# Release Strategy

Every release should include:

- Automated testing
- Configuration migration (if required)
- Changelog
- Documentation updates

Features should never ship without corresponding documentation updates.

---

# Guiding Principle

Project Relay should grow by improving the quality of its existing capabilities before expanding into new ones.

A smaller, polished feature set is preferred over a larger, inconsistent one.
