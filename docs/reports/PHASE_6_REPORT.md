# Phase 6 — Overlay, Hotkeys & User Interaction Layer

> Date: 2026-07-26
>
> Phase 6 delivered the first complete user-facing experience: transparent overlay, global hotkey system, streaming response UI, and the end-to-end vertical slice from hotkey → audio → prompt → provider → overlay.

---

## Executive Summary

Phase 6 builds the presentation layer that users interact with daily. The overlay remains a **thin presentation shell** — all business logic stays in main-process services. The overlay state machine enforces valid transitions, global hotkeys provide configurable keyboard shortcuts, and streaming text renders token-by-token.

**Key principle preserved:** Overlay depends only on public interfaces. No architecture violations.

---

## What Was Built

### 1. Overlay State Machine

**File:** `src/main/overlay/overlay-state-machine.ts`

Finite state machine with 7 states and enforced transitions:

```
hidden → listening → transcribing → thinking → streaming → completed → hidden
                          ↓              ↓           ↓           ↓
                        error          error       error       error
```

- Invalid transitions rejected with `false` return
- History ring buffer (50 entries) for diagnostics
- `canTransition()` check without side effects
- `forceState()` for initialization and recovery
- Emits `overlay:state-changed` on every valid transition

### 2. Hotkey Manager

**File:** `src/main/overlay/hotkey-manager.ts`

Global keyboard shortcuts via Electron's `globalShortcut`:

| Action | Default Accelerator |
|---|---|
| push-to-talk | `Ctrl+Shift+Space` |
| toggle-overlay | `Ctrl+Shift+H` |
| cancel-request | `Escape` |
| hide-overlay | `Ctrl+Shift+H` |

Features:
- Conflict detection (prevents duplicate accelerators)
- Individual register/unregister
- `updateBinding()` for runtime reconfiguration
- Emits `overlay:hotkey-pressed` and `overlay:cancel-request` events
- Clean unregister on dispose

### 3. Overlay Manager

**File:** `src/main/overlay/overlay-manager.ts`

Central orchestrator that coordinates:
- **State Machine** — drives transitions from audio/provider events
- **Hotkeys** — registers and routes hotkey events
- **Metrics** — tracks display latency, streaming duration, cancellations
- **Diagnostics** — health status and full diagnostics report

Event wiring (automatic via EventBus):
- `audio:recording-started` → transition to `listening`
- `audio:transcription-started` → transition to `transcribing`
- `audio:transcription-completed` → transition to `thinking`
- `overlay:streaming-started` → transition to `streaming`
- `overlay:streaming-complete` → transition to `completed`
- `overlay:display-error` → transition to `error`

### 4. Overlay Metrics Service

**File:** `src/main/overlay/overlay-metrics.service.ts`

Tracks:
- Open count and average display latency
- Streaming durations (ring buffer, max 100)
- Hotkey latencies (ring buffer, max 100)
- Render latencies (ring buffer, max 100)
- State transition count
- User cancellation count

### 5. Overlay Diagnostics

**File:** `src/main/overlay/overlay-diagnostics.ts`

Aggregates diagnostics from all overlay subsystems:
- Current state
- Visibility status
- All metrics
- Hotkey registrations
- Last state transition
- Health status (`healthy` / `degraded` / `unhealthy`)

### 6. Renderer Components

**Files:** `src/renderer/components/`

| Component | Purpose |
|---|---|
| `OverlayApp.tsx` | Root component — subscribes to IPC events, renders overlay |
| `StreamingText.tsx` | Token-by-token AI response rendering with ReactMarkdown |
| `TranscriptionDisplay.tsx` | Shows current speech transcription during listening |
| `StatusBar.tsx` | Provider, model, session state indicator |

### 7. Overlay Store

**File:** `src/renderer/stores/overlay.store.ts`

Zustand store for UI state:
- `overlayState` — FSM state mirror
- `isVisible` — visibility flag
- `currentResponse` — accumulated AI tokens
- `streamingStatus` — idle / streaming / complete / error
- `transcriptionText` — current speech text
- `providerName` / `modelName` — provider info

### 8. Shared Types

**File:** `src/shared/types/overlay.types.ts`

Complete type system:
- `OverlayState` — FSM states
- `OVERLAY_TRANSITIONS` — valid transition map
- `OverlayTransition` — transition event payload
- `HotkeyAction` / `HotkeyBinding` / `HotkeyRegistration` — hotkey types
- `StreamingChunk` / `StreamingStatus` — streaming types
- `OverlayMetrics` / `OverlayDiagnosticsReport` — metrics types
- `OverlayAppearanceConfig` / `OverlayWindowConfig` — config types

### 9. EventBus Extensions

New events added to `EventMap`:

| Event | Payload |
|---|---|
| `overlay:state-changed` | `{ from, to, timestamp }` |
| `overlay:streaming-started` | `{}` |
| `overlay:streaming-token` | `{ token, timestamp }` |
| `overlay:streaming-complete` | `{}` |
| `overlay:display-error` | `{ error, timestamp }` |
| `overlay:hotkey-pressed` | `{ action, timestamp }` |
| `overlay:cancel-request` | `{}` |

### 10. IPC Extensions

New event channels:
- `overlay:state-changed`
- `overlay:streaming-token`
- `overlay:streaming-complete`
- `overlay:display-error`

---

## Architecture

```
┌─────────────────────────────────────────────┐
│              Renderer Process                │
│  ┌──────────┐  ┌────────────┐  ┌─────────┐ │
│  │ OverlayApp│  │StreamingText│  │StatusBar│ │
│  └────┬─────┘  └─────┬──────┘  └────┬────┘ │
│       └───────────────┼──────────────┘      │
│              ┌────────┴────────┐             │
│              │  Zustand Store  │             │
│              └────────┬────────┘             │
│                       │ IPC                  │
├───────────────────────┼─────────────────────┤
│              Main Process                   │
│              ┌────────┴────────┐             │
│              │  OverlayManager │             │
│              └──┬────┬────┬───┘             │
│     ┌───────────┤    │    ├───────────┐     │
│  ┌──┴──────┐ ┌──┴──┐ ┌┴───────────┐ ┌┴───┐ │
│  │ State   │ │Hotkey│ │  Metrics   │ │Diag│ │
│  │Machine  │ │ Mgr  │ │  Service   │ │    │ │
│  └─────────┘ └─────┘ └────────────┘ └────┘ │
└─────────────────────────────────────────────┘
```

---

## Event Flow

```
User presses Ctrl+Shift+Space
         │
         ▼
   HotkeyManager
         │
         ▼
   overlay:hotkey-pressed
         │
         ▼
   OverlayManager.show()
         │
         ▼
   State: hidden → listening
         │
         ▼
   audio:recording-started
         │
         ▼
   Audio Pipeline
         │
         ▼
   audio:transcription-completed
         │
         ▼
   State: listening → transcribing → thinking
         │
         ▼
   Prompt Engine → Provider Layer
         │
         ▼
   overlay:streaming-started
         │
         ▼
   State: thinking → streaming
         │
         ▼
   overlay:streaming-token × N
         │
         ▼
   overlay:streaming-complete
         │
         ▼
   State: streaming → completed
         │
         ▼
   overlay:hidden
         │
         ▼
   State: completed → hidden
```

---

## Tests

**48 new overlay tests** across 4 test files:

| Test File | Tests | Coverage |
|---|---|---|
| `overlay-state-machine.test.ts` | 15 | All transitions, history, force, reset |
| `hotkey-manager.test.ts` | 10 | Register, unregister, conflicts, updates |
| `overlay-manager.test.ts` | 14 | Lifecycle, events, hotkeys, metrics, diagnostics |
| `overlay-metrics.test.ts` | 9 | All metrics, limits, reset |

**Total: 239 tests passing**

---

## Quality Gate

| Check | Result |
|---|---|
| TypeScript | Strict mode — zero errors |
| ESLint | 0 errors, warnings only |
| Build | Renderer 196KB, Main 256KB, Preload 3KB |
| Tests | 239/239 passing |

---

## Performance Targets

| Metric | Target | Implementation |
|---|---|---|
| Overlay appear | < 100ms | Fast show/hide via state machine |
| Hotkey response | < 50ms | Direct event emission, no async overhead |
| Streaming updates | Token-by-token | IPC events per token |
| Idle CPU | Minimal | No polling; event-driven |
| Memory | Stable | Ring buffers for metrics (max 100) |

---

## Risks

| Risk | Mitigation |
|---|---|
| Electron `globalShortcut` requires focus | Global shortcuts work without window focus on Windows |
| High-DPI scaling | WindowService already handles DPI; overlay inherits |
| IPC latency for streaming | Direct IPC events; no batching overhead |

---

## Future Improvements

1. **OverlayAnimationController** — CSS transitions for fade in/out
2. **Multi-monitor support** — DPI-aware positioning per display
3. **Custom themes** — CSS variable-based theming (dark/light/AMOLED)
4. **OverlayConfigurationService** — Runtime appearance config
5. **Click-through mode** — `setIgnoreMouseEvents` integration
6. **Accessibility** — ARIA labels, high contrast, screen reader support
7. **Overlay resize** — User-configurable dimensions with drag handles

---

## Files Created

| File | Purpose |
|---|---|
| `src/shared/types/overlay.types.ts` | Complete overlay type system |
| `src/main/overlay/overlay-state-machine.ts` | FSM with enforced transitions |
| `src/main/overlay/overlay-manager.ts` | Central orchestrator |
| `src/main/overlay/hotkey-manager.ts` | Global shortcut management |
| `src/main/overlay/overlay-metrics.service.ts` | Usage metrics tracking |
| `src/main/overlay/overlay-diagnostics.ts` | Health and diagnostics |
| `src/main/overlay/index.ts` | Barrel exports |
| `src/renderer/components/OverlayApp.tsx` | Root overlay component |
| `src/renderer/components/StreamingText.tsx` | Token-by-token rendering |
| `src/renderer/components/TranscriptionDisplay.tsx` | Speech text display |
| `src/renderer/components/StatusBar.tsx` | Provider/status indicator |
| `tests/unit/overlay/overlay-state-machine.test.ts` | 15 tests |
| `tests/unit/overlay/hotkey-manager.test.ts` | 10 tests |
| `tests/unit/overlay/overlay-manager.test.ts` | 14 tests |
| `tests/unit/overlay/overlay-metrics.test.ts` | 9 tests |

## Files Modified

| File | Changes |
|---|---|
| `src/shared/types/event.types.ts` | Added 7 overlay events |
| `src/shared/types/index.ts` | Added overlay type exports |
| `src/shared/constants/ipc-channels.ts` | Added 4 overlay IPC channels |
| `src/renderer/stores/overlay.store.ts` | Expanded with FSM state, streaming |
| `src/main/services/ipc.service.ts` | Added overlay event routing |
| `src/main/main.ts` | Registered OverlayManager in DI container |
