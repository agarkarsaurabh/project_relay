# TESTING.md

# Project Relay Testing Strategy

> This document defines the testing approach for Project Relay.
>
> Every service must be independently testable without Electron.

---

# 1. Testing Principles

1. **Business logic is testable without Electron.** Services, engines, and providers use dependency injection. They do not import Electron APIs directly.
2. **Mock external dependencies.** Providers, audio devices, and file systems are mocked for unit tests.
3. **Test behavior, not implementation.** Tests verify what the code does, not how it does it.
4. **Tests are fast.** Unit tests run in milliseconds. No network calls, no file I/O, no Electron.
5. **Tests are deterministic.** No random values, no timing dependencies, no flaky tests.

---

# 2. Testing Stack

| Tool | Purpose | Configuration |
|---|---|---|
| **Vitest** | Unit and integration testing | `vitest.config.ts` |
| **@playwright/test** | End-to-end testing | `playwright.config.ts` |
| **MSW (Mock Service Worker)** | Provider API mocking | `tests/fixtures/msw/` |
| **vitest-mock-extended** | Typed mock utilities | Integrated with Vitest |

**Why Vitest over Jest:**
- Native Vite integration (same config, same transforms)
- Faster execution (ESM-native, no babel)
- Compatible with Jest API (easy migration if needed)
- Better monorepo support

---

# 3. Test Types

## 3.1 Unit Tests

**Location:** `tests/unit/`

**What:** Individual functions, services, and engines in isolation.

**Scope:**
- Configuration validation and migration
- Event Bus publish/subscribe
- Prompt Engine composition logic
- Transcript Buffer management
- Question Detection algorithms
- Provider interface compliance
- IPC channel validation
- Error handling paths

**Example:**

```typescript
// tests/unit/engines/prompt.engine.test.ts
import { describe, it, expect } from 'vitest';
import { PromptEngine } from '@/engines/prompt.engine';
import { createMockConfig } from '../../fixtures/config.fixture';

describe('PromptEngine', () => {
  it('should compose prompt from system + role + domain', async () => {
    const engine = new PromptEngine(createMockConfig());
    const prompt = await engine.buildPrompt({
      transcript: 'What is Databricks Delta Lake?',
      role: 'interview',
      domain: 'data-engineering',
    });

    expect(prompt.system).toContain('technical interview');
    expect(prompt.user).toContain('Databricks Delta Lake');
  });

  it('should include vision context when screenshot provided', async () => {
    const engine = new PromptEngine(createMockConfig());
    const prompt = await engine.buildPrompt({
      transcript: 'Explain this diagram',
      screenshot: { data: 'base64...', format: 'png' },
    });

    expect(prompt.vision).toBeDefined();
    expect(prompt.vision.images).toHaveLength(1);
  });
});
```

## 3.2 Integration Tests

**Location:** `tests/integration/`

**What:** Multiple components working together, still without Electron.

**Scope:**
- IPC message flow (simulated, no real Electron)
- Provider pipeline (prompt → router → provider → response)
- Configuration load → service initialization → event emission
- Session lifecycle (start → transcript → response → stop)
- Prompt template loading and composition
- Config migration across versions

**Example:**

```typescript
// tests/integration/provider-pipeline.test.ts
describe('Provider Pipeline', () => {
  it('should route text-only request to text model', async () => {
    const router = new RequestRouter(mockProviderManager);
    const model = await router.selectModel({
      hasScreenshot: false,
      providerCapabilities: { vision: true, streaming: true },
    });

    expect(model).toBe('text-model');
  });

  it('should route vision request to vision model', async () => {
    const router = new RequestRouter(mockProviderManager);
    const model = await router.selectModel({
      hasScreenshot: true,
      providerCapabilities: { vision: true, streaming: true },
    });

    expect(model).toBe('vision-model');
  });
});
```

## 3.3 End-to-End Tests

**Location:** `tests/e2e/`

**What:** Full application behavior using Playwright with Electron.

**Scope:**
- Application launches successfully
- Settings window opens and saves configuration
- Overlay shows/hides with hotkey
- Session starts and stops
- Provider connection test works
- Screenshot capture works

**Example:**

```typescript
// tests/e2e/overlay.spec.ts
import { test, expect, _electron as electron } from '@playwright/test';

test('overlay toggles with hotkey', async () => {
  const app = await electron.launch({ args: ['.'] });
  const window = await app.firstWindow();

  // Overlay should be visible initially
  await expect(window).toBeVisible();

  // Simulate hotkey to hide
  await window.keyboard.press('Control+\\');

  // Overlay should be hidden
  // ... assertions
});
```

---

# 4. Provider Mocking

All provider tests use mocked providers. No real API calls during testing.

## 4.1 Mock Provider Interface

```typescript
// tests/fixtures/providers/mock-provider.ts
export class MockProvider implements Provider {
  name = 'mock-provider';
  capabilities = {
    streaming: true,
    vision: true,
    tools: false,
    audio: false,
    reasoning: false,
    jsonOutput: true,
  };

  private responseQueue: string[] = [];

  /** Queue tokens to return in order */
  queueTokens(tokens: string[]): void {
    this.responseQueue = tokens;
  }

  async *streamRequest(request: ProviderRequest): AsyncGenerator<ProviderChunk> {
    for (const token of this.responseQueue) {
      yield { type: 'token', content: token };
    }
    yield { type: 'done', usage: { promptTokens: 10, completionTokens: 5 } };
  }

  async validateConfiguration(): Promise<boolean> {
    return true;
  }

  async listModels(): Promise<ModelInfo[]> {
    return [{ id: 'mock-model', name: 'Mock Model' }];
  }
}
```

## 4.2 MSW for Provider APIs

For integration tests that exercise HTTP calls:

```typescript
// tests/fixtures/msw/handlers.ts
import { http, HttpResponse } from 'msw';

export const handlers = [
  http.post('https://api.openai.com/v1/chat/completions', () => {
    return HttpResponse.json({
      choices: [{
        delta: { content: 'Hello from mock' },
        finish_reason: null,
      }],
    });
  }),
];
```

---

# 5. Audio Testing

Audio is the hardest subsystem to test because it depends on real hardware and timing.

## 5.1 Strategy

| Layer | Approach |
|---|---|
| VAD | Feed pre-recorded audio buffers. Verify speech/silence detection. |
| Transcription | Mock the Python sidecar. Send known audio → expect known transcript. |
| Question Detection | Feed transcript segments with timing. Verify question boundary detection. |
| Transcript Buffer | Pure data structure tests. No audio needed. |

## 5.2 Test Fixtures

```
tests/fixtures/audio/
├── speech-silence.wav          # 10s clip: 3s speech, 4s silence, 3s speech
├── short-answer.wav            # 2s single answer
├── long-answer.wav             # 30s continuous speech
├── technical-terms.wav         # Speech with "Kubernetes", "Databricks", etc.
├── noise-with-speech.wav       # Background noise + speech
└── multiple-questions.wav      # Two questions separated by silence
```

## 5.3 Mock Transcription Engine

```typescript
export class MockTranscriptionEngine implements TranscriptionEngine {
  private transcriptMap: Map<string, string>;

  constructor(fixtures: Record<string, string>) {
    this.transcriptMap = new Map(Object.entries(fixtures));
  }

  async processAudioChunk(chunk: AudioChunk): Promise<TranscriptSegment> {
    // Return pre-configured transcript for this chunk
    return this.transcriptMap.get(chunk.id) || { text: '', isPartial: true };
  }
}
```

---

# 6. Overlay Testing

## 6.1 Component Tests (Vitest)

React components are tested with `@testing-library/react`:

```typescript
// tests/unit/renderer/components/overlay/status-bar.test.tsx
import { render, screen } from '@testing-library/react';
import { StatusBar } from '@/components/overlay/StatusBar';

describe('StatusBar', () => {
  it('displays current provider and model', () => {
    render(
      <StatusBar
        provider="openai"
        model="gpt-4"
        sessionState="listening"
        sendMode="hybrid"
      />
    );

    expect(screen.getByText('openai')).toBeDefined();
    expect(screen.getByText('gpt-4')).toBeDefined();
  });

  it('shows session state color coding', () => {
    render(<StatusBar sessionState="error" />);
    const indicator = screen.getByTestId('state-indicator');
    expect(indicator).toHaveClass('state-error');
  });
});
```

## 6.2 Visual Regression (Future)

Screenshot comparison testing for overlay layouts. Not required for MVP.

---

# 7. IPC Testing

## 7.1 Unit Testing IPC Handlers

IPC handlers are extracted into pure functions that can be tested without Electron:

```typescript
// src/main/services/ipc.service.ts
export class IpcService {
  constructor(
    private configService: ConfigService,
    private sessionService: SessionService,
  ) {}

  /** Pure function — testable without Electron */
  async handleConfigSet(config: unknown): Promise<IpcResponse> {
    const result = ConfigSchema.safeParse(config);
    if (!result.success) {
      return { success: false, error: result.error.issues };
    }
    await this.configService.setConfig(result.data);
    return { success: true };
  }
}
```

## 7.2 Integration Testing IPC Flow

```typescript
describe('IPC Config Flow', () => {
  it('should validate and save config through IPC handler', async () => {
    const ipcService = new IpcService(mockConfigService, mockSessionService);

    const result = await ipcService.handleConfigSet({
      general: { theme: 'dark' },
    });

    expect(result.success).toBe(true);
    expect(mockConfigService.setConfig).toHaveBeenCalledWith(
      expect.objectContaining({ general: { theme: 'dark' } })
    );
  });
});
```

---

# 8. Test Coverage Targets

| Area | Target | Priority |
|---|---|---|
| Services | >90% | Critical |
| Engines | >90% | Critical |
| Providers | >85% | High |
| Event Bus | >95% | High |
| Prompt Engine | >90% | High |
| React Components | >70% | Medium |
| E2E Critical Paths | 100% (happy paths) | High |

---

# 9. Test File Organization

Each source file has a corresponding test file:

```
src/main/services/config.service.ts
→ tests/unit/services/config.service.test.ts

src/main/engines/prompt.engine.ts
→ tests/unit/engines/prompt.engine.test.ts

src/main/providers/gemini.provider.ts
→ tests/unit/providers/gemini.provider.test.ts

src/renderer/components/overlay/StatusBar.tsx
→ tests/unit/renderer/components/overlay/status-bar.test.tsx
```

---

# 10. CI Recommendations

## 10.1 Pipeline

```yaml
# Simplified CI pipeline
steps:
  - name: Install
    run: pnpm install

  - name: Lint
    run: pnpm lint

  - name: Type Check
    run: pnpm typecheck

  - name: Unit Tests
    run: pnpm test:unit

  - name: Integration Tests
    run: pnpm test:integration

  - name: Build
    run: pnpm build

  # E2E tests only on release branches
  - name: E2E Tests
    if: branch == 'main' || branch == 'release/*'
    run: pnpm test:e2e
```

## 10.2 Pre-commit Hooks

```json
// .husky/pre-commit
{
  "hooks": {
    "pre-commit": "pnpm lint-staged",
    "pre-push": "pnpm typecheck && pnpm test:unit"
  }
}
```

## 10.3 Lint-Staged Configuration

```json
// package.json
{
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix", "prettier --write"],
    "*.{json,css,md}": ["prettier --write"]
  }
}
```

---

# 11. Definition of Done (Testing)

A feature's testing is complete when:

- [ ] Unit tests written and passing
- [ ] Integration tests written where applicable
- [ ] Edge cases covered (error paths, boundary conditions)
- [ ] Mock providers used (no real API calls in tests)
- [ ] Test coverage meets target for the area
- [ ] No flaky tests introduced
- [ ] Test file follows naming convention
- [ ] Tests are readable and well-named

---

# 12. Running Tests

```bash
# Unit tests
pnpm test:unit

# Unit tests with watch mode
pnpm test:unit:watch

# Integration tests
pnpm test:integration

# E2E tests
pnpm test:e2e

# All tests
pnpm test

# Coverage report
pnpm test:coverage
```
