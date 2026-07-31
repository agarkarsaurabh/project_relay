# ARCHITECTURE_REVIEW.md

> Comprehensive architecture review of Project Relay.
>
> Performed by: Technical Co-Founder / Lead Architect
>
> Date: 2026-07-25
>
> Scope: All 20 documentation files, prompt templates, and project structure

---

# 1. Overall Architecture Score

**7.5 / 10**

The documentation is exceptionally thorough for a pre-code project. The vision is clear, the principles are well-defined, and the modular intent is strong. However, there are meaningful inconsistencies across documents, missing infrastructure specifications, and several security gaps that must be resolved before implementation begins.

The score reflects: excellent vision and principle clarity (9/10), good modular decomposition (8/10), but incomplete technical specifications (6/10), document inconsistencies (6/10), and security gaps (6/10).

---

# 2. Architecture Strengths

## 2.1 Exceptional Documentation-First Approach

Having 20 specification documents before writing a single line of code is rare and valuable. This dramatically reduces architectural drift during implementation. The decision log (DECISIONS.md) with explicit statuses is a particularly strong pattern.

## 2.2 Clear Separation of Concerns

The layered architecture (Audio Engine, Prompt Engine, Provider SDK, Overlay) is well-defined with explicit responsibility boundaries. Each document clearly states what a module IS and IS NOT responsible for.

## 2.3 Provider Agnostic by Design

The provider interface is well-specified with capability discovery (streaming, vision, tools, audio, reasoning). The requirement that "no provider-specific logic should exist outside its implementation" is a strong architectural constraint.

## 2.4 Single Source of Truth for Configuration

The insistence that only ConfigurationService reads/writes config.json eliminates an entire class of consistency bugs. The versioned configuration with migration support is forward-thinking.

## 2.5 Event-Driven Communication

The Event Bus pattern for inter-module communication prevents tight coupling. The documented events (SessionStarted, TranscriptUpdated, etc.) provide a clear communication contract.

## 2.6 Strong Privacy/Security Foundation

The "never" list in PROJECT_RULES.md (no telemetry, no analytics, no tracking) and the explicit prohibition of undocumented Windows APIs establish clear boundaries.

## 2.7 Performance Targets Are Specific

Startup <2s, overlay toggle <100ms, memory <250MB idle — these are measurable and enforceable.

## 2.8 Well-Defined MVP Scope

The features marked as MVP in FEATURES.md are tight and achievable. The "explicitly out of scope" section prevents scope creep.

---

# 3. Weaknesses

## 3.1 Three Conflicting Folder Structures (CRITICAL)

Three documents describe three different project layouts:

**README.md:**
```
ProjectRelay/
├── prompts/
│   ├── system.md
│   ├── roles/
│   ├── domains/
│   └── specializations/
```

**ARCHITECTURE.md:**
```
apps/desktop/src/main/ & renderer/
packages/audio/ provider-sdk/ overlay/ vision/ prompts/ common/
assets/ docs/
```

**ENGINEERING_GUIDELINES.md:**
```
src/main/ renderer/
core/ services/ providers/ overlay/ audio/ prompt/ vision/ config/
hotkeys/ sessions/ state/ shared/ utils/
```

These are not minor differences — they represent fundamentally different organizational philosophies (monorepo packages vs. flat src/ vs. monolith). This MUST be resolved before scaffolding.

## 3.2 Prompt Hierarchy Not Documented

The system prompt specifies a hierarchy:

```
System → Role → Domain → Specialization
```

Example: System + Interview + Coding + Data-engineering + Azure + Databricks + Llm

However, PROMPTS.md describes flat profiles (General, Coding, HR, Behavioral, Databricks) with no mention of hierarchical composition. The prompt template folder structure (roles/, domains/, specializations/) exists only in README.md but not on disk. This is the core prompt architecture — it must be unambiguous.

## 3.3 Empty Prompt Templates

All 4 prompt template files (system.md, coding.md, hr.md, databricks.md) are empty. FEATURES.md says the application "ships with built-in profiles." PROMPTS.md says profiles are "stored as Markdown." The templates must contain actual prompt content to validate the prompt engine architecture.

## 3.4 Missing Hybrid Mode in Feature Spec

AUDIO.md documents three send modes: Manual, Automatic, and Hybrid (recommended). README.md also lists all three. However, FEATURES.md §2 "Question Detection" only lists Automatic and Manual. Hybrid Mode — the recommended default — is absent from the feature specification.

## 3.5 Request Router Undefined

ARCHITECTURE.md and README.md both show a "Request Router" in the data flow. PROVIDERS.md §3 is titled "Request Router" but only describes routing logic (text model vs. vision model). The Request Router is never formally defined as a service with clear responsibilities, lifecycle, or interface. It needs its own specification or explicit merge into ProviderManager.

## 3.6 Missing Electron Infrastructure Specification

ARCHITECTURE.md describes "Window Manager" and "IPC Manager" but omits critical Electron infrastructure:

- Preload scripts and their API surface
- Context isolation configuration
- Content Security Policy (CSP)
- IPC channel naming conventions
- Node integration settings (nodeIntegration: false expected)
- WebPreferences configuration
- How renderer communicates with main process services

## 3.7 No Error Taxonomy

While error handling philosophy is well-documented ("never swallow errors," "recover gracefully"), there is no formal error taxonomy:

- What error types exist?
- What is the error envelope format?
- How are errors propagated from services to UI?
- What user-facing error codes exist?
- What retry strategies are available?

## 3.8 No Provider Fallback Strategy for MVP

PROVIDERS.md §Error Handling says "Retry based on provider configuration" for 429s. But there is no documented:

- Retry strategy (exponential backoff? fixed interval?)
- Maximum retry count behavior
- What happens when all retries are exhausted
- Whether the application blocks or degrades gracefully

This is critical for interview sessions where provider failures mid-session would be catastrophic to the user experience.

---

# 4. Missing Components

## 4.1 Testing Strategy

Not a single document specifies:

- Unit test framework (Jest? Vitest?)
- Integration test approach
- E2E testing (Playwright for Electron?)
- How to test Electron main process logic
- How to test the Audio Engine without real audio
- How to test provider integrations (mock vs. integration)
- Code coverage targets
- Test file organization

The Definition of Done requires "Tests pass" but there is no testing infrastructure specification.

## 4.2 Dependency Management

No document specifies:

- Package manager (npm? pnpm? yarn?)
- Exact dependency versions or constraints
- A list of approved dependencies
- How to evaluate new dependencies
- Bundle size budgets

The ENGINEERING_GUIDELINES say "avoid dependency bloat" and "ask before adding a dependency" but provide no concrete guidance.

## 4.3 Versioning Strategy

- No application versioning scheme (semver? date-based?)
- No changelog format
- No release process
- No build version embedding
- No auto-update mechanism (listed as "future" in SETTINGS.md)

## 4.4 CI/CD Pipeline

ROADMAP.md §Release Strategy mentions "automated testing" but there is no:

- Build pipeline specification
- Linting configuration (ESLint rules)
- Formatting configuration (Prettier)
- Pre-commit hooks
- Release automation

## 4.5 IPC Channel Specification

ENGINEERING_GUIDELINES say "All Electron IPC should be centralized" and "Create dedicated IPC modules." But there is no:

- IPC channel naming convention
- IPC message format/type definitions
- IPC error handling protocol
- IPC request/response patterns
- IPC security validation

## 4.6 Logging Infrastructure

Logging is mentioned in PROJECT_RULES.md and ENGINEERING_GUIDELINES.md but not specified:

- Logging library choice
- Log file location and rotation
- Log format
- How Developer Mode reads logs
- Structured logging format

## 4.7 Clipboard/Export Integration

Sessions need export capability (Markdown, JSON) but no integration with the OS clipboard or file system save dialogs is specified.

## 4.8 Welcome/Onboarding Flow

UI_UX.md and SETTINGS.md describe a first-launch welcome screen, but there is no:

- Wireframe or layout specification
- State machine for the onboarding flow
- What happens if the user skips setup
- How to detect "first launch" (config.json absence?)

---

# 5. Folder Structure Review

## 5.1 Current State

The project root contains only documentation:

```
InterviewAssistant/
├── ARCHITECTURE.md
├── ENGINEERING_GUIDELINES.md
├── OVERVIEW.md
├── PROJECT_RULES.md
├── README.md
├── ROADMAP.md
├── docs/
│   ├── AUDIO.md
│   ├── DECISIONS.md
│   ├── FEATURES.md
│   ├── HOTKEYS.md
│   ├── OVERLAY.md
│   ├── PROMPTS.md
│   ├── PROVIDERS.md
│   ├── SETTINGS.md
│   ├── STEALTH.md
│   └── UI_UX.md
└── prompts/
    ├── system.md (EMPTY)
    ├── coding.md (EMPTY)
    ├── hr.md (EMPTY)
    └── databricks.md (EMPTY)
```

No `package.json`, no `tsconfig.json`, no source code, no configuration files. This is a documentation-only project.

## 5.2 Recommended Structure (Resolve Before Scaffolding)

The three conflicting structures must be unified. My recommendation:

**Use a flat `src/` structure aligned with ENGINEERING_GUIDELINES.md**, which is the most detailed and closest to Electron conventions:

```
InterviewAssistant/
├── src/
│   ├── main/                          # Electron main process
│   │   ├── main.ts                    # Entry point
│   │   ├── preload.ts                 # Preload script
│   │   ├── services/                  # Main process services
│   │   │   ├── audio.service.ts
│   │   │   ├── hotkey.service.ts
│   │   │   ├── window.service.ts
│   │   │   ├── config.service.ts
│   │   │   ├── ipc.service.ts
│   │   │   └── session.service.ts
│   │   ├── providers/                 # Provider implementations
│   │   │   ├── provider.interface.ts
│   │   │   ├── provider-manager.ts
│   │   │   ├── openai-compatible.ts
│   │   │   ├── gemini.ts
│   │   │   └── omniroute.ts
│   │   ├── engine/                    # Core engines
│   │   │   ├── prompt.engine.ts
│   │   │   ├── request.router.ts
│   │   │   ├── question.detector.ts
│   │   │   ├── vision.engine.ts
│   │   │   └── transcript.buffer.ts
│   │   ├── events/                    # Event bus
│   │   │   ├── event-bus.ts
│   │   │   └── event-types.ts
│   │   └── utils/
│   ├── renderer/                      # React renderer
│   │   ├── index.html
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── overlay/
│   │   │   ├── settings/
│   │   │   └── welcome/
│   │   ├── hooks/
│   │   ├── stores/                    # Zustand stores
│   │   └── styles/
│   └── shared/                        # Shared types
│       ├── types/
│       └── constants/
├── prompts/                           # Prompt templates
│   ├── system.md
│   ├── roles/
│   ├── domains/
│   └── specializations/
├── docs/                              # Specifications
├── resources/                         # Electron builder assets
├── electron-builder.yml
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── .eslintrc.cjs
├── .prettierrc
└── vitest.config.ts
```

**Why this structure:**
- Aligns with Electron conventions (main/renderer separation)
- Follows ENGINEERING_GUIDELINES.md service pattern
- No premature package splitting (packages/ is overkill for MVP)
- Shared types prevent circular dependencies
- Prompt hierarchy on disk matches the documented hierarchy

## 5.3 Prompt Template Folder Gap

The `prompts/` folder needs the hierarchy documented in the system prompt:

```
prompts/
├── system.md          # Base system prompt (shared across all profiles)
├── roles/
│   ├── interview.md
│   └── general.md
├── domains/
│   ├── coding.md
│   ├── hr.md
│   ├── behavioral.md
│   ├── databricks.md
│   ├── system-design.md
│   └── sql.md
└── specializations/
    ├── azure.md
    ├── databricks-llm.md
    └── python.md
```

Currently, all 4 files are empty and the roles/domains/specializations subdirectories don't exist.

---

# 6. Dependency Review

## 6.1 Known Dependencies (From Tech Stack)

| Dependency | Purpose | Concern |
|---|---|---|
| Electron | Desktop framework | Large binary size (~150MB). Evaluate if Electron 33+ is latest stable. |
| React | UI rendering | Reasonable. Keep version current. |
| TypeScript | Type safety | Strict mode required per guidelines. |
| Vite | Build tool | Good choice for Electron + React. Use electron-vite for integration. |
| Zustand | State management | Lightweight, excellent choice. No concerns. |
| React Markdown | Markdown rendering | Good for overlay. Evaluate rehype plugins needed. |
| Electron Builder | Packaging | Standard choice. Verify Windows signing support. |

## 6.2 Missing Dependencies (Must Be Decided Before Scaffolding)

| Dependency | Purpose | Decision Needed |
|---|---|---|
| Whisper implementation | Local STT | faster-whisper (Python) vs. whisper.cpp (native) vs. @xenova/transformers (JS) |
| VAD library | Voice Activity Detection | silero-vad vs. webrtcvad vs. custom |
| ESLint | Linting | Required per guidelines. Pick ruleset. |
| Prettier | Formatting | Recommended for consistency. |
| Vitest | Testing | Recommended over Jest for Vite projects. |
| node-global-shortcut | Global hotkeys | Electron has `globalShortcut` built-in. No extra dependency needed. |
| System audio capture | Windows audio | `screenshot-desktop` equivalent for audio? Likely need `node-audio-capture` or `waveIn`. |

## 6.3 Critical Decision: Whisper Integration

The audio pipeline is the most performance-critical subsystem. The choice of Whisper implementation affects:

- **faster-whisper** (Python): Best accuracy/speed. Requires Python runtime bundled with app. Increases package size ~200-500MB. Best for Windows.
- **whisper.cpp** (native): No Python dependency. Moderate accuracy. Requires native compilation. ~100MB model files.
- **@xenova/transformers** (JS/WASM): Pure JavaScript. Easy integration. Slower inference. ~100MB model files.
- **OpenAI Whisper API** (cloud): Fastest. Violates "local first" principle. Only as fallback.

**Recommendation:** Bundle `faster-whisper` via a Python sidecar process for MVP, with `whisper.cpp` as a future alternative. This gives the best transcription quality for interview scenarios where accuracy matters. The Python sidecar communicates via stdin/stdout or a local socket, keeping the main process clean.

This decision must be documented in DECISIONS.md before scaffolding.

## 6.4 Critical Decision: VAD Library

VOICE.md recommends 10-30ms frames. `silero-vad` operates on 512-sample chunks (~32ms at 16kHz) and is well-suited. `webrtcvad` is faster but less accurate.

**Recommendation:** Use `silero-vad` via `@xenova/transformers` or ONNX runtime for accuracy.

---

# 7. Security Review

## 7.1 Strengths

- Explicit prohibition of undocumented Windows APIs
- No telemetry, analytics, or tracking
- Manual-only screenshot capture
- "Never expose secrets" principle
- Electron security best practices mentioned

## 7.2 Critical Gaps

### 7.2.1 API Key Storage (HIGH)

Settings.md says API keys are stored in `config.json` at `%LOCALAPPDATA%/ProjectRelay/config.json`. This is a plaintext JSON file.

**Risk:** Any process running as the user can read this file. Malware, other applications, or a misconfigured backup could expose API keys.

**Recommendation:**
- For MVP: Use `keytar` (or `@aspect-build/keytar`) to store API keys in Windows Credential Manager
- The config.json should store a reference/alias, not the raw key
- Fallback: If Credential Manager is unavailable, encrypt with DPAPI via `electron`'s safeStorage API

### 7.2.2 Content Security Policy (HIGH)

No CSP is documented. Electron apps without a strict CSP are vulnerable to:

- XSS via injected content in markdown rendering
- Remote code execution via renderer process exploitation

**Recommendation:**
```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
```

### 7.2.3 Preload Script Surface Area (HIGH)

No preload script is specified. The preload script defines what the renderer can access from Node.js.

**Recommendation:**
- Define explicit `contextBridge.exposeInMainWorld` API
- Renderer should only access: IPC invoke/send
- Renderer must NEVER access: `fs`, `child_process`, `electron`, `require`

### 7.2.4 Screenshot Content Validation (MEDIUM)

Screenshots are captured locally and sent to AI providers. No validation is specified:

- What if a screenshot contains sensitive data?
- Should the user be warned?
- Maximum image size to prevent memory issues?

**Recommendation:**
- Limit screenshot dimensions (max 4096x4096)
- Limit screenshot file size (max 10MB)
- Add an optional "review before send" step for screenshots
- Log which screenshots were sent (Developer Mode)

### 7.2.5 IPC Validation (MEDIUM)

No input validation is specified for IPC messages between main and renderer.

**Recommendation:**
- Validate all IPC payloads with zod or io-ts
- Reject malformed messages
- Log suspicious IPC activity (Developer Mode)

### 7.2.6 Prompt Injection via Transcripts (MEDIUM)

Transcripts from audio are sent directly to AI providers. An attacker speaking specific phrases could inject prompt instructions.

**Recommendation:**
- The Prompt Engine should sanitize transcript input
- Wrap user content in delimiters: `<user-transcript>...</user-transcript>`
- The system prompt should instruct the model to treat transcript content as data, not instructions

## 7.3 Security Checklist for Implementation

| Item | Status | Priority |
|---|---|---|
| nodeIntegration: false | Not documented | HIGH |
| contextIsolation: true | Not documented | HIGH |
| Preload script defined | Not documented | HIGH |
| CSP header defined | Not documented | HIGH |
| API keys in Credential Manager | Not documented | HIGH |
| IPC validation | Not documented | MEDIUM |
| Screenshot size limits | Not documented | MEDIUM |
| Prompt injection defense | Not documented | MEDIUM |
| No remote module | Not documented | HIGH |
| WebPreferences hardened | Not documented | HIGH |

---

# 8. Performance Review

## 8.1 Targets

| Metric | Target | Achievability |
|---|---|---|
| Startup time | <2s | Achievable if Whisper is lazy-loaded |
| Overlay toggle | <100ms | Achievable with Electron window.show/hide |
| Hotkey response | Immediate | Achievable with globalShortcut |
| Idle memory | <250MB | Tight. Electron baseline ~120MB + React ~30MB + Whisper ~100MB |
| Idle CPU | Near zero | Achievable if audio capture is session-only |

## 8.2 Performance Concerns

### 8.2.1 Whisper Memory Footprint (HIGH)

Whisper model files range from 75MB (tiny) to 3GB (large-v3). At 16kHz audio, real-time transcription requires sustained CPU/GPU usage.

**Mitigation:**
- Default to `tiny` or `base` model (~75-150MB)
- Lazy-load Whisper only when session starts
- Allow model selection in settings (trade accuracy for speed)
- Document expected memory per model

### 8.2.2 Startup Time (HIGH)

If Whisper initialization is part of startup, <2s is impossible. Whisper model loading alone takes 2-5 seconds.

**Mitigation:**
- Lazy-load Whisper on first session start, not application launch
- Show "Warming up transcription..." in overlay
- Pre-load Whisper model in background after app starts (cold start optimization)

### 8.2.3 Streaming Re-renders (MEDIUM)

Token-by-token overlay updates could cause performance issues with long responses.

**Mitigation:**
- Batch token updates (16-32ms intervals, not every token)
- Use React.memo and virtualized rendering for long responses
- Avoid full markdown re-parse on every token — use incremental markdown parsing

### 8.2.4 Audio Processing on Main Thread (MEDIUM)

If audio capture and VAD run on the main Electron process, UI could stutter.

**Mitigation:**
- Run audio capture in a dedicated Worker or child process
- VAD should be lightweight enough for main thread, but measure first
- Whisper inference MUST be offloaded (Python sidecar or worker)

### 8.2.5 Session History Accumulation (LOW)

Long interview sessions (1-2 hours) will accumulate significant transcript history.

**Mitigation:**
- Implement context window management (documented in PROMPTS.md)
- Summarize old exchanges after configurable threshold
- Use sliding window for recent context

## 8.3 Measurement Strategy (Missing)

No document specifies how to measure these targets. Before implementation:

- Define startup time measurement (time from process start to first render)
- Define overlay toggle measurement (hotkey press to visible)
- Define memory measurement (Task Manager snapshot during idle)
- Create a performance baseline document

---

# 9. Scalability Review

## 9.1 Provider Scalability

**Current Design:** Adding a new provider requires implementing the Provider interface. This is well-designed.

**Gap:** The provider loading mechanism is not specified. Options:

- Static registry (import all providers at build time)
- Dynamic registry (scan provider directory at runtime)
- Plugin-based (load from external modules)

For MVP, static registry is appropriate. Document this decision.

## 9.2 Prompt Profile Scalability

**Current Design:** Flat profiles stored as Markdown files.

**Gap:** The documented hierarchy (System → Role → Domain → Specialization) is not implemented. If the hierarchy is real, the Prompt Engine needs:

- A composition strategy (how layers merge)
- Override rules (what takes precedence)
- Inheritance detection (which files to load)

If the hierarchy is aspirational, document it as future scope and implement flat profiles for MVP.

## 9.3 Session Scalability

**Current Design:** Local JSON storage per session.

**Concern:** After many sessions, disk usage grows unbounded.

**Gap:** SETTINGS.md mentions "Maximum Session History" and "Auto Cleanup" but no specific strategy is defined.

**Recommendation:**
- Default: Keep last 50 sessions
- Auto-cleanup: Remove sessions older than 90 days
- Manual: Export before deletion
- Total storage cap: Configurable (default 1GB)

## 9.4 Multi-Window (Future)

The architecture describes "exactly one overlay window." This is correct for MVP. However, if future versions support multiple monitors or split views, the current single-window architecture would need significant refactoring.

**Recommendation:** Design the OverlayService to be window-agnostic internally. Accept a window reference as a parameter rather than assuming a singleton.

## 9.5 Plugin System (Future)

ROADMAP.md Phase 5 mentions a plugin system. The current architecture does not prepare for this.

**Recommendation:** Even for MVP, define a minimal plugin interface contract:

```typescript
interface Plugin {
  id: string;
  version: string;
  activate(context: PluginContext): void;
  deactivate(): void;
}
```

This costs almost nothing to define now and prevents architectural rewrites later.

---

# 10. Suggested Improvements

## 10.1 Resolve Folder Structure (CRITICAL)

**Priority:** Must resolve before Phase 2 (Scaffolding)

Create a single authoritative folder structure document. I recommend aligning with the structure in Section 5.2 above. Update README.md, ARCHITECTURE.md, and ENGINEERING_GUIDELINES.md to reference the same structure.

## 10.2 Document Prompt Hierarchy (CRITICAL)

**Priority:** Must resolve before Phase 6 (Prompt Engine)

Either:
- **Option A:** Implement the full hierarchy (System → Role → Domain → Specialization) as documented in the system prompt. This requires updating PROMPTS.md, creating the folder structure, and defining composition rules.
- **Option B:** Simplify to flat profiles for MVP. Update the system prompt to reflect this. Add hierarchy as a documented future enhancement.

**My recommendation:** Option B. The hierarchy adds complexity. MVP should ship with flat profiles. Add hierarchy in Phase 3 or 4 when the Prompt Engine is proven.

## 10.3 Add Electron Security Specification (HIGH)

**Priority:** Must resolve before Phase 3 (Core Infrastructure)

Create a SECURITY.md or add an "Electron Security" section to ARCHITECTURE.md covering:
- WebPreferences configuration
- Preload script API surface
- CSP configuration
- IPC validation
- API key storage strategy

## 10.4 Define Request Router (HIGH)

**Priority:** Must resolve before Phase 5 (Provider Layer)

Either merge RequestRouter into ProviderManager or create a formal specification. The Request Router's job (routing text-only vs. vision requests to appropriate models) is important but underspecified.

## 10.5 Add Hybrid Mode to Feature Spec (MEDIUM)

**Priority:** Before Phase 4 (Audio Engine)

Update FEATURES.md §2 to include Hybrid Mode as the default/recommended mode. This is already well-documented in AUDIO.md but missing from the feature specification.

## 10.6 Fill Prompt Templates (MEDIUM)

**Priority:** Before Phase 6 (Prompt Engine)

The 4 empty prompt templates need actual content. At minimum:

- `system.md`: Base system prompt defining the assistant's personality and constraints
- `coding.md`: Interview-focused coding assistance prompt
- `hr.md`: HR/behavioral interview prompt
- `databricks.md`: Databricks/Azure data engineering prompt

These should be authored as part of Phase 6, not left empty.

## 10.7 Define Testing Strategy (MEDIUM)

**Priority:** Before Phase 11 (Testing)

Add a TESTING.md or TESTING section to ARCHITECTURE.md covering:
- Framework choices (Vitest recommended)
- Unit test expectations per service
- Mock strategy for providers
- Audio engine testing approach
- E2E testing tool (Playwright for Electron)

## 10.8 Add IPC Channel Specification (MEDIUM)

**Priority:** Before Phase 3 (Core Infrastructure)

Define IPC channel naming convention:

```
config:get          → Returns configuration
config:set          → Updates configuration
session:start       → Starts a session
session:stop        → Stops a session
transcript:update   → Sends transcript to renderer
provider:stream     → Streams response chunks
overlay:toggle      → Shows/hides overlay
```

## 10.9 Document Whisper Integration Decision (HIGH)

**Priority:** Before Phase 7 (Audio Engine)

The choice of Whisper implementation is the single most impactful technical decision. It affects package size, startup time, accuracy, and memory usage. This must be documented in DECISIONS.md.

## 10.10 Define Error Types (LOW)

**Priority:** Before Phase 10 (Integration)

Create shared error types:

```typescript
enum ErrorCode {
  PROVIDER_AUTH_FAILED = 'PROVIDER_001',
  PROVIDER_TIMEOUT = 'PROVIDER_002',
  PROVIDER_UNAVAILABLE = 'PROVIDER_003',
  AUDIO_DEVICE_NOT_FOUND = 'AUDIO_001',
  AUDIO_CAPTURE_FAILED = 'AUDIO_002',
  TRANSCRIPTION_FAILED = 'AUDIO_003',
  CONFIG_INVALID = 'CONFIG_001',
  CONFIG_MISSING = 'CONFIG_002',
  HOTKEY_CONFLICT = 'HOTKEY_001',
  SCREENSHOT_FAILED = 'VISION_001',
}
```

---

# 11. Questions That Should Be Answered Before Coding

These questions have no documented answers. Each one will affect implementation.

## Architecture

| # | Question | Impact |
|---|---|---|
| 1 | Which folder structure is authoritative? (README vs. ARCHITECTURE vs. GUIDELINES) | Scaffolding cannot begin without this. |
| 2 | Is the prompt hierarchy (System→Role→Domain→Specialization) real or aspirational? | Determines Prompt Engine complexity. |
| 3 | Does the Request Router exist as a separate service or is it part of ProviderManager? | Determines service boundaries. |
| 4 | Where does the Application Core run — main process, renderer, or both? | Fundamental Electron architecture decision. |
| 5 | Should the Audio Engine run in the main process or a dedicated worker? | Affects performance and complexity. |

## Implementation

| # | Question | Impact |
|---|---|---|
| 6 | Which Whisper implementation is used for MVP? | Affects package size, accuracy, and startup. |
| 7 | Which package manager (npm, pnpm, yarn)? | Affects lock file and workspace setup. |
| 8 | Which Vite-Electron integration (electron-vite, vite-plugin-electron)? | Affects build configuration. |
| 9 | Which linting rules (standard, custom)? | Affects code style from day one. |
| 10 | Which testing framework? | Affects test file patterns and CI setup. |

## Security

| # | Question | Impact |
|---|---|---|
| 11 | How are API keys stored — plaintext JSON or Windows Credential Manager? | Security posture. |
| 12 | What is the CSP policy? | Security posture. |
| 13 | What IPC channels are exposed to the renderer? | Attack surface. |
| 14 | How is transcript content sanitized before sending to providers? | Prompt injection risk. |

## Features

| # | Question | Impact |
|---|---|---|
| 15 | What is the default Whisper model (tiny, base, small, medium, large)? | Memory and accuracy trade-off. |
| 16 | How does system audio capture work on Windows? | May require native module. |
| 17 | What is the maximum session duration supported? | Affects memory and context management. |
| 18 | Is the Welcome/Onboarding flow a separate window or part of Settings? | UI architecture. |
| 19 | Does Developer Mode use a separate window or overlay section? | UI architecture. |
| 20 | What is the maximum screenshot resolution supported? | Memory and provider limits. |

---

# 12. Final Implementation Strategy

## Phase 0: Pre-Implementation (NEW — Must Complete First)

Before any code is written, these artifacts must exist:

1. **Unified folder structure** — Single source of truth, referenced by all docs
2. **DECISIONS.md updates:**
   - Whisper integration strategy
   - VAD library choice
   - API key storage approach
   - Prompt hierarchy decision (flat vs. hierarchical)
   - Package manager choice
3. **SECURITY.md** — Electron security configuration
4. **Empty prompt templates filled** — At least system.md and coding.md with real content
5. **FEATURES.md updated** — Add Hybrid Mode to Question Detection

## Phase 1: Foundation (Revised)

1. Initialize project with package.json, tsconfig, vite config, eslint, prettier
2. Set up Electron main process with hardened WebPreferences
3. Create preload script with contextBridge API
4. Implement Event Bus with type-safe events
5. Implement ConfigurationService with versioned JSON + migration
6. Implement WindowManager (show/hide/create)
7. Implement basic IPC layer with channel naming convention
8. Set up Vitest testing infrastructure
9. Create shared types package

## Phase 2: Provider Layer

1. Define Provider interface with capability types
2. Implement ProviderManager
3. Implement RequestRouter
4. Implement OpenAI-compatible provider (covers most future providers)
5. Implement Gemini provider
6. Implement OmniRoute provider
7. Add provider health checking and error handling
8. Write provider tests with mocks

## Phase 3: Prompt Engine

1. Implement PromptBuilder with component composition
2. Load and parse Markdown prompt templates
3. Implement profile selection and switching
4. Implement context window management
5. Implement vision prompt attachment
6. Implement provider-specific optimizations
7. Write prompt engine tests

## Phase 4: Audio Engine

1. Implement AudioCapture (microphone, system audio, mixed)
2. Implement VAD with silero-vad
3. Integrate Whisper sidecar for transcription
4. Implement TranscriptBuffer
5. Implement QuestionDetector (Manual, Automatic, Hybrid)
6. Implement transcript cleanup
7. Write audio engine tests with mock audio

## Phase 5: Overlay

1. Implement transparent, always-on-top Electron window
2. Implement click-through mode
3. Implement Markdown rendering with React Markdown
4. Implement streaming token display
5. Implement drag, resize, opacity
6. Implement theme system (Dark, Light, AMOLED)
7. Implement overlay state persistence
8. Write overlay component tests

## Phase 6: Hotkeys & Settings

1. Implement GlobalHotkeyService with configurable shortcuts
2. Implement Settings window with category navigation
3. Implement Settings search
4. Implement hotkey conflict detection
5. Implement live settings application
6. Implement settings import/export
7. Write hotkey and settings tests

## Phase 7: Vision

1. Implement ScreenshotService (manual capture only)
2. Implement image preprocessing and sizing
3. Implement screenshot attachment to prompt
4. Implement screenshot cleanup
5. Write vision tests

## Phase 8: Sessions & Integration

1. Implement SessionManager lifecycle
2. Implement session persistence
3. Implement session export (Markdown, JSON)
4. Integrate all services through Event Bus
5. Implement Welcome/Onboarding flow
6. Implement Developer Mode
7. Integration tests

## Phase 9: Stealth & Polish

1. Implement hide/restore behavior (taskbar, Alt+Tab)
2. Implement system tray (future)
3. Performance profiling and optimization
4. Memory optimization
5. Startup time optimization

## Phase 10: Testing & Release

1. End-to-end testing with Playwright
2. Performance benchmarking
3. Windows packaging with Electron Builder
4. Code signing (if applicable)
5. Changelog and release notes
6. Documentation finalization

---

# Appendix A: Document Cross-Reference Matrix

| Topic | README | RULES | GUIDELINES | OVERVIEW | ARCHITECTURE | ROADMAP | AUDIO | DECISIONS | FEATURES | HOTKEYS | OVERLAY | PROMPTS | PROVIDERS | SETTINGS | STEALTH | UI_UX |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Folder Structure | ✓ | - | ✓ | - | ✓ | - | - | - | - | - | - | - | - | - | - | - |
| Audio Pipeline | ✓ | ✓ | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | - | - | - | - | ✓ | - | - |
| Provider Interface | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | - | ✓ | ✓ | - | - | ✓ | ✓ | ✓ | - | - |
| Prompt Hierarchy | ✓(system) | - | - | - | - | - | - | ✓ | - | - | ✓ | ✓ | - | - | - | - |
| Send Modes | ✓ | - | - | ✓ | - | ✓ | ✓ | - | ✗(no hybrid) | - | - | - | - | - | - | ✓ |
| Hotkeys | ✓ | ✓ | - | ✓ | ✓ | - | - | ✓ | ✓ | ✓ | ✓ | - | - | ✓ | ✓ | - |
| Security | - | ✓ | ✓ | - | ✓ | - | - | ✓ | - | - | - | - | - | ✓ | ✓ | - |
| Error Handling | - | ✓ | ✓ | - | ✓ | - | ✓ | - | ✓ | - | - | - | ✓ | - | - | ✓ |
| Testing | - | ✓ | ✓ | - | - | ✓ | - | - | - | - | - | - | - | - | - | - |

✓ = Documented, ✗ = Missing/Gapped, - = Not Applicable

---

# Appendix B: Priority Matrix for Resolution

| Priority | Item | Blocks |
|---|---|---|
| P0 | Resolve folder structure conflict | Phase 1 scaffolding |
| P0 | Decide prompt hierarchy approach | Phase 6 prompt engine |
| P0 | Document Whisper integration strategy | Phase 4 audio engine |
| P0 | Add Electron security specification | Phase 1 scaffolding |
| P1 | Define Request Router formally | Phase 2 provider layer |
| P1 | Decide API key storage approach | Phase 1 configuration |
| P1 | Update FEATURES.md with Hybrid Mode | Phase 4 audio engine |
| P2 | Fill prompt templates | Phase 6 prompt engine |
| P2 | Define testing strategy | Phase 10 testing |
| P2 | Define IPC channel specification | Phase 1 infrastructure |
| P2 | Add error taxonomy | Phase 8 integration |
| P3 | Define CI/CD pipeline | Phase 10 release |
| P3 | Define versioning strategy | Phase 10 release |
| P3 | Define dependency evaluation criteria | Ongoing |

---

*This review should be treated as a living document. Update it as architectural decisions are made and questions are answered.*
