# PROMPTS.md

# Prompt Engine

## Overview

The Prompt Engine is responsible for constructing every request sent to an AI provider.

The rest of the application never builds prompts directly.

Every request flows through the Prompt Engine, which combines:

- User input (transcript, screenshots)
- Session context
- Hierarchical prompt composition
- Provider capabilities

This makes the application provider-independent and keeps prompt engineering centralized.

See [PROJECT_STRUCTURE.md](../PROJECT_STRUCTURE.md) for the prompt template folder structure.

---

# Goals

The Prompt Engine should:

- Produce high-quality prompts through hierarchical composition
- Be provider agnostic
- Be modular (each layer is independently replaceable)
- Be easily customizable (Markdown templates)
- Support streaming
- Support vision
- Support future tool calling
- Minimize unnecessary tokens

---

# Prompt Hierarchy

The official composition hierarchy:

```
System (always included)
    ↓
Role (interview / assistant / coding)
    ↓
Domain (data-engineering / backend / frontend / devops / ai-ml)
    ↓
Specialization (azure / databricks / pyspark / sql / llm / rag / langchain / azure-openai)
```

## Composition Rules

1. **System** is always included. It defines the base assistant behavior.
2. **Role** overrides or extends system behavior for a specific use case.
3. **Domain** adds domain-specific knowledge and instructions.
4. **Specialization** adds technology-specific guidance.

## Layer Merging Strategy

Each layer is loaded as a Markdown file. The Prompt Engine concatenates layers in order:

```
[system.md content]
---
[role content]
---
[domain content]
---
[specialization content]
```

The `---` separator prevents instruction conflicts between layers.

## Minimum and Maximum Layers

- **Minimum:** System only (for general-purpose use)
- **Maximum:** System + Role + Domain + Specialization (for targeted interview prep)

## Example Compositions

| Use Case | System | Role | Domain | Specialization |
|---|---|---|---|---|
| General Q&A | ✓ | — | — | — |
| Interview prep | ✓ | interview | — | — |
| Coding interview | ✓ | interview | — | coding |
| Azure Databricks interview | ✓ | interview | data-engineering | databricks |
| PySpark coding test | ✓ | coding | data-engineering | pyspark |
| LLM system design | ✓ | interview | ai-ml | llm |
| RAG implementation question | ✓ | coding | ai-ml | rag |

---

# Prompt Pipeline

```
Request (transcript + screenshot + profile)
        │
        ▼
Session Context (previous Q&A, session history)
        │
        ▼
Prompt Layers:
  1. system.md (always loaded)
  2. roles/{role}.md (if role selected)
  3. domains/{domain}.md (if domain selected)
  4. specializations/{specialization}.md (if specialization selected)
        │
        ▼
Provider Capabilities (streaming, vision, etc.)
        │
        ▼
Vision Context (optional screenshot attachment)
        │
        ▼
Formatting Rules (short, structured, readable)
        │
        ▼
Final Prompt → RequestRouter → ProviderManager
```

---

# Prompt Layers (Detailed)

## System Prompt

**File:** `prompts/system.md`

The system prompt defines overall assistant behavior. It is ALWAYS included.

Responsibilities:

- Define the assistant's personality (professional, concise, technical)
- Set response formatting rules
- Define safety boundaries
- Include prompt injection defense
- Set language and tone

The system prompt should remain mostly static across profile changes.

## Role

**Files:** `prompts/roles/{role}.md`

Roles define the assistant's perspective and interaction style.

Available roles:

| Role | Purpose |
|---|---|
| interview | Technical interview assistant — concise, accurate, example-driven |
| coding | Code-focused assistant — correctness-first, includes complexity analysis |
| assistant | General professional assistant — balanced, adaptive |

## Domain

**Files:** `prompts/domains/{domain}.md`

Domains add subject-matter expertise.

Available domains:

| Domain | Focus |
|---|---|
| data-engineering | Pipelines, ETL, Spark, Databricks, data modeling |
| backend | APIs, microservices, databases, system design |
| frontend | React, performance, accessibility, state management |
| devops | CI/CD, containers, cloud infrastructure, monitoring |
| ai-ml | ML pipelines, LLMs, embeddings, RAG, fine-tuning |

## Specialization

**Files:** `prompts/specializations/{specialization}.md`

Specializations provide technology-specific guidance.

Available specializations:

| Specialization | Focus |
|---|---|
| azure | Azure services, ARM templates, Azure CLI |
| databricks | Databricks notebooks, Unity Catalog, Delta Lake |
| pyspark | PySpark APIs, transformations, optimizations |
| sql | Advanced SQL, window functions, CTEs, optimization |
| llm | LLM architecture, prompting, evaluation, deployment |
| rag | RAG pipelines, chunking, retrieval, embeddings |
| langchain | LangChain framework, chains, agents, tools |
| azure-openai | Azure OpenAI Service, deployment, quotas, regions |

---

# Prompt Components

Every final prompt consists of these sections:

| Section | Source | Required |
|---|---|---|
| System Instructions | system.md + role + domain + specialization | Yes |
| Session Context | Previous Q&A from SessionService | No (first turn) |
| Current Transcript | TranscriptBuffer | Yes |
| Current Screenshot | ScreenshotService | No (if no screenshot) |
| Formatting Rules | Built into system prompt | Yes |
| Provider Optimizations | PromptEngine internal | Conditional |

---

# Prompt Variables

Supported template variables:

| Variable | Description | Example |
|---|---|---|
| `{{transcript}}` | Current transcript text | "What is Delta Lake?" |
| `{{question}}` | Detected question | "What is Delta Lake?" |
| `{{session_history}}` | Previous Q&A pairs | Formatted conversation |
| `{{provider_name}}` | Current provider | "openai" |
| `{{model_name}}` | Current model | "gpt-4" |
| `{{profile_name}}` | Active profile | "interview + data-engineering" |
| `{{timestamp}}` | Current ISO timestamp | "2026-07-25T10:30:00Z" |

Variables are resolved at prompt build time, not stored in templates.

---

# Prompt Templates

## File Format

Templates are stored as Markdown. The file format:

```markdown
# Role/Domain/Specialization Name

Brief description of what this layer adds.

---

## Instructions

- Instruction 1
- Instruction 2
- Instruction 3

## Behavior

Describe how the assistant should behave with this layer active.

## Formatting

Any format-specific rules for this layer.
```

## File Location

See [PROJECT_STRUCTURE.md](../PROJECT_STRUCTURE.md) Section 4 for the complete folder hierarchy.

```
prompts/
├── system.md
├── roles/
│   ├── interview.md
│   ├── assistant.md
│   └── coding.md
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

---

# Custom Profiles

Users may:

- Create
- Edit
- Duplicate
- Delete
- Export
- Import

custom prompt profiles.

Custom profiles follow the same Markdown format.

Relay should validate templates before use (required sections, minimum content).

---

# Token Optimization

The Prompt Engine minimizes unnecessary tokens:

- Avoid repeated system prompts
- Avoid repeated instructions
- Summarize old session history
- Send only what is necessary
- Use context window management for long sessions

---

# Context Window Management

Large sessions require context management:

```
[Recent messages (full detail)]
+
[Session summary (compressed history)]
```

Instead of:

```
[Entire session history (grows forever)]
```

The threshold is configurable (default: summarize after 10 Q&A pairs).

---

# Vision Prompting

When a screenshot is attached:

```
<image>
[Base64-encoded screenshot]
</image>

<user-transcript>
[Current transcript]
</user-transcript>

<current-question>
[Detected question]
</current-question>
```

Vision prompts include:

- The screenshot
- Current transcript
- Current question
- Active profile

Never send screenshots alone unless explicitly requested.

---

# Provider Optimizations

The Prompt Engine may apply provider-specific optimizations:

| Provider | Optimization |
|---|---|
| Gemini | Reduce repetition, shorter system prompt |
| Claude | Allow longer reasoning, more examples |
| Groq | Prefer concise outputs, shorter responses |
| OpenAI | Standard formatting, balanced detail |

These optimizations belong only inside the Prompt Engine.

---

# Prompt Engine Events

| Event | When |
|---|---|
| PromptCreated | Prompt successfully built |
| PromptSent | Prompt sent to provider |
| PromptCancelled | User cancelled before sending |
| PromptFailed | Prompt build or send failed |
| PromptCompleted | Provider response complete |

These events allow Developer Mode and future plugins to observe prompt generation.

---

# Security

The Prompt Engine includes prompt injection defense:

- User content is wrapped in XML tags
- System prompt instructs the model to treat user content as data
- Transcript content is never interpreted as instructions

See [SECURITY.md](../SECURITY.md) Section 8 for the full prompt injection defense specification.

---

# Design Principle

Prompt engineering belongs in one place.

No other component constructs prompts.

This ensures consistency, maintainability, and easier future improvements.
