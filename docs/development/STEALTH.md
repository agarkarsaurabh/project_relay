# STEALTH.md

# Stealth System

## Overview

The Stealth System controls how Project Relay behaves while visible, hidden, and during active sessions.

Stealth Mode is intended to reduce on-screen distraction while allowing the application to continue operating normally.

Stealth Mode is NOT intended to bypass operating system security, conceal running processes from the operating system, or interfere with security software.

The system should rely only on documented Windows and Electron capabilities.

---

# Design Goals

Stealth Mode should be:

- Instant
- Reliable
- Lightweight
- Predictable
- Reversible
- Non-destructive

Entering or leaving Stealth Mode should never interrupt an active session.

---

# Modes

Project Relay supports three visibility modes.

## Visible

Default mode.

Features:

- Overlay visible
- Clickable (or Click Through)
- Always On Top (optional)
- Streaming responses visible
- Session active

---

## Hidden

The overlay window is removed.

The application continues running.

Features:

- No taskbar entry
- No Alt + Tab entry
- Background services continue
- Audio continues (if session active)
- Provider connection remains active
- Session remains active

The user restores the overlay using the configured hotkey.

---

## Closed

Relay exits completely.

Features:

- Session ends
- Audio stops
- Provider disconnects
- Overlay destroyed
- Configuration saved

---

# Hide Behavior

When the Hide shortcut is pressed:

Save overlay state

↓

Hide overlay window

↓

Remove taskbar entry

↓

Continue background services

↓

Wait for restore shortcut

No application restart should occur.

---

# Restore Behavior

When restored:

Restore previous

- Position
- Size
- Opacity
- Theme
- Session

Streaming should continue if still active.

---

# Background Services

The following continue while hidden:

Audio Service

Provider Service

Session Service

Configuration Service

Hotkey Service

The following stop:

Overlay Rendering

Overlay Animation

Overlay Interaction

---

# Session Continuity

Hiding the overlay must never:

End the session

Disconnect the provider

Lose transcript

Clear responses

Lose screenshots

The user experience should feel seamless.

---

# Click Through

Relay supports Click Through Mode.

When enabled:

Mouse clicks pass through the overlay.

Keyboard shortcuts remain active.

Click Through should be toggleable without restarting.

---

# Always On Top

Supported.

Configurable.

Should persist between launches.

---

# Overlay Transparency

Supported.

Opacity is configurable.

Opacity changes should apply immediately.

---

# Taskbar Behavior

When hidden:

Relay should not appear as a normal application window.

The overlay window should be removed from the taskbar.

When restored:

The taskbar entry should return automatically if configured.

---

# Alt + Tab

Hidden overlay windows should not appear in Alt + Tab.

Visible overlays may optionally be excluded from Alt + Tab based on configuration.

---

# System Tray

Future feature.

If enabled:

Relay may minimize to the system tray instead of exiting.

Users may disable tray behavior.

---

# Multi Monitor

Future versions should remember overlay position separately for each monitor configuration.

---

# Overlay State

Persist:

Visible

Hidden

Opacity

Position

Size

Theme

Click Through

Always On Top

Restore these automatically.

---

# Performance

Hide

Target:

< 100 ms

Restore

Target:

< 100 ms

No visible lag should occur.

---

# Security

Relay does not attempt to:

Hide running processes.

Modify Windows internals.

Bypass security software.

Interfere with antivirus.

Inject into other applications.

Hook operating system APIs beyond standard Electron capabilities.

The project intentionally avoids undocumented techniques.

---

# Event System

The Stealth System publishes events.

Examples:

OverlayHidden

OverlayShown

ClickThroughEnabled

ClickThroughDisabled

OverlayMoved

OverlayResized

Other modules subscribe to these events.

---

# Service Responsibilities

Overlay Service

Responsible for:

Visibility

Opacity

Window State

Click Through

Position

Window Manager

Responsible for:

Native Electron window operations.

Business logic should remain outside the Window Manager.

---

# Future Ideas

Presentation Mode

Focus Mode

Auto Hide after inactivity

Workspace Profiles

Per-monitor overlay layouts

These features are not required for MVP.

---

# Design Principle

Stealth Mode exists to reduce visual presence without interrupting the user's workflow.

The application should feel invisible while remaining fully functional.