# TRANSCRIPTION.md

# Transcription Architecture

> This document defines the transcription subsystem for Project Relay.
>
> It supersedes any previous transcription decisions in other documents.

---

# 1. Overview

The transcription engine converts live audio into accurate text during active sessions.

Transcription is the most performance-critical subsystem. It must be:

- Fast (low latency from speech to text)
- Accurate (technical terms, code, variable names)
- Local-first (no cloud dependency)
- Replaceable (engine-agnostic architecture)
- Memory-efficient (must coexist with Electron and React)

---

# 2. Engine Evaluation

## 2.1 Option A — Faster Whisper (Python)

**What:** Python implementation of OpenAI's Whisper using CTranslate2 for optimized inference.

| Aspect | Detail |
|---|---|
| Accuracy | Excellent — best available for open-source STT |
| Speed | 4-8x realtime on CPU (tiny), 2-4x realtime (base) |
| Models | tiny (75MB), base (150MB), small (500MB), medium (1.5GB), large-v3 (3GB) |
| Dependencies | Python 3.10+, CTranslate2, torch (CPU) |
| Windows Support | Excellent via pip |
| Streaming | Partial — supports chunked inference |
| Language Detection | Built-in |
| Timestamps | Word-level and segment-level |

**Pros:**
- Highest accuracy for technical content
- Best speed-to-accuracy ratio
- Active community and maintenance
- Supports VAD integration natively

**Cons:**
- Requires Python runtime bundled with app (~50-100MB)
- Total installer size increase: 300-500MB
- Python process management (sidecar pattern)
- Potential DLL conflicts on some Windows configurations
- torch dependency adds ~200MB even for CPU-only

## 2.2 Option B — whisper.cpp (Native)

**What:** C/C++ port of Whisper using GGML tensor library.

| Aspect | Detail |
|---|---|
| Accuracy | Very good — near Python parity for base/small models |
| Speed | 3-6x realtime on CPU |
| Models | Same GGML-format models, slightly smaller |
| Dependencies | None (statically linked) |
| Windows Support | Excellent via prebuilt binaries or vcpkg |
| Streaming | Yes — real-time streaming mode |
| Language Detection | Built-in |
| Timestamps | Segment-level |

**Pros:**
- No Python dependency
- Smaller binary (~10-20MB for the binary itself)
- Real-time streaming mode designed for live transcription
- No DLL or runtime conflicts
- Lowest memory overhead

**Cons:**
- Requires native module compilation (node-gyp or prebuilt)
- Slightly lower accuracy than Python for complex audio
- Less flexible than Python for future customization
- Node.js bindings (node-whisper.cpp) less mature

## 2.3 Option C — @xenova/transformers (JS/WASM)

**What:** JavaScript port of Whisper running via ONNX Runtime WebAssembly.

| Aspect | Detail |
|---|---|
| Accuracy | Good — comparable to whisper base model |
| Speed | 1-2x realtime on CPU (slower) |
| Models | Same ONNX models, downloaded on first use |
| Dependencies | None (pure JS + WASM) |
| Windows Support | Perfect (no native modules) |
| Streaming | Limited — chunked but not real-time optimized |
| Language Detection | Built-in |
| Timestamps | Segment-level |

**Pros:**
- Zero native dependencies
- Simplest integration with Electron/Node.js
- No Python runtime needed
- No compilation required
- Smallest installer footprint

**Cons:**
- Slowest inference speed
- WASM memory limitations for large models
- Less mature ecosystem
- May struggle with real-time streaming for long audio
- ONNX model download on first use (requires internet once)

## 2.4 Option D — Cloud API (OpenAI Whisper API)

**What:** Cloud-hosted Whisper via OpenAI API.

| Aspect | Detail |
|---|---|
| Accuracy | Excellent |
| Speed | Fast (server-side processing) |
| Dependencies | API key, internet connection |
| Cost | $0.006/minute |
| Privacy | Audio sent to OpenAI servers |

**Pros:**
- Zero local resource usage
- Highest quality

**Cons:**
- Violates "local first" principle
- Requires internet connection
- Costs money per minute
- Audio uploaded to cloud (privacy concern)
- Not suitable as primary engine

---

# 3. MVP Decision

## Selected Engine: Faster Whisper (Python sidecar)

**Why:**

1. **Accuracy is paramount.** Interview scenarios involve technical terms ("Kubernetes," "Databricks," "PySpark," "CTE," "window functions"). A wrong transcription changes the meaning of the question. Faster Whisper's accuracy advantage is worth the complexity cost.

2. **The Python sidecar pattern is proven.** Electron apps routinely bundle Python sidecars (e.g., machine learning tools, data pipelines). The pattern is:
   - Main process spawns Python process on session start
   - Python process loads Whisper model into memory
   - Audio chunks are sent via stdin or local socket
   - Transcripts come back via stdout or local socket
   - Python process is terminated on session end

3. **The installer size trade-off is acceptable.** Windows users expect desktop applications to be 200-500MB. This is not a mobile app or browser extension.

4. **Future-proof.** Python ecosystem allows easy swapping of transcription engines, adding noise suppression, speaker diarization, etc.

## Fallback Strategy

If Python sidecar causes issues during implementation:

- **Primary fallback:** whisper.cpp with prebuilt binaries
- **Secondary fallback:** @xenova/transformers for a pure-JS solution

---

# 4. Transcription Architecture

## 4.1 Engine-Agnostic Interface

The application must not depend on any specific transcription engine. The interface:

```typescript
interface TranscriptionEngine {
  /** Initialize the engine with configuration */
  initialize(config: TranscriptionConfig): Promise<void>;

  /** Start a transcription session */
  startSession(): Promise<void>;

  /** Process an audio chunk and return partial transcript */
  processAudioChunk(chunk: AudioChunk): Promise<TranscriptSegment>;

  /** Finalize current transcription segment */
  finalizeSegment(): Promise<TranscriptSegment>;

  /** Stop the current session */
  stopSession(): Promise<void>;

  /** Release all resources */
  dispose(): Promise<void>;

  /** Engine capabilities */
  readonly capabilities: TranscriptionCapabilities;
}

interface TranscriptionCapabilities {
  streaming: boolean;
  wordTimestamps: boolean;
  languageDetection: boolean;
  maxLanguages: number;
}

interface TranscriptionConfig {
  engine: 'faster-whisper' | 'whisper-cpp' | 'xenova-transformers';
  model: 'tiny' | 'base' | 'small' | 'medium' | 'large-v3';
  language: string;          // ISO 639-1 code, 'auto' for detection
  device: 'cpu' | 'cuda';   // GPU support for future use
  beamSize: number;
  vadFilter: boolean;
}
```

## 4.2 Audio Pipeline (Updated)

```
Audio Source
    │
    ▼
AudioService (audio capture)
    │
    ▼
VoiceActivityDetector (speech detection)
    │
    ▼
AudioBuffer (speech accumulation)
    │
    ▼
TranscriptionEngine.processAudioChunk()
    │
    ▼
TranscriptBuffer (segment accumulation)
    │
    ▼
QuestionDetector (end-of-question detection)
    │
    ▼
EventBus: TranscriptUpdated / QuestionReady
    │
    ▼
PromptEngine → RequestRouter → ProviderManager → Provider
```

## 4.3 Audio Chunks

Audio is processed in small chunks:

| Parameter | Value | Rationale |
|---|---|---|
| Sample rate | 16kHz | Whisper native sample rate. No resampling needed. |
| Channels | 1 (mono) | Whisper expects mono. Mix stereo sources. |
| Bit depth | 16-bit PCM | Standard for speech processing. |
| Chunk duration | 30ms | Balances latency and processing overhead. |
| Buffer flush | On VAD silence | Send accumulated speech on silence detection. |

## 4.4 Python Sidecar Communication

```
┌─────────────────┐    stdin/stdout     ┌──────────────────┐
│  Electron Main  │ ◄══════════════════ │  Python Sidecar  │
│  Process        │  JSON messages      │  (faster-whisper)│
└─────────────────┘                     └──────────────────┘
```

**Message protocol (stdin → Python):**

```json
{"type": "initialize", "model": "base", "language": "en", "device": "cpu"}
{"type": "audio_chunk", "data": "<base64-encoded PCM>", "timestamp": 1234567890}
{"type": "finalize"}
{"type": "shutdown"}
```

**Message protocol (stdout → Electron):**

```json
{"type": "ready"}
{"type": "transcript", "text": "...", "segments": [...], "is_partial": true}
{"type": "error", "code": "MODEL_LOAD_FAILED", "message": "..."}
{"type": "shutdown_complete"}
```

## 4.5 Sidecar Lifecycle

1. **Application start:** Python process NOT started. No memory usage.
2. **Session start:** Spawn Python process. Load model (~2-5 seconds). Emit `TranscriptionReady`.
3. **During session:** Stream audio chunks. Receive transcript segments.
4. **Session end:** Send shutdown. Wait for graceful exit (2s timeout). Force kill if needed.
5. **Application exit:** Ensure sidecar is terminated.

## 4.6 Model Selection

| Model | Size | Speed (CPU) | Accuracy | Memory | Recommended For |
|---|---|---|---|---|---|
| tiny | 75MB | 8x realtime | Good | ~300MB | Low-spec machines, fast response |
| base | 150MB | 5x realtime | Very good | ~500MB | **Default for MVP** |
| small | 500MB | 3x realtime | Excellent | ~1GB | High accuracy needs |
| medium | 1.5GB | 1.5x realtime | Near-perfect | ~2GB | Power users |
| large-v3 | 3GB | 0.8x realtime | Best available | ~4GB | Maximum accuracy (future) |

**MVP default:** `base` model. Provides excellent accuracy for interview scenarios at acceptable speed and memory.

---

# 5. Voice Activity Detection

## 5.1 VAD Strategy

The VAD determines when speech starts and ends. This is critical for:

- Reducing transcription workload (don't transcribe silence)
- Detecting end-of-question (silence threshold)
- Conserving CPU and memory

## 5.2 VAD Implementation

**MVP:** Use Faster Whisper's built-in VAD filter (`vad_filter=True`).

The built-in VAD uses Silero VAD internally and requires no additional dependencies.

**Future:** Allow custom VAD configuration (threshold, min speech duration, min silence duration).

## 5.3 VAD Parameters

| Parameter | Default | Range | Description |
|---|---|---|---|
| Threshold | 0.5 | 0.0 - 1.0 | Speech probability threshold |
| Min speech duration | 250ms | 100-1000ms | Minimum duration to consider as speech |
| Min silence duration | Configurable | 500-1500ms | Silence before speech is considered ended |
| Speech pad | 30ms | 0-100ms | Padding before/after speech segments |

---

# 6. Question Detection

See [AUDIO.md](../development/AUDIO.md) for the full question detection specification. The transcription architecture supports all three modes:

- **Manual:** User presses Send. Transcript buffer is forwarded as-is.
- **Automatic:** Silence threshold triggers automatic send.
- **Hybrid (Recommended):** Question detector identifies completion, shows "Ready to Send," user confirms with Send hotkey.

---

# 7. Transcript Cleanup

Before sending transcript to Prompt Engine:

1. **Remove duplicate consecutive words** ("the the" → "the")
2. **Normalize whitespace** (multiple spaces → single space)
3. **Preserve technical content** (variable names, code, technology names)
4. **Optional filler word removal** ("um," "uh," "like," "you know") — configurable

Cleanup is performed in the TranscriptBuffer, not in the transcription engine. The engine returns raw output.

---

# 8. Error Recovery

| Error | Recovery |
|---|---|
| Python sidecar crashes | Restart sidecar. Resume session with warning. |
| Model fails to load | Fall back to smaller model. Notify user. |
| Audio device disconnects | Attempt reconnection (3 attempts). Notify user on failure. |
| Transcription timeout | Process accumulated buffer. Continue. |
| Out of memory | Downgrade model automatically. Notify user. |
| Sidecar won't start | Notify user. Offer manual restart. Session paused. |

The application should never crash due to transcription failures.

---

# 9. Performance Targets

| Metric | Target | Notes |
|---|---|---|
| Model load time | <5s (base model) | One-time per session |
| Speech-to-partial-text | <300ms | From end of speech chunk to transcript |
| Speech-to-final-text | <500ms | From silence detection to finalized transcript |
| Memory (idle) | 0 MB | Sidecar not running |
| Memory (active, base) | ~500MB | Sidecar + model loaded |
| CPU (transcribing) | <30% | On modern 4+ core CPU |
| CPU (idle during speech) | <5% | VAD only |

---

# 10. Future Transcription Providers

Adding a new transcription engine requires:

1. Implementing `TranscriptionEngine` interface
2. Creating a new engine file in `src/main/engines/`
3. Registering in `TranscriptionManager`
4. Adding configuration options

No application logic should change. The engine is selected through configuration.

**Candidate future engines:**

- whisper.cpp (native, no Python)
- Deepgram (cloud, streaming-first)
- Whisper Live (real-time streaming)
- Azure Speech Services (cloud, enterprise)

---

# 11. Decisions Log

| Decision | Choice | Rationale |
|---|---|---|
| Engine for MVP | Faster Whisper (Python sidecar) | Best accuracy for technical content |
| Default model | base | Accuracy/speed balance |
| Audio format | 16kHz mono 16-bit PCM | Whisper native format |
| VAD | Faster Whisper built-in (Silero) | No additional dependency |
| Communication | stdin/stdout JSON | Simple, debuggable, no network ports |
| Sidecar lifecycle | On-demand (session start) | Zero idle resource usage |
