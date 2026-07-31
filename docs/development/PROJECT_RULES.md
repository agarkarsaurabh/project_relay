# PROJECT_RULES.md

> This document is the highest-priority specification for the project.
>
> Every architectural decision, implementation detail, code change, refactor, and future feature must comply with this document.
>
> If another document contradicts this one, PROJECT_RULES.md always wins.

---

# 1. Project Vision

The goal of this project is to build a professional, extremely fast, Windows-first desktop AI assistant that operates locally whenever possible and supports multiple AI providers without being tightly coupled to any single provider.

The application should feel invisible during normal usage.

Users should spend their time interacting with their work—not interacting with the application.

Performance, simplicity, and reliability are always more important than adding new features.

---

# 2. Core Principles

The project must always follow these principles.

## 2.1 Windows First

Windows is the primary platform.

Every design decision should optimize the Windows desktop experience.

Cross-platform compatibility is a secondary concern.

---

## 2.2 Local First

Whenever possible:

- Audio processing should happen locally.
- Configuration should remain local.
- Prompts should remain local.
- Sessions should remain local.

Cloud services should only be used for AI inference unless a future feature explicitly requires otherwise.

---

## 2.3 Provider Agnostic

The application must never depend on a single AI provider.

Every provider must implement the same interface.

Supported providers include (but are not limited to):

- OmniRoute
- Google Gemini
- OpenAI-compatible endpoints
- OpenRouter
- Groq
- Anthropic
- NVIDIA NIM
- LM Studio
- Ollama

Changing providers should never require changes to application logic.

---

## 2.4 Streaming First

Whenever supported:

- Stream AI responses.
- Stream transcription.
- Never wait for complete responses before rendering.

Users should see output immediately.

---

## 2.5 Minimal UI

The application is not a chat application.

The application is not a dashboard.

The interface should contain only what is necessary.

Avoid:

- Animations
- Large buttons
- Marketing elements
- Decorative UI
- Unnecessary dialogs

---

## 2.6 Modular Architecture

Every major feature belongs in its own module.

Examples:

- Audio Engine
- Provider SDK
- Overlay Engine
- Prompt Engine
- Vision Module
- Settings
- Session Manager

No feature should depend directly on another feature unless required through an interface.

---

# 3. Performance Goals

Application startup:

Target:
< 2 seconds

Overlay visibility toggle:

Target:
< 100 ms

Hotkey response:

Target:
Immediate

Memory usage while idle:

Target:
Less than 250 MB

CPU usage while idle:

As close to zero as practical.

---

# 4. Audio Philosophy

Audio is one of the most important components of the application.

Rules:

- Audio capture should always remain active during an active session.
- Audio transcription should happen locally whenever possible.
- Raw audio should never be uploaded unless the selected provider explicitly requires it.
- Transcripts should be preferred over audio for AI requests.

---

# 5. Vision Philosophy

Vision should never run automatically.

The user explicitly controls when screenshots are captured.

Screenshots are only taken through hotkeys or future user-approved workflows.

Automatic periodic screenshots are prohibited.

---

# 6. User Privacy

No telemetry.

No analytics.

No advertisements.

No tracking.

No user accounts.

No mandatory sign-in.

No cloud synchronization by default.

The user owns their data.

---

# 7. Configuration

Configuration should exist in one local configuration file.

The Settings screen edits the same configuration.

Users should never need to manually edit the configuration file, but advanced users may do so.

---

# 8. Hotkeys

Hotkeys are first-class features.

Rules:

- Every important action must be accessible through Ctrl-based shortcuts.
- Hotkeys should be configurable.
- Hotkeys should work globally.
- Hotkeys should never conflict unnecessarily with common Windows shortcuts.

---

# 9. Overlay

The overlay is the application's primary interface.

It should be:

- Minimal
- Fast
- Lightweight
- Always on top (when enabled)
- Click-through when requested
- Easily hidden
- Customizable

The overlay should never become a full desktop application.

---

# 10. Sessions

The application works in sessions.

A session contains:

- Transcript
- Questions
- Responses
- Screenshot history (if any)

Sessions are stored locally.

---

# 11. Error Handling

The application should never crash because:

- One provider failed.
- One API timed out.
- Audio temporarily stopped.
- Vision failed.

Recover gracefully whenever possible.

---

# 12. Logging

Developer logging is important.

User-facing logging should remain minimal.

Developer Mode may expose:

- Transcript
- API latency
- Provider responses
- Request timing
- Errors

---

# 13. Code Quality

The project prioritizes maintainability.

Rules:

- Small modules.
- Strong typing.
- Dependency injection where appropriate.
- No giant files.
- No duplicated logic.
- Interface-first design.
- Self-documenting code.

---

# 14. Feature Philosophy

Every new feature must answer:

Does this make the application:

- Faster?
- Simpler?
- More reliable?

If not, the feature should be reconsidered.

---

# 15. Future Development

Future AI coding sessions should treat this document as the project's constitution.

If implementation decisions are unclear:

Stop.

Ask.

Do not invent behavior that contradicts these principles.