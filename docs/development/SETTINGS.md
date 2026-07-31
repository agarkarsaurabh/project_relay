# SETTINGS.md

# Settings System

## Overview

The Settings system is the single source of truth for all user-configurable behavior in Project Relay.

Settings should be simple for normal users while remaining powerful enough for advanced users.

Every setting must be configurable through the UI.

The underlying configuration is stored locally in a single versioned JSON file.

The Settings UI should edit the same configuration file. No duplicate configuration sources should exist.

**Secrets (API keys) are stored separately in Windows Credential Manager.** See [SECURITY.md](../SECURITY.md) §4.

---

# Design Goals

The Settings system should be:

- Fast
- Predictable
- Easy to understand
- Versioned
- Extensible
- Local-first

---

# Configuration File

**Location (Windows):** `%LOCALAPPDATA%/ProjectRelay/config.json`

Configuration file contains: preferences, provider endpoints, model selections, overlay settings, hotkey bindings.

Configuration file does NOT contain: API keys, tokens, secrets.

API keys are stored in Windows Credential Manager via SecretService.

---

# Configuration Version

Every configuration file contains a version.

```json
{
    "configVersion": 1
}
```

Future releases should migrate older versions automatically.

Users should never lose their configuration because of an update.

---

# Categories

Settings are grouped into logical sections.

- General
- Providers
- Models
- Audio
- Overlay
- Hotkeys
- Prompts
- Sessions
- Developer

---

# General

Contains:

- Application Theme (dark, light, amoled)
- Launch on Startup
- Start Minimized
- Check for Updates (Future)
- Language (Future)
- Developer Mode toggle

---

# Providers

Contains:

- Selected Provider
- Provider Endpoint
- **API Key** (stored via SecretService — configuration stores only a reference key)
- Organization (Optional)
- Timeout
- Retry Count
- Streaming Enabled toggle
- Provider Validation
- Connection Test

**API Key is never stored in config.json.** When the user enters an API key, it is saved to Windows Credential Manager via SecretService. The config.json stores only a reference (e.g., `provider:openai:apiKey`).

---

# Models

Each provider may expose multiple models.

Relay supports selecting:

- Default Text Model
- Vision Model
- Reasoning Model (Future)
- Fallback Model (Future)

Model selection should update dynamically after connecting to a provider.

---

# Audio

Contains:

- Audio Source (System Audio, Microphone, Mixed)
- Transcription Model (tiny, base, small, medium, large-v3)
- VAD Sensitivity
- Silence Threshold (500ms, 750ms, 1000ms, 1500ms)
- Noise Suppression (Future)
- Echo Cancellation (Future)
- Send Mode (Manual, Automatic, Hybrid)

---

# Overlay

Contains:

- Opacity
- Always On Top
- Click Through
- Font Size
- Maximum Width
- Theme
- Corner Radius
- Padding
- Animation Speed (if enabled)
- Window Position
- Window Size
- Overlay Preview

---

# Hotkeys

Contains:

- Show / Hide
- Start Session
- Send
- Screenshot
- Toggle Mode
- Developer Mode
- Settings
- Clear Session
- Microphone toggle (Future)

Users may assign custom shortcuts.

Relay should prevent duplicate assignments.

---

# Prompts

Contains:

- Default Profile (system, role, domain, specialization selection)
- Custom Profiles
- Prompt Import
- Prompt Export
- Profile Preview
- Profile Description

Future: Profile Marketplace.

---

# Sessions

Contains:

- Session Storage Location
- Maximum Session History
- Auto Cleanup
- Export Format
- Timestamp Format

Future Cloud Sync (Disabled by Default).

---

# Developer

Contains:

- Developer Mode
- Debug Overlay
- API Logs
- Latency Metrics
- Request Payload Preview
- Response Preview
- Transcript Preview
- Structured Logging
- Performance Metrics

---

# Search

The Settings window should include instant search.

Example:

Typing `"opacity"` → immediately locate Overlay → Opacity

Typing `"gemini"` → locate Provider Settings

Typing `"audio"` → locate Audio Settings

---

# State Flow

```
UI (Settings window)
    │
    ▼
Settings Store (Zustand — editing state)
    │
    ▼
Validation (zod schema per category)
    │
    ▼
ConfigService (main process — applies and persists)
    │
    ├── config.json (non-secret preferences)
    └── SecretService (API keys → Windows Credential Manager)
    │
    ▼
EventBus: ConfigurationChanged (notifies subscribers)
```

The UI never modifies configuration directly.

---

# Validation

Invalid settings should never be saved.

| Scenario | Action |
|---|---|
| Invalid Endpoint | Show validation message. Do not save. |
| Duplicate Hotkey | Warn user. Prevent save. |
| Missing API Key | Allow save. Warn during connection test. |

---

# Reset

Users may reset:

- Entire configuration
- Individual categories

Confirmation is required.

---

# Import

Users may import configuration.

Supported format: JSON

Imported configuration must pass validation before replacing the current configuration.

Imported config with embedded API keys should prompt the user to enter them separately (never accept secrets from import files).

---

# Export

Users may export:

- Complete Configuration (with API key refs, not actual keys)
- Selected Categories

Future encrypted export may be supported.

---

# Live Updates

Whenever possible, Settings should apply immediately.

Examples:

- Opacity
- Font Size
- Theme
- Window Position
- Provider switch
- Hotkeys

Application restart should not be required unless technically necessary.

---

# Events

Configuration changes should publish events:

| Event | When |
|---|---|
| ConfigurationChanged | Any config change |
| ProviderChanged | Provider selection changed |
| ThemeChanged | Theme updated |
| HotkeyChanged | Hotkey binding updated |
| OverlayChanged | Overlay settings updated |

---

# Future Expansion

Potential additions:

- Multiple Profiles
- Workspace Profiles
- Import from Previous Versions
- Encrypted Secrets
- Configuration Templates
- Cloud Backup (Optional)

These features should remain optional.

---

# Design Principles

Settings should make Relay easier to use.

Advanced functionality should remain available without overwhelming new users.

Every setting should answer one question:

"Will a user reasonably want to change this?"
