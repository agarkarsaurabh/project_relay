# AUDIO.md

# Audio Engine Design

## Overview

The Audio Engine is the most critical subsystem of Project Relay.

Its responsibility is to continuously listen during an active session, generate low-latency transcripts, intelligently determine when a question is complete, and provide clean text to the AI provider.

The Audio Engine should never know which AI provider is currently selected.

Its only responsibility is converting speech into structured text.

See [TRANSCRIPTION.md](../TRANSCRIPTION.md) for the full transcription engine architecture.

---

# Design Goals

The Audio Engine must be:

- Extremely fast
- Low CPU usage
- Low memory usage
- Modular
- Replaceable
- Reliable

The user should feel like transcription happens instantly.

---

# Responsibilities

The Audio Engine is responsible for:

- Audio Capture
- Voice Activity Detection (VAD)
- Audio Buffering
- Local Speech-to-Text (via TranscriptionEngine)
- Transcript Buffering
- Question Detection
- Transcript Cleanup
- Session Integration

The Audio Engine is NOT responsible for:

- Sending AI requests
- Provider selection
- Prompt generation
- Overlay rendering

---

# Audio Sources

Project Relay should support:

- System Audio
- Microphone
- System + Microphone (Mixed)

Users should be able to choose their preferred source in Settings.

---

# Active Session

Audio capture starts only after the user starts a session.

Audio capture stops immediately when the session ends.

No background listening should occur outside an active session.

---

# Audio Pipeline

```
Audio Source
    │
    ▼
Audio Capture (30ms chunks, 16kHz mono PCM)
    │
    ▼
AudioBuffer (small frames)
    │
    ▼
Voice Activity Detection (built-in Silero VAD)
    │
    ▼
Speech Buffer (accumulated speech)
    │
    ▼
TranscriptionEngine.processAudioChunk()
    │
    ▼
TranscriptBuffer (segment accumulation, cleanup)
    │
    ▼
QuestionDetector (Manual / Automatic / Hybrid)
    │
    ▼
EventBus: QuestionReady
    │
    ▼
PromptEngine → RequestRouter → ProviderManager → Provider
    │
    ▼
Streaming Response → Overlay
```

See [TRANSCRIPTION.md](../TRANSCRIPTION.md) for the TranscriptionEngine interface and sidecar protocol.

---

# Audio Frames

Audio should be processed using very small chunks.

Recommended: 10–30 milliseconds per frame.

Smaller frames improve responsiveness.

---

# Voice Activity Detection (VAD)

The VAD determines:

- Speech Started
- Speech Continuing
- Speech Ended

The VAD should ignore:

- Keyboard noise
- Mouse clicks
- Background fan noise
- Short accidental sounds

**MVP Implementation:** Faster Whisper's built-in VAD filter (uses Silero VAD internally). No additional dependency required.

See [TRANSCRIPTION.md](../TRANSCRIPTION.md) §5 for VAD configuration parameters.

---

# Local Transcription

Default implementation: Faster Whisper (Python sidecar)

Default model: base (accuracy/speed balance)

See [TRANSCRIPTION.md](../TRANSCRIPTION.md) §3 for the engine selection rationale.

Future supported engines:

- whisper.cpp
- Deepgram
- Whisper Live
- Other streaming engines

The transcription engine must be replaceable through the TranscriptionEngine interface.

---

# Transcript Buffer

The transcript buffer continuously stores:

- Current sentence
- Current paragraph
- Current question
- Recent conversation

This buffer is passed to the PromptEngine.

---

# Question Detection

Question Detection determines when buffered transcript should become an AI request.

Project Relay supports three operating modes.

---

## 1. Manual Mode (Default)

Workflow:

User speaks → Transcript updates continuously → User presses Send hotkey → Buffered transcript sent to AI provider.

Characteristics:

- Most reliable
- No accidental requests
- Full user control
- Recommended for interviews

---

## 2. Automatic Mode

Workflow:

User speaks → Question Detector identifies question end → Configured silence threshold reached → Transcript sent automatically.

Characteristics:

- Fully hands-free
- Fastest workflow
- May occasionally send too early depending on speaking style

---

## 3. Hybrid Mode (Recommended)

Workflow:

User speaks → Question Detector determines question is complete → Overlay shows "Ready to Send" → User confirms with Send hotkey → Transcript sent.

Characteristics:

- Combines automatic detection with user confirmation
- Prevents accidental requests
- Minimal interaction
- **Recommended default mode**

---

# Silence Threshold

Users should be able to configure:

- 500 ms
- 750 ms
- 1000 ms
- 1500 ms

Different interview styles require different thresholds.

---

# Transcript Cleanup

Before sending to the AI:

Remove:

- Duplicate words
- Filler words (optional, configurable)
- Long pauses
- Repeated punctuation

Preserve:

- Technical terms
- Variable names
- Code
- Technology names

Cleanup is performed in the TranscriptBuffer, not the transcription engine.

---

# Confidence Score

The transcription engine should expose confidence scores whenever available.

Very low-confidence segments may be highlighted internally for future improvements.

---

# Streaming Transcript

The transcript should update continuously.

The overlay may optionally display:

- Current live transcript

This should be configurable.

---

# Performance Targets

| Metric | Target |
|---|---|
| Initial speech detection | < 100 ms |
| Partial transcript | < 300 ms |
| Question detection | < 500 ms after speech ends |
| Total transcript latency | As low as practical |

---

# Error Recovery

| Failure | Recovery |
|---|---|
| Python sidecar crashes | Restart sidecar. Resume session with warning. |
| Model fails to load | Fall back to smaller model. Notify user. |
| Audio device disconnects | Attempt reconnection (3 attempts). Notify user on failure. |
| Transcription timeout | Process accumulated buffer. Continue. |
| Out of memory | Downgrade model automatically. Notify user. |

The application should never crash due to audio failures.

---

# Future Improvements

Possible future additions:

- Speaker separation
- Noise suppression
- Echo cancellation
- Multi-language support
- Language auto-detection
- Voice commands

These are not required for MVP.

---

# Design Principles

The Audio Engine should remain completely independent from:

- AI providers
- Overlay
- UI
- Vision
- Settings

It should expose only clean events and clean transcript data via the Event Bus.

---

# Summary

The Audio Engine exists for one purpose:

Convert live audio into accurate, low-latency text that is ready for AI processing.

Nothing more.
