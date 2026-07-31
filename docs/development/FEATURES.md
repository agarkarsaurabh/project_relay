# FEATURES.md

# Project Relay Feature Specification

This document defines every feature supported by Project Relay.

Features are grouped by release phase.

Only features marked as MVP should be implemented before v1.

See [PROJECT_STRUCTURE.md](../PROJECT_STRUCTURE.md) for the canonical folder structure.
See [ROADMAP.md](../ROADMAP.md) for the development timeline.

---

# MVP Features (Version 1.0)

## 1. Local Audio Transcription

Status: Planned

Description:

Continuously transcribe audio during an active session using a local transcription engine (Faster Whisper via Python sidecar).

Requirements:

- Low latency
- Continuous transcription
- Transcript buffering
- Configurable transcription model (tiny, base, small, medium, large-v3)
- Pause/Resume support

See [TRANSCRIPTION.md](../TRANSCRIPTION.md) for the full transcription architecture.

---

## 2. Question Detection

Status: Planned

The application should determine when a user question is complete.

Supported Modes:

- Manual (user presses Send hotkey)
- Automatic (silence threshold triggers send)
- Hybrid (question detector identifies completion, user confirms — **default**)

Automatic and Hybrid modes use configurable silence detection (500ms, 750ms, 1000ms, 1500ms).

Hybrid mode is the recommended default for most users.

See [AUDIO.md](AUDIO.md) for the full question detection specification.

---

## 3. AI Response Streaming

Status: Planned

Responses should stream immediately.

The overlay should update token-by-token.

Never wait for a complete response.

---

## 4. Provider Selection

Status: Planned

Supported Providers (MVP):

- OmniRoute
- Gemini
- OpenAI Compatible

Future providers:

- NVIDIA NIM
- OpenRouter
- Groq
- Anthropic
- Ollama
- LM Studio
- Azure OpenAI
- Azure AI Foundry

See [PROVIDERS.md](PROVIDERS.md) for the provider architecture.

---

## 5. Prompt Profiles

Status: Planned

The Prompt Engine uses hierarchical composition:

```
System (always included)
+ Role (interview / assistant / coding)
+ Domain (data-engineering / backend / frontend / devops / ai-ml)
+ Specialization (azure / databricks / pyspark / sql / llm / rag / langchain / azure-openai)
```

Built-in prompt templates:

- System prompt (base)
- Roles: Interview, Assistant, Coding
- Domains: Data Engineering, Backend, Frontend, DevOps, AI/ML
- Specializations: Azure, Databricks, PySpark, SQL, LLM, RAG, LangChain, Azure OpenAI

Users may create additional custom profiles.

See [PROMPTS.md](PROMPTS.md) for the full prompt engine specification.

---

## 6. Manual Screenshot Capture

Status: Planned

Screenshots are captured only when the user requests (Ctrl+S).

Captured screenshots are attached to the next AI request.

Automatic screenshot capture is not supported.

Image validation: max 4096×4096, max 10MB.

---

## 7. Overlay

Status: Planned

Capabilities:

- Markdown rendering
- Streaming updates
- Adjustable opacity
- Adjustable font size
- Draggable
- Resizable
- Click-through mode
- Always-on-top
- Themes: Dark (default), Light, AMOLED

State persists across restarts (position, size, opacity, theme).

See [OVERLAY.md](OVERLAY.md) for the full overlay specification.

---

## 8. Global Hotkeys

Status: Planned

Every workflow should be executable using configurable Ctrl-based shortcuts.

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

See [HOTKEYS.md](HOTKEYS.md) for the full hotkey specification.

---

## 9. Settings

Status: Planned

Settings should allow configuration of:

- Provider (selection, endpoint, API key, model)
- Audio (source, transcription model, VAD sensitivity, silence threshold)
- Overlay (opacity, font size, theme, position, size)
- Hotkeys (all shortcuts configurable)
- Prompt Profiles (select default, manage custom)
- General (theme, launch on startup, developer mode)
- Sessions (storage location, history limits)

API keys are stored in Windows Credential Manager, not in config.json.

See [SETTINGS.md](SETTINGS.md) for the full settings specification.
See [SECURITY.md](../SECURITY.md) for secret management.

---

## 10. Session Management

Status: Planned

Each session stores:

- Transcript
- Questions
- Responses
- Timing
- Screenshot references

Sessions remain local.

---

## 11. Developer Mode

Status: Planned

Displays:

- Live transcript
- Provider
- Model
- Request payload
- Response stream
- Token latency
- Errors

Hidden from normal users. Toggled with Ctrl+D.

---

# Version 1.1

## Multi Provider Fallback

If Provider A fails, automatically retry using Provider B.

## Smart Prompt Routing

Profile-based automatic prompt selection.

## Session Export

Export sessions as Markdown or JSON.

## Theme Customization

Support: Light, Dark, AMOLED.

---

# Version 1.2

## OCR Support

Extract text from screenshots.

## Multiple Overlay Layouts

Compact, Expanded, Minimal.

## Advanced Audio Settings

Microphone selection, system audio selection, VAD tuning, noise suppression.

---

# Version 2

Possible future ideas:

- Memory
- Plugin SDK
- Local LLM support
- Voice commands
- Prompt marketplace
- Workspace profiles
- Multi-monitor optimization

These features are intentionally postponed.

---

# Explicitly Out of Scope

The following will NOT be implemented:

- Cloud accounts
- User login
- Subscription system
- Telemetry
- Analytics
- Advertisements
- Automatic screenshot capture
- Automatic cloud sync
- Mandatory internet connection
- Browser version

---

# Success Criteria

The MVP is considered complete when a user can:

1. Launch Relay.
2. Configure a provider.
3. Start a session.
4. Speak naturally.
5. Receive streamed AI responses.
6. Attach screenshots manually.
7. Hide/show the overlay instantly.
8. Complete an entire session without touching the mouse unless desired.
