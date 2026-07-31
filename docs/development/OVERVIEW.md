# OVERVIEW.md

# Project Relay

## Overview

Project Relay is a lightweight, Windows-first desktop AI assistant focused on delivering extremely fast contextual assistance through local processing, modular AI providers, and an unobtrusive desktop overlay.

Unlike traditional chatbot applications, Project Relay is designed to stay out of the user's way.

The application listens only during an active session, transcribes audio locally using Faster Whisper, optionally analyzes user-selected screenshots, and generates concise contextual responses using the user's preferred AI provider.

Project Relay is built around speed, reliability, privacy, and modularity.

---

# Philosophy

Project Relay follows one simple philosophy:

> The application should feel invisible until the user needs it.

Users should never fight the interface.

The software should minimize interaction while maximizing usefulness.

Every feature should reduce friction rather than introduce it.

---

# Goals

The primary goals of the project are:

- Extremely fast response times
- Local-first processing whenever practical
- Minimal desktop footprint
- Provider independence
- Reliable desktop experience
- Professional software architecture
- Easy extensibility
- Low resource consumption

---

# Non Goals

Project Relay is NOT intended to become:

- A chatbot application
- A productivity suite
- A note taking application
- A cloud platform
- A social platform
- A subscription service
- A web application

The project intentionally focuses on doing one thing exceptionally well.

---

# Core Features

## Local Audio Transcription

Capture audio from supported sources (microphone, system audio, mixed).

Transcribe locally using Faster Whisper (Python sidecar).

Generate transcripts continuously during active sessions.

See [TRANSCRIPTION.md](../architecture/TRANSCRIPTION.md) for the full transcription architecture.

---

## AI Provider Routing

The application must support multiple providers through a common interface.

Examples include:

- OmniRoute
- Google Gemini
- OpenAI Compatible APIs
- OpenRouter
- NVIDIA NIM
- Groq
- Anthropic
- LM Studio
- Ollama

Providers should be interchangeable without changing application behavior.

See [docs/PROVIDERS.md](PROVIDERS.md) for the provider architecture.

---

## Streaming Responses

Responses should stream as they are generated.

Users should never wait for an entire response before seeing output.

---

## Manual Vision

Users may capture screenshots using configurable hotkeys.

Captured screenshots become additional context for the AI request.

Vision is always initiated by the user.

Automatic screenshot capture is intentionally excluded.

---

## Overlay

The overlay is the primary interface.

It should be:

- Lightweight
- Minimal
- Fast
- Non distracting
- Configurable
- Easy to hide
- Easy to restore

See [docs/OVERLAY.md](OVERLAY.md) for the full overlay specification.

---

## Global Hotkeys

Every important workflow should be accessible through configurable Ctrl-based shortcuts.

Mouse interaction should be optional.

See [docs/HOTKEYS.md](HOTKEYS.md) for the default hotkey assignments.

---

## Settings

All configuration should be manageable through a simple settings interface.

Advanced users may also edit the local configuration file directly.

API keys are stored securely in Windows Credential Manager (never in config.json).

See [docs/SETTINGS.md](SETTINGS.md) for the settings system.
See [SECURITY.md](../architecture/SECURITY.md) for the security architecture.

---

# Design Principles

Project Relay values:

- Simplicity over complexity
- Performance over unnecessary features
- Modularity over shortcuts
- Interfaces over implementations
- Streaming over blocking
- Local processing over unnecessary cloud dependency

---

# Intended Workflow

A typical session should look like:

1. Launch Relay.
2. Select or confirm the configured AI provider.
3. Start a session.
4. Local transcription begins (Faster Whisper).
5. Transcript is continuously updated.
6. The user may choose:
    - Automatic mode
    - Manual send mode
    - Hybrid mode (default)
7. The AI request is sent through the Request Router → Provider Manager.
8. The response streams immediately into the overlay.
9. If visual context is required, the user captures a screenshot using a hotkey.
10. The screenshot is attached to the next request.
11. The session ends when the user chooses.

---

# Future Expansion

The architecture intentionally supports future capabilities without redesign.

Possible future additions include:

- Additional providers
- Better transcription engines
- OCR enhancements
- Conversation memory
- Plugin system
- Multiple prompt profiles
- Team configuration export
- Session replay
- Voice commands

These features should remain optional and must never compromise the simplicity of the core experience.

---

# Success Criteria

Project Relay succeeds if users forget the application is running.

It should consume minimal resources, remain responsive, and provide useful answers with as little interaction as possible.

The best interface is the one the user rarely notices.
