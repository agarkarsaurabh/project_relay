# PROJECT_STRUCTURE.md

> **This is the single source of truth for Project Relay's folder structure.**
>
> All other documents must reference this file. No document may define a conflicting folder structure.
>
> Last updated: 2026-07-25

---

# 1. Design Principles

- **Flat over nested:** Avoid deep directory trees. Two levels maximum within any module.
- **Process-aligned:** Main process and renderer process code are strictly separated.
- **One package for MVP:** No monorepo. No `packages/` directory. All code lives in one installable application.
- **Feature folders over type folders:** Group related files by feature, not by file type.
- **Shared types live in `shared/`:** Types used across processes go in `src/shared/`.

---

# 2. Root Structure

```
InterviewAssistant/
├── src/                          # All application source code
├── prompts/                      # Prompt template files (Markdown)
├── docs/                         # Architecture and feature specifications
├── resources/                    # Electron Builder assets (icons, installers)
├── tests/                        # End-to-end and integration tests
├── .vscode/                      # Editor settings
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── electron-builder.yml
├── .eslintrc.cjs
├── .prettierrc
├── vitest.config.ts
├── .gitignore
├── .env.example                  # Environment variable template (no secrets)
├── README.md
├── PROJECT_RULES.md
├── PROJECT_STRUCTURE.md          # This file
├── ENGINEERING_GUIDELINES.md
├── OVERVIEW.md
├── ARCHITECTURE.md
├── ROADMAP.md
├── SECURITY.md
├── TESTING.md
├── TRANSCRIPTION.md
└── ARCHITECTURE_REVIEW.md
```

---

# 3. Source Structure

```
src/
├── main/                         # Electron main process
│   ├── main.ts                   # Application entry point
│   ├── preload.ts                # Preload script (contextBridge)
│   │
│   ├── services/                 # Business logic services
│   │   ├── audio.service.ts
│   │   ├── config.service.ts
│   │   ├── hotkey.service.ts
│   │   ├── ipc.service.ts
│   │   ├── logger.service.ts
│   │   ├── secret.service.ts
│   │   ├── session.service.ts
│   │   ├── screenshot.service.ts
│   │   └── window.service.ts
│   │
│   ├── providers/                # AI provider implementations
│   │   ├── provider.interface.ts
│   │   ├── provider-manager.ts
│   │   ├── request-router.ts
│   │   ├── openai-compatible.provider.ts
│   │   ├── gemini.provider.ts
│   │   └── omniroute.provider.ts
│   │
│   ├── engines/                  # Core processing engines
│   │   ├── prompt.engine.ts
│   │   ├── transcript.buffer.ts
│   │   └── question.detector.ts
│   │
│   └── events/                   # Event bus and type definitions
│       ├── event-bus.ts
│       └── event-types.ts
│
├── renderer/                     # React renderer process
│   ├── index.html                # HTML entry point
│   ├── main.tsx                  # React entry point
│   ├── App.tsx                   # Root component
│   │
│   ├── components/               # React components
│   │   ├── overlay/              # Overlay window components
│   │   │   ├── Overlay.tsx
│   │   │   ├── StatusBar.tsx
│   │   │   ├── ResponseView.tsx
│   │   │   └── StreamingText.tsx
│   │   ├── settings/             # Settings window components
│   │   │   ├── Settings.tsx
│   │   │   ├── GeneralSettings.tsx
│   │   │   ├── ProviderSettings.tsx
│   │   │   ├── AudioSettings.tsx
│   │   │   ├── OverlaySettings.tsx
│   │   │   ├── HotkeySettings.tsx
│   │   │   ├── PromptSettings.tsx
│   │   │   └── DeveloperSettings.tsx
│   │   ├── welcome/              # First-launch onboarding
│   │   │   └── Welcome.tsx
│   │   └── developer/            # Developer Mode panels
│   │       └── DeveloperPanel.tsx
│   │
│   ├── hooks/                    # React hooks
│   │   ├── useOverlay.ts
│   │   ├── useSession.ts
│   │   ├── useSettings.ts
│   │   ├── useStreaming.ts
│   │   └── useHotkeys.ts
│   │
│   ├── stores/                   # Zustand state stores
│   │   ├── session.store.ts
│   │   ├── settings.store.ts
│   │   ├── overlay.store.ts
│   │   └── provider.store.ts
│   │
│   ├── lib/                      # Renderer-side utilities
│   │   └── ipc-client.ts         # Typed IPC invoke wrapper
│   │
│   └── styles/                   # Global styles
│       ├── globals.css
│       ├── themes/
│       │   ├── dark.css
│       │   ├── light.css
│       │   └── amoled.css
│       └── components/
│
└── shared/                       # Types and constants shared across processes
    ├── types/
    │   ├── provider.types.ts
    │   ├── session.types.ts
    │   ├── config.types.ts
    │   ├── audio.types.ts
    │   ├── prompt.types.ts
    │   ├── ipc.types.ts
    │   ├── event.types.ts
    │   └── common.types.ts
    └── constants/
        ├── ipc-channels.ts
        ├── event-names.ts
        ├── defaults.ts
        └── errors.ts
```

---

# 4. Prompt Templates Structure

```
prompts/
├── system.md                     # Base system prompt (always included)
├── roles/
│   ├── interview.md              # Interview assistant role
│   ├── assistant.md              # General assistant role
│   └── coding.md                 # Coding interview role
├── domains/
│   ├── data-engineering.md
│   ├── backend.md
│   ├── frontend.md
│   ├── devops.md
│   └── ai-ml.md
└── specializations/
    ├── azure.md
    ├── databricks.md
    ├── pyspark.md
    ├── sql.md
    ├── llm.md
    ├── rag.md
    ├── langchain.md
    └── azure-openai.md
```

See [PROMPTS.md](PROMPTS.md) for the prompt composition hierarchy.

---

# 5. Documentation Structure

```
docs/
├── AUDIO.md
├── DECISIONS.md
├── FEATURES.md
├── HOTKEYS.md
├── OVERLAY.md
├── PROMPTS.md
├── PROVIDERS.md
├── SETTINGS.md
├── STEALTH.md
└── UI_UX.md
```

Root-level documents (this file, SECURITY.md, TESTING.md, TRANSCRIPTION.md) are referenced from README.md.

---

# 6. Test Structure

```
tests/
├── unit/                         # Unit tests (mirrors src/ structure)
│   ├── services/
│   ├── providers/
│   ├── engines/
│   └── shared/
├── integration/                  # Integration tests
│   ├── ipc.test.ts
│   ├── provider-pipeline.test.ts
│   └── config-migration.test.ts
├── e2e/                          # End-to-end tests (Playwright)
│   ├── overlay.spec.ts
│   ├── settings.spec.ts
│   └── session.spec.ts
└── fixtures/                     # Test data and mocks
    ├── audio/
    ├── configs/
    └── prompts/
```

---

# 7. File Naming Rules

| Category | Convention | Example |
|---|---|---|
| TypeScript files | camelCase | `provider-manager.ts` |
| React components | PascalCase | `Overlay.tsx` |
| Test files | `*.test.ts` or `*.spec.ts` | `config.service.test.ts` |
| Style files | camelCase | `globals.css` |
| Prompt templates | kebab-case | `data-engineering.md` |
| Config files | Tool convention | `.eslintrc.cjs` |
| Documentation | UPPER_SNAKE_CASE | `SECURITY.md` |

---

# 8. Import Rules

```typescript
// ✅ Allowed: Absolute imports within src/
import { EventBus } from '@/events/event-bus';
import { ProviderManager } from '@/providers/provider-manager';
import { SessionStore } from '@/stores/session.store';

// ✅ Allowed: Shared types
import { ProviderConfig } from '@/shared/types/config.types';

// ❌ Forbidden: Relative chains deeper than one level
import { something } from '../../../providers/provider-manager';

// ❌ Forbidden: Main process importing renderer code
import { Overlay } from '@/renderer/components/overlay/Overlay';

// ❌ Forbidden: Renderer importing main process services
import { ConfigService } from '@/main/services/config.service';
```

---

# 9. Process Boundary Rules

| What | Main Process | Renderer Process |
|---|---|---|
| Business logic | ✅ All services | ❌ Never |
| File system access | ✅ ConfigService only | ❌ Never |
| Global hotkeys | ✅ HotkeyService | ❌ Never |
| Window management | ✅ WindowService | ❌ Never |
| AI providers | ✅ ProviderManager | ❌ Never |
| Audio capture | ✅ AudioService | ❌ Never |
| Screenshots | ✅ ScreenshotService | ❌ Never |
| UI rendering | ❌ Never | ✅ React components |
| User input handling | ❌ Never | ✅ Components + hooks |
| State display | ❌ Never | ✅ Zustand stores |

---

# 10. Adding New Files

When adding a new file:

1. Determine which process it belongs to (main or renderer).
2. Determine which module it belongs to (services, providers, engines, etc.).
3. Follow the naming conventions in Section 7.
4. Use absolute imports from `@/` root alias.
5. Add shared types to `src/shared/types/`.
6. Add shared constants to `src/shared/constants/`.
7. Never create a file that crosses the process boundary.
