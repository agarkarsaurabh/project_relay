# Phase 3 — Provider Layer: Completion Report

> Date: 2026-07-26
>
> Phase 3 implements the complete Provider Layer — an extensible, capability-driven system for communicating with multiple AI providers.

---

# Executive Summary

Phase 3 builds the entire Provider Layer: provider interface, capability registry, model registry, request router, provider manager, retry strategy, error translator, diagnostics, and three concrete provider implementations (OpenAI-compatible, Gemini, OmniRoute). The layer is capability-driven — the RequestRouter selects providers based on capabilities, not names. Adding a new provider requires only implementing the `IProvider` interface and registering it.

**Key metrics:**
- 14 new files created (9 core abstractions + 3 providers + factory + 1 test)
- 7 updated files (types, constants, IPC, main.ts, lifecycle, store)
- Build: main 173KB (+42KB for provider layer)
- Tests: 46 passing (+7 new)

---

# Provider Architecture

## Layer Structure

```
ProviderManager (orchestrator — business logic entry point)
  │
  ├── ProviderRegistry (factory + instance cache)
  │     └── IProvider implementations
  │           ├── OpenAICompatibleProvider
  │           ├── GeminiProvider
  │           └── OmniRouteProvider
  │
  ├── RequestRouter (capability-based routing)
  │     ├── CapabilityRegistry (capability registration + query)
  │     └── ModelRegistry (model metadata + search)
  │
  ├── RetryStrategy (exponential backoff + jitter)
  │
  ├── ErrorTranslator (provider errors → AppError)
  │
  ├── ProviderDiagnostics (health + runtime info)
  │
  └── BaseProvider (abstract base with shared HTTP logic)
```

## Dependency Graph

```
ProviderManager
  │
  ├── ConfigService      (provider configuration)
  ├── SecretService      (API key retrieval)
  ├── EventBus            (request events)
  ├── LoggerService       (logging)
  ├── ProviderRegistry
  │     └── CapabilityRegistry
  ├── RequestRouter
  │     ├── CapabilityRegistry
  │     ├── ModelRegistry
  │     └── ProviderRegistry
  └── ProviderDiagnostics
        ├── ProviderRegistry
        ├── CapabilityRegistry
        └── ModelRegistry
```

**No circular dependencies.** All arrows flow downward.

---

# What Was Implemented

## 1. Provider Interface (`src/main/providers/`)

| File | Purpose |
|---|---|
| `provider.interface.ts` | `IProvider` interface extending `BaseService` |
| `base-provider.ts` | Abstract `BaseProvider` with shared HTTP (`apiPost`), API key loading, error normalization |
| `capability-registry.ts` | Dynamic capability registration and query (13 capabilities defined) |
| `model-registry.ts` | Model metadata storage with search, ranking, and diagnostics |
| `provider-registry.ts` | Provider factory + singleton instance cache |
| `request-router.ts` | Capability-based routing — selects provider+model pair |
| `provider-manager.ts` | Core orchestrator: lifecycle, configuration, routing, streaming, events |
| `provider-diagnostics.ts` | Health checks and runtime diagnostics |
| `retry-strategy.ts` | Exponential backoff with configurable jitter |
| `error-translator.ts` | HTTP status → AppError mapping, network/timeout/abort detection |

## 2. Concrete Providers (`src/main/providers/implementations/`)

| Provider | File | Streaming | Vision | Notes |
|---|---|---|---|---|
| OpenAI-Compatible | `openai-compatible.provider.ts` | ✅ SSE parsing | ✅ | Covers OpenAI, LM Studio, Ollama, custom gateways |
| Gemini | `gemini.provider.ts` | ✅ SSE parsing | ✅ | `streamGenerateContent` endpoint |
| OmniRoute | `omniroute.provider.ts` | ✅ SSE parsing | ✅ | Generic gateway protocol |
| Factory | `provider-factory.ts` | — | — | Registers all 3 providers with default capabilities |

## 3. Capability System

```typescript
type Capability =
  | 'streaming' | 'vision' | 'tools' | 'audio-input' | 'audio-output'
  | 'structured-output' | 'json-mode' | 'embeddings' | 'image-generation'
  | 'long-context' | 'reasoning' | 'realtime' | 'file-upload';
```

Each provider declares its capabilities at registration time. The `CapabilityRegistry` answers questions like:
- "Which providers support streaming + vision?"
- "Does provider X support tools?"
- "What capabilities does provider Y have?"

## 4. Model Registry

```typescript
interface ModelMetadata {
  id, name, provider, contextWindow, maxOutputTokens,
  capabilities, costPerInputToken?, costPerOutputToken?,
  latencyTier: 'fast' | 'standard' | 'slow',
  availability: 'available' | 'limited' | 'unavailable',
}
```

Features: register, search, filter by provider/capability, get best model by latency+cost.

## 5. Request Router

Routes by capability, not by name:

1. If preferred model specified → use it (if available)
2. Find providers supporting ALL required capabilities
3. Select best model (fastest latency → lowest cost)
4. Return provider + model pair

## 6. Provider Manager

The orchestrator:
- `getProvider(name)` — returns singleton instance
- `getActiveProvider()` — first enabled provider from config
- `testConnection(name)` — validates configuration + API key
- `listModels(name)` — queries provider for available models
- `streamRequest(request)` — routes, streams, retries, handles timeout
- `cancelRequest(requestId)` — aborts in-flight request
- `checkAllProviderHealth()` — runs health checks on all active providers

Features:
- Automatic retry with exponential backoff (3 attempts by default)
- 30-second request timeout
- AbortSignal support for cancellation
- Error translation (HTTP status → AppError with user-safe messages)
- EventBus integration for request lifecycle events

## 7. Error Translation

Maps HTTP status codes to AppError:

| Status | Error | Retryable | User Message |
|---|---|---|---|
| 400 | PROVIDER_REQUEST_FAILED | ❌ | Provider request failed |
| 401/403 | PROVIDER_AUTH_FAILED | ❌ | Check your API key |
| 404 | PROVIDER_MODEL_NOT_FOUND | ❌ | Model not found |
| 408/504 | PROVIDER_TIMEOUT | ✅ | Request timed out |
| 429 | PROVIDER_RATE_LIMITED | ✅ | Rate limited |
| 500/502/503 | PROVIDER_CONNECTION_FAILED | ✅ | Provider unavailable |
| Network | PROVIDER_CONNECTION_FAILED | ✅ | Network error |

---

# Updated Files

| File | Changes |
|---|---|
| `shared/types/provider.types.ts` | Added `Capability`, `ModelMetadata`, `StreamingRequest`, `RetryConfig`, `TokenUsage`, `ProviderHealthResult`, `ProviderResult` |
| `shared/types/event.types.ts` | Added `provider:request-started`, `provider:request-completed` events |
| `shared/constants/errors.ts` | Added `PROVIDER_RATE_LIMITED`, `PROVIDER_AUTH_FAILED`, `PROVIDER_TIMEOUT`, `PROVIDER_NOT_FOUND`, `PROVIDER_ALREADY_REGISTERED`, `PROVIDER_STREAM_FAILED`, `PROVIDER_CANCEL_FAILED` with metadata |
| `shared/constants/defaults.ts` | Added `DEFAULT_RETRY_CONFIG`, `DEFAULT_PROVIDER_TIMEOUT_MS`, `PROVIDER_HEALTH_CHECK_INTERVAL_MS` |
| `shared/constants/ipc-channels.ts` | Added `provider:health` channel |
| `main/main.ts` | Registered 7 new services: capability-registry, model-registry, provider-registry, request-router, provider-diagnostics, provider-manager |
| `main/services/ipc.service.ts` | Implemented `provider:test-connection`, `provider:get-models`, `provider:health` handlers |
| `main/services/service-container.ts` | Relaxed `IService` constraint to support non-service registrations |

---

# Test Results

| Test File | Tests | Status |
|---|---|---|
| `app-error.test.ts` | 3 | ✅ |
| `errors.test.ts` | 12 | ✅ |
| `event-bus.test.ts` | 13 | ✅ |
| `service-container.test.ts` | 11 | ✅ |
| `capability-registry.test.ts` | 7 | ✅ |
| **Total** | **46** | **All passing** |

---

# Architecture Decisions

| # | Decision | Rationale |
|---|---|---|
| 036 | Capability Registry over hardcoded boolean fields | New capabilities can be added without changing the interface. Router queries by capability string. |
| 037 | Model Registry as a separate service | Model metadata changes independently of provider config. Registry can be queried without instantiating providers. |
| 038 | Providers extend BaseService | All providers need lifecycle (initialize, dispose) and health tracking — identical to other services. |
| 039 | AsyncGenerator for streaming | Idiomatic TypeScript, integrates with `for await`, clean cancellation via AbortSignal. |
| 040 | Router selects by capability, not name | Adding a new provider doesn't require router changes. Capability matching is declarative. |
| 041 | Error translation in ProviderManager | Providers throw native errors (HTTP, network, abort). Translation happens at the boundary before AppError reaches business logic. |
| 042 | No HTTP client — native fetch | Electron bundles Node.js 20+. No axios/got needed. Smaller bundle, fewer dependencies. |
| 043 | RetryStrategy as standalone module | Reusable across all providers. Configurable backoff, jitter, max attempts. |
| 044 | ServiceContainer supports non-IService registrations | Registries (CapabilityRegistry, ModelRegistry) are plain objects. Forcing IService on them was unnecessary. |

---

# Risks and Known Limitations

| Risk | Mitigation |
|---|---|
| Provider models are detected at initialization time only | `listModels()` can be called at any time to refresh |
| No provider hot-switching (requires restart) | Design limitation. Could be addressed in Phase 7+ |
| Streaming parsers are basic SSE (no reconnection) | Acceptable for MVP. Reconnection logic can be added per provider |
| API keys held in memory until provider dispose | Keys are stored in `apiKey` field. Zeroed on `dispose()` |
| No provider fallback chain (primary → secondary) | Phase 7+ feature |
| No rate-limit header parsing (429 retry-after) | Retry uses exponential backoff only. Header parsing can be added |

---

# Performance Notes

- Main process bundle: 173.12 KB (+42KB from Phase 2 baseline)
- Provider layer is lazy-loaded — no impact on startup if no provider is enabled
- Each provider has its own abort controller map — memory scales with concurrent requests
- SSE streaming uses ReadableStream reader — no buffering, minimal memory per chunk

---

# Build Verification

| Check | Result |
|---|---|
| **Lint** | 0 errors, 5 warnings (non-null assertions — documented) |
| **TypeScript** | Strict mode — zero errors |
| **Build** | Renderer 196KB, Main 173KB, Preload 2.9KB |
| **Tests** | 46 passing, 1.53s |

---

# Suggestions for Phase 4

1. **Implement PromptEngine** — Compose prompts from templates (System → Role → Domain → Specialization)
2. **Wire streaming responses** — Route ProviderChunks from ProviderManager → EventBus → Overlay
3. **Add SessionService** — Manage session lifecycle with provider context
4. **Add integration tests** — Verify provider routing end-to-end with mocked HTTP
5. **Add per-provider model caching** — Reduce latency by caching `listModels()` results
6. **Start `docs/reports/PHASE_4_REPORT.md`**

---

# Phase 3 Complete

Phase 3 implements the complete Provider Layer:
- ✅ IProvider interface with lifecycle management
- ✅ Capability Registry with 13 capability types
- ✅ Model Registry with search and ranking
- ✅ Provider Registry with factory and instance cache
- ✅ RequestRouter selects by capability, not name
- ✅ ProviderManager with retry, timeout, cancellation
- ✅ Error translation (HTTP status → AppError)
- ✅ Provider diagnostics and health checks
- ✅ OpenAI-compatible, Gemini, OmniRoute implementations
- ✅ All services wired into DI container
- ✅ IPC handlers implemented
- ✅ 46 passing tests

Ready for Phase 4.
