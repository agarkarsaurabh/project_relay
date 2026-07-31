# ARCHITECTURE.md

# Project Relay Architecture

## Overview

Project Relay is designed using a modular service-oriented architecture.

Every major capability is isolated into its own service with clearly defined responsibilities.

No service should directly depend on another service's implementation.

Communication happens through an internal Event Bus and typed interfaces.

The architecture should make replacing providers, transcription engines, UI components, or future technologies straightforward.

See [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) for the canonical folder structure.

---

# High Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Electron Main Process                 │
│                                                         │
│  ┌─────────────┐  ┌─────────────┐  ┌────────────────┐  │
│  │ WindowService│  │HotkeyService│  │  ConfigService  │  │
│  └─────────────┘  └─────────────┘  └────────────────┘  │
│  ┌─────────────┐  ┌─────────────┐  ┌────────────────┐  │
│  │SecretService│  │LoggerService│  │ SessionService  │  │
│  └─────────────┘  └─────────────┘  └────────────────┘  │
│  ┌─────────────┐  ┌─────────────┐                      │
│  │AudioService │  │ScreenshotSvc│   ┌────────────────┐ │
│  └─────────────┘  └─────────────┘   │    Event Bus    │ │
│                                      │  (Type-Safe)   │ │
│  ┌────────────────────────────────┐  └────────────────┘ │
│  │         Core Engines           │                     │
│  │  PromptEngine  RequestRouter   │                     │
│  │  TranscriptBuffer  QuestionDet│                     │
│  └────────────────────────────────┘                     │
│  ┌────────────────────────────────┐                     │
│  │       Provider Layer           │                     │
│  │  ProviderManager               │                     │
│  │  OpenAI-Compatible  Gemini     │                     │
│  │  OmniRoute                     │                     │
│  └────────────────────────────────┘                     │
└─────────────────────┬───────────────────────────────────┘
                      │  IPC (contextBridge)
┌─────────────────────┴───────────────────────────────────┐
│                   React Renderer Process                │
│                                                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐              │
│  │ Overlay  │  │ Settings │  │ Welcome  │              │
│  │  UI      │  │   UI     │  │   UI     │              │
│  └──────────┘  └──────────┘  └──────────┘              │
│  ┌──────────┐  ┌──────────┐                             │
│  │Developer │  │  Zustand  │                             │
│  │  Panel   │  │  Stores   │                             │
│  └──────────┘  └──────────┘                             │
└─────────────────────────────────────────────────────────┘
```

---

# Service Dependency Graph

The following diagram shows the dependency and initialization order.
All dependencies flow downward — there are no circular dependencies.

```
ApplicationLifecycleService
  │
  ▼
ServiceContainer
  │
  ┌────────────┼──────────────┐
  ▼            ▼              ▼
LoggerService  ConfigService  SecretService
  │            │              │
  ▼            ▼              ▼
EventBus    DiagnosticsService  WindowService
  │            │
  ▼            ▼
IpcService ◄──┘
  │
  ▼
Zustand Stores (renderer — via IPC)
```

**Initialization groups:**
```
1. core         → LoggerService, ConfigService, SecretService
2. infrastructure → WindowService, DiagnosticsService
3. business     → IpcService
```

**IPC routing (main → renderer):**
```
IpcService
  ├── transcript:updated      → overlay window only
  ├── response:chunk          → overlay window only
  ├── response:complete       → overlay window only
  ├── response:error          → overlay window only
  ├── session:state-changed   → all windows
  ├── provider:state-changed  → main window only
  └── config:changed          → main window only
```

---

# Mermaid Diagrams

## Service Dependency Graph

```mermaid
graph TD
    LC[ApplicationLifecycleService] --> SC[ServiceContainer]
    SC --> LS[LoggerService]
    SC --> CS[ConfigService]
    SC --> SS[SecretService]
    SC --> WS[WindowService]
    SC --> DS[DiagnosticsService]
    SC --> IS[IpcService]
    CS --> LS
    SS --> LS
    WS --> LS
    DS --> LS
    DS --> CS
    IS --> CS
    IS --> SS
    IS --> WS
    IS --> LS

    style LC fill:#4a90d9,color:#fff
    style SC fill:#4a90d9,color:#fff
    style LS fill:#7ed321,color:#fff
    style CS fill:#7ed321,color:#fff
    style SS fill:#7ed321,color:#fff
    style WS fill:#f5a623,color:#fff
    style DS fill:#f5a623,color:#fff
    style IS fill:#bd10e0,color:#fff
```

## Initialization Lifecycle

```mermaid
graph LR
    subgraph "1. Core"
        A1[LoggerService] --> A2[ConfigService]
        A2 --> A3[SecretService]
    end
    subgraph "2. Infrastructure"
        B1[WindowService]
        B2[DiagnosticsService]
    end
    subgraph "3. Business"
        C1[IpcService]
    end
    A3 --> B1
    A3 --> B2
    B1 --> C1
    B2 --> C1

    style A1 fill:#7ed321,color:#000
    style A2 fill:#7ed321,color:#000
    style A3 fill:#7ed321,color:#000
    style B1 fill:#f5a623,color:#000
    style B2 fill:#f5a623,color:#000
    style C1 fill:#bd10e0,color:#fff
```

## Shutdown Lifecycle

```mermaid
graph LR
    subgraph "Business (stop first)"
        C1[IpcService]
    end
    subgraph "Infrastructure"
        B1[DiagnosticsService]
        B2[WindowService]
    end
    subgraph "Core (stop last)"
        A1[SecretService]
        A2[ConfigService]
        A3[LoggerService]
    end
    C1 --> B1
    C1 --> B2
    B1 --> A1
    B2 --> A2
    A1 --> A3

    style C1 fill:#bd10e0,color:#fff
    style B1 fill:#f5a623,color:#000
    style B2 fill:#f5a623,color:#000
    style A1 fill:#7ed321,color:#000
    style A2 fill:#7ed321,color:#000
    style A3 fill:#7ed321,color:#000
```

## IPC Communication Flow

```mermaid
sequenceDiagram
    participant R as Renderer (React)
    participant P as Preload (contextBridge)
    participant M as Main (IpcService)
    participant S as Service

    R->>P: relay.config.get()
    P->>M: ipcRenderer.invoke('config:get')
    M->>S: ConfigService.getConfig()
    S-->>M: config
    M-->>P: { success: true, data: config }
    P-->>R: config

    Note over M,R: Main → Renderer Events
    M->>P: webContents.send('response:chunk', chunk)
    P->>R: window.addEventListener('response:chunk')
```

## Audio Pipeline

```mermaid
graph LR
    A[Audio Capture] --> B[VAD Processing]
    B --> C[Transcription Engine]
    C --> D[Transcript Buffer]
    D --> E[Question Detection]
    E --> F[Prompt Engine]
    F --> G[Request Router]
    G --> H[Provider Manager]
    H --> I[Streaming Response]
    I --> J[Overlay Display]

    style A fill:#4a90d9,color:#fff
    style C fill:#7ed321,color:#000
    style F fill:#bd10e0,color:#fff
    style H fill:#f5a623,color:#000
    style J fill:#d0021b,color:#fff
```

## Provider Flow

```mermaid
graph TD
    PR[Provider Request] --> RRouter[Request Router]
    RRouter --> PManager[Provider Manager]
    PManager --> OC[OpenAI Compatible]
    PManager --> GEM[Gemini]
    PManager --> OR[OmniRoute]
    OC --> SR[Streaming Response]
    GEM --> SR
    OR --> SR
    SR --> EB[Event Bus]
    EB --> OVR[Overlay]

    style PR fill:#4a90d9,color:#fff
    style RRouter fill:#bd10e0,color:#fff
    style PManager fill:#f5a623,color:#000
    style SR fill:#7ed321,color:#000
    style EB fill:#d0021b,color:#fff
```

## Prompt Composition Flow

```mermaid
graph TD
    SYS[System Prompt] --> COMP[Composed Prompt]
    ROLE[Role Prompt] --> COMP
    DOM[Domain Prompt] --> COMP
    SPEC[Specialization Prompt] --> COMP
    CTX[Session Context] --> COMP
    COMP --> REQ[Provider Request]

    style SYS fill:#4a90d9,color:#fff
    style ROLE fill:#7ed321,color:#000
    style DOM fill:#f5a623,color:#000
    style SPEC fill:#bd10e0,color:#fff
    style CTX fill:#d0021b,color:#fff
    style COMP fill:#50e3c2,color:#000
```

---

# Process Model

## Main Process

All business logic runs in the Electron main process:

- Services (Audio, Config, Hotkey, Session, Screenshot, Window, Logger, Secret)
- Engines (Prompt, TranscriptBuffer, QuestionDetector)
- Providers (ProviderManager, individual provider implementations)
- Event Bus

**Why main process for all logic:**
- Direct access to native APIs (global shortcuts, file system, windows)
- No context-switching overhead between processes
- Simpler architecture (renderer is purely UI)
- Better security (renderer has zero privileged access)

## Renderer Process

The renderer process contains only:

- React components (UI rendering)
- Zustand stores (UI state)
- Hooks (UI logic)
- IPC client (communication bridge)

The renderer **never** accesses:

- File system
- Global shortcuts
- Native APIs
- Provider connections
- Audio capture
- Screenshots

---

# Core Services

## WindowService

Responsible for:

- Creating windows (main, overlay, settings)
- Overlay lifecycle (show/hide/restore)
- Transparency
- Always-on-top behavior
- Window visibility management
- Startup initialization

The WindowService should never contain business logic.

See [SECURITY.md](SECURITY.md) for Electron security configuration.

---

## HotkeyService

Responsible for:

- Registering global shortcuts
- Listening for shortcuts
- Triggering actions through Event Bus
- Preventing duplicate registrations
- User-customizable shortcuts

All hotkeys are configurable through Settings.

See [docs/HOTKEYS.md](../development/HOTKEYS.md) for the full hotkey specification.

---

## ConfigService

Single source of truth for configuration.

Responsible for:

- Loading configuration
- Saving configuration
- Validation (zod schemas)
- Version migration
- Defaults

Configuration is cached in memory after loading.

**ConfigService is the only module allowed to read or write config.json.**

See [docs/SETTINGS.md](../development/SETTINGS.md) for the full configuration specification.

---

## SecretService

Responsible for:

- Storing API keys in Windows Credential Manager
- Retrieving API keys
- Migrating legacy secrets from config.json
- Zeroing secrets from memory on dispose

**API keys NEVER touch config.json.**

See [SECURITY.md](SECURITY.md) for the full secret management specification.

---

## AudioService

Responsible for:

- Audio capture (microphone, system audio, mixed)
- Feeding audio to TranscriptionEngine
- Audio device management
- Error recovery

The AudioService never knows which AI provider is being used.

---

## ScreenshotService

Responsible for:

- Manual screenshot capture (user-initiated only)
- Image validation (dimensions, size, format)
- Temporary image storage
- Cleanup after use

Screenshots are captured ONLY through explicit user hotkey.

---

## SessionService

Responsible for:

- Session lifecycle (start, stop, clear)
- Transcript history
- Request history
- Response history
- Timing information
- Session persistence (local storage)
- Session export (Markdown, JSON)

See [docs/DECISIONS.md](DECISIONS.md) Decision 008 for session design.

---

# Core Engines

## PromptEngine

Responsible for:

- Constructing every prompt sent to an AI provider
- Hierarchical composition (System → Role → Domain → Specialization)
- Loading Markdown prompt templates
- Context window management
- Vision prompt attachment
- Provider-specific optimizations

**No other module generates prompts.**

See [docs/PROMPTS.md](PROMPTS.md) for the full prompt engine specification.

---

## RequestRouter

Responsible for:

- Selecting the appropriate model for each request
- Routing text-only requests to the text model
- Routing vision requests to the vision model
- Routing future tool-calling requests to capable models
- Delegating to ProviderManager

The RequestRouter decides WHICH model. The ProviderManager sends the request.

```
PromptEngine output
        │
        ▼
RequestRouter.selectModel(request)
        │
        ▼
ProviderManager.sendRequest(model, prompt)
        │
        ▼
Provider.streamRequest(...)
```

---

## TranscriptBuffer

Responsible for:

- Accumulating transcript segments
- Managing current sentence, paragraph, question
- Recent conversation context
- Transcript cleanup (duplicate words, filler words)

The buffer is the bridge between audio transcription and prompt generation.

---

## QuestionDetector

Responsible for:

- Determining when a question is complete
- Supporting Manual, Automatic, and Hybrid modes
- Managing silence threshold
- Emitting QuestionReady events

See [docs/AUDIO.md](../development/AUDIO.md) for the full question detection specification.

---

# Event Bus

## Purpose

The Event Bus decouples all services. No service imports another service directly.

## Implementation

Typed publish/subscribe system in `src/main/events/`.

```typescript
// Event types defined in src/main/events/event-types.ts
interface AppEvents {
  'session:started': { sessionId: string };
  'session:stopped': { sessionId: string };
  'transcript:updated': { text: string; isPartial: boolean };
  'question:ready': { transcript: string; hasScreenshot: boolean };
  'response:chunk': { content: string; isDone: boolean };
  'response:complete': { usage: TokenUsage };
  'response:error': { code: string; message: string };
  'provider:connected': { provider: string };
  'provider:disconnected': { provider: string };
  'config:changed': { section: string };
  'overlay:hidden': Record<string, never>;
  'overlay:shown': Record<string, never>;
}
```

## Rules

- Services emit events; they do not call other services.
- Services subscribe to events; they do not import other services.
- Events carry data, not references.
- Event handlers should be fast and non-blocking.

---

# Provider Layer

## Provider Interface

Every provider implements the same interface:

```typescript
interface Provider {
  readonly name: string;
  readonly capabilities: ProviderCapabilities;

  initialize(config: ProviderConfig): Promise<void>;
  validateConfiguration(): Promise<boolean>;
  listModels(): Promise<ModelInfo[]>;
  streamRequest(request: ProviderRequest): AsyncGenerator<ProviderChunk>;
  cancelRequest(requestId: string): Promise<void>;
  dispose(): Promise<void>;
}

interface ProviderCapabilities {
  streaming: boolean;
  vision: boolean;
  tools: boolean;
  audio: boolean;
  reasoning: boolean;
  jsonOutput: boolean;
}
```

## ProviderManager

The ProviderManager:

- Loads the selected provider
- Validates configuration
- Creates provider instances
- Manages provider lifecycle
- Exposes capabilities for RequestRouter

Business logic communicates only with ProviderManager, never individual providers.

See [docs/PROVIDERS.md](../development/PROVIDERS.md) for the full provider specification.

---

# Dependency Rules

## Allowed

```
UI (renderer) → IPC Client → Main Process Services
Services → Event Bus
Services → Interfaces
Engines → Interfaces
ProviderManager → Provider implementations
```

## Forbidden

```
Provider → UI
Overlay → Provider
Audio → Provider
Services → Renderer
Renderer → Services (direct)
Main Process → Renderer (direct, except via IPC)
```

## Circular Dependencies

Circular dependencies are forbidden. Use the Event Bus for bidirectional communication.

---

# Request Flow (Complete)

```
User speaks
    │
    ▼
AudioService (capture audio chunks)
    │
    ▼
TranscriptionEngine (faster-whisper sidecar)
    │
    ▼
TranscriptBuffer (accumulate segments)
    │
    ▼
QuestionDetector (determine when question is complete)
    │
    ▼
EventBus: QuestionReady
    │
    ▼
PromptEngine.buildPrompt(transcript, profile, vision)
    │
    ▼
RequestRouter.selectModel(request)
    │
    ▼
ProviderManager.streamRequest(model, prompt)
    │
    ▼
Provider.streamRequest()
    │
    ▼
EventBus: ResponseChunk (per token)
    │
    ▼
Renderer receives via IPC → Overlay renders Markdown
```

---

# Vision Flow

```
User presses Ctrl+S
    │
    ▼
HotkeyService → EventBus: ScreenshotRequested
    │
    ▼
ScreenshotService.capture()
    │
    ▼
Image validation (dimensions, size, format)
    │
    ▼
Screenshot attached to next request
    │
    ▼
PromptEngine includes vision context
    │
    ▼
RequestRouter selects vision model
    │
    ▼
ProviderManager streams response
    │
    ▼
Overlay renders
```

---

# IPC Design

## Principles

- IPC is the ONLY communication between main and renderer.
- All IPC channels are defined in `src/shared/constants/ipc-channels.ts`.
- All IPC types are defined in `src/shared/types/ipc.types.ts`.
- The preload script exposes a minimal, validated API surface.
- IPC handlers validate all input before processing.

See [SECURITY.md](SECURITY.md) Section 3 for the preload API specification.

---

# Error Handling

Each service handles its own failures:

| Failure | Recovery |
|---|---|
| Audio device disconnect | Reconnect (3 attempts), then notify user |
| Transcription engine crash | Restart sidecar, resume session with warning |
| Provider authentication error | Notify user, open settings |
| Provider timeout | Retry with backoff, then notify user |
| Provider stream interrupted | Gracefully end stream, show partial response |
| Configuration corruption | Load defaults, notify user |
| Hotkey registration failure | Fall back to default combination, notify user |

**No failure should terminate the application unless absolutely necessary.**

---

# Scalability

Future additions require minimal architectural changes:

| Addition | Required Change |
|---|---|
| New AI provider | Implement Provider interface, register in ProviderManager |
| New transcription engine | Implement TranscriptionEngine interface, register in AudioService |
| New hotkey | Add to HotkeyService configuration |
| New prompt profile | Add Markdown file to `prompts/` hierarchy |
| Plugin system | Define Plugin interface, add plugin loader to main process |
| Multi-window | Parameterize WindowService to manage multiple windows |

The architecture already supports these through modular design and interface-based communication.
