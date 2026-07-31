# PROVIDERS.md

# Provider Architecture

## Overview

Project Relay is provider agnostic.

The application must never be tightly coupled to any AI provider.

Every provider implements a common interface.

This allows switching providers without changing any business logic.

---

# Request Flow

```
PromptEngine
    │
    ▼
RequestRouter.selectModel(request)
  - Text-only requests → text model
  - Vision requests → vision model
  - Tool-calling requests → capable model (future)
    │
    ▼
ProviderManager.sendRequest(model, prompt)
  - Creates/retrieves provider instance
  - Calls provider method based on request type
  - Handles retry and error recovery
    │
    ▼
Provider.streamRequest() / sendRequest()
    │
    ▼
AsyncGenerator<ProviderChunk>
    │
    ▼
EventBus: ResponseChunk → Overlay
```

---

# Supported Providers

**MVP**

- OmniRoute (gateway provider)
- Google Gemini
- OpenAI-compatible APIs (covers LM Studio, Ollama, custom gateways)

**Planned**

- Anthropic
- Groq
- NVIDIA NIM
- OpenRouter
- Azure OpenAI
- Azure AI Foundry
- Ollama
- LM Studio

**Future providers should only require implementing the Provider interface.**

---

# Provider Interface

Every provider must implement:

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

interface ProviderRequest {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  transcript?: string;
  screenshot?: string;  // base64-encoded
  temperature?: number;
  maxTokens?: number;
}

interface ProviderChunk {
  type: 'token' | 'error' | 'done';
  content?: string;
  usage?: TokenUsage;
  error?: string;
}
```

No provider-specific logic should exist outside its implementation.

---

# Provider Manager

The Provider Manager is responsible for:

- Loading the selected provider
- Validating configuration
- Creating provider instances
- Health checking
- Model discovery
- Capability detection
- Lifecycle management (initialize, dispose)

**Business logic must communicate only with the Provider Manager.**

The RequestRouter uses ProviderManager to retrieve available models and capabilities when deciding which model to route a request to.

---

# Request Router

The Request Router is an independent service that decides which model should receive a request.

## Responsibility

The RequestRouter selects the appropriate model based on request content and provider capabilities.

It does NOT send requests — that is the ProviderManager's job.

```
RequestRouter.selectModel(request): ModelInfo
    │
    ▼
ProviderManager.sendRequest(modelInfo, prompt): AsyncGenerator<ProviderChunk>
```

## Routing Logic

```typescript
interface RoutingRequest {
  hasScreenshot: boolean;
  requiresTools: boolean;
  providerCapabilities: ProviderCapabilities;
  models: ModelInfo[];
}

class RequestRouter {
  selectModel(request: RoutingRequest): ModelInfo {
    if (request.hasScreenshot && request.providerCapabilities.vision) {
      // Return the configured vision model
      return this.getVisionModel(request.models);
    }
    if (request.requiresTools && request.providerCapabilities.tools) {
      // Return the configured tool-calling model (future)
      return this.getToolModel(request.models);
    }
    // Return the default text model
    return this.getDefaultModel(request.models);
  }
}
```

The router should never know provider-specific APIs.

---

# Provider Capabilities

Every provider exposes capabilities.

Capabilities determine:

- Which models the RequestRouter can select
- Which UI features are enabled
- Which features are shown or hidden in the UI

**UI behavior based on capabilities:**

| Capability | Enabled | Disabled |
|---|---|---|
| vision | Screenshot attach enabled | Screenshot feature hidden/disabled |
| streaming | Token-by-token display | Wait for complete response |
| tools (future) | Tool UI visible | Tool UI hidden |
| audio | (Reserved for future use) | N/A |
| reasoning | Reasoning depth option | Option hidden |
| jsonOutput | JSON format option | Option hidden |

---

# Streaming

Streaming is the preferred communication method.

If unsupported by a provider, fallback to standard request mode.

The ProviderManager handles both cases transparently:

```typescript
async function* sendRequest(model: ModelInfo, prompt: string) {
  if (model.provider.capabilities.streaming) {
    yield* model.provider.streamRequest({ model: model.id, ... });
  } else {
    const response = await model.provider.sendRequest({ model: model.id, ... });
    yield { type: 'token', content: response.text };
    yield { type: 'done', usage: response.usage };
  }
}
```

---

# Configuration

Each provider stores:

| Field | Type | Notes |
|---|---|---|
| name | string | Provider identifier |
| endpoint | string | Provider API endpoint |
| apiKeyRef | string | Reference to key in Credential Manager (NOT the key itself) |
| defaultModel | string | Text/primary model |
| visionModel | string | (Optional) Separate vision model |
| reasoningModel | string | (Future) Separate reasoning model |
| timeout | number | Request timeout in ms |
| retryCount | number | Max retries on failure |
| streamingEnabled | boolean | Allow streaming |

The config.json stores the `apiKeyRef`, not the `apiKey` itself.

See [SECURITY.md](../SECURITY.md) §4 for secret management.

---

# Model Selection

Users may choose:

- One default model (for all requests)
- Separate models for: Text, Vision, (Future) Reasoning

The RequestRouter respects these preferences.

---

# OmniRoute

OmniRoute is treated as a gateway.

Relay communicates with OmniRoute exactly like any other provider.

Relay should not need to know whether OmniRoute routes to Gemini, OpenAI, Groq, Claude, NVIDIA NIM, or future providers.

This keeps Relay independent of backend routing.

---

# OpenAI-Compatible APIs

Support custom endpoints.

Examples:

- LM Studio
- Local gateways
- Self-hosted APIs
- Future providers

The user provides: Endpoint, API Key (optional), Model.

---

# Error Handling

Provider errors must never crash Relay.

| Error | Handling |
|---|---|
| 401 (Unauthorized) | Display authentication error. Suggest checking API key in settings. |
| 429 (Rate Limited) | Retry with exponential backoff (configurable max retries). |
| Timeout | Allow retry. Log duration. |
| Streaming interrupted | Gracefully end stream. Show partial response. |
| Provider unavailable | Notify user. Suggest fallback provider. |
| All retries exhausted | Display error with retry suggestion. |

**Retry strategy:**

```typescript
async function* streamWithRetry(request: ProviderRequest, maxRetries: number) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      yield* provider.streamRequest(request);
      return;
    } catch (error) {
      if (attempt < maxRetries && isRetryable(error)) {
        const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
        await sleep(delay);
        continue;
      }
      yield { type: 'error', error: error.message };
      return;
    }
  }
}
```

---

# Provider Switching

Changing providers should require only:

1. Open Settings
2. Select Provider
3. Save
4. ProviderManager reinitializes

No restart should be required whenever practical.

---

# Future Support

Potential additions (post-MVP):

- Provider fallback (primary → secondary on failure)
- Load balancing across providers
- Multiple providers simultaneously
- Automatic routing (cost-aware, latency-aware)
- Provider capability caching

---

# Design Principle

Relay owns the application.

Providers are replaceable components.

The application should continue working regardless of which provider is selected.
