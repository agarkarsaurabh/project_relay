# UI_UX.md

# User Interface & User Experience Specification

## Overview

Project Relay is designed around one philosophy:

> The user should interact with their work, not with Relay.

The application should remain lightweight, distraction-free, keyboard-first, and feel like a native Windows utility rather than a traditional Electron application.

Every UI decision should prioritize speed, clarity, and simplicity.

---

# Design Principles

The interface should be:

- Minimal
- Fast
- Predictable
- Keyboard-first
- Accessible
- Consistent
- Professional

Avoid unnecessary visual effects.

Avoid decorative elements.

Avoid large empty spaces.

Avoid unnecessary clicks.

---

# Overall Experience

Launching Relay should feel instant.

The user should be able to:

Launch

↓

Start Session

↓

Talk

↓

Receive streamed responses

↓

Hide Relay

↓

Continue working

Everything should happen with almost no mouse interaction.

---

# Visual Style

Modern desktop application.

Inspired by:

- Raycast
- Linear
- Visual Studio Code
- Windows 11 Fluent Design

Not inspired by:

- Discord
- Slack
- WhatsApp
- ChatGPT
- Messenger

Relay is not a chat application.

---

# Color Philosophy

Default:

Dark Theme

Future:

Light

AMOLED

High Contrast

Colors should communicate status instead of decoration.

Example:

Green

Connected

Blue

Listening

Yellow

Processing

Red

Error

Grey

Idle

---

# Typography

Simple.

Readable.

Use system fonts whenever practical.

Avoid decorative fonts.

Support:

- Adjustable font size
- Adjustable line spacing

---

# Layout

The application contains very few screens.

Main Screens:

Welcome

Overlay

Settings

Developer Mode

About

No complex navigation hierarchy.

---

# Welcome Screen

Shown only during first launch.

Collect:

Provider

Endpoint (if required)

API Key

Model

Test Connection

Finish

The user should complete setup within one minute.

---

# Overlay

Primary interface.

Displays:

Question

↓

Answer

↓

Status Bar

No avatars.

No message bubbles.

No timestamps.

No typing indicators.

No conversation cards.

---

# Status Bar

Small.

Unobtrusive.

Displays:

Current Provider

Current Model

Session State

Send Mode

Connection Status

Latency (optional)

Developer Mode may expose additional information.

---

# Settings Window

Organized using categories.

General

Providers

Models

Audio

Overlay

Hotkeys

Prompt Profiles

Developer

Include instant search.

Avoid deep nesting.

---

# Session Experience

Starting a session should require one action.

Stopping a session should require one action.

The current state should always be obvious.

Examples:

Listening

Processing

Streaming

Paused

Disconnected

---

# Loading States

Avoid spinners whenever possible.

Prefer progress text.

Examples:

Connecting...

Listening...

Generating...

Streaming...

Ready

---

# Notifications

Keep notifications minimal.

Only notify for:

Connection failure

Missing API key

Audio unavailable

Provider disconnected

Update available (future)

Avoid notification spam.

---

# Keyboard Navigation

Everything should be keyboard accessible.

Every action should have a configurable shortcut.

Mouse interaction should always remain optional.

---

# Mouse Interaction

The overlay supports:

Move

Resize

Select text

Copy

Right Click Menu (future)

Nothing else should require the mouse.

---

# Animations

Animations should be subtle.

Examples:

Fade

Slide

Opacity

Avoid:

Bounce

Zoom

Elastic

Fancy transitions

Animations should never delay interaction.

---

# Responsiveness

Overlay updates immediately.

Streaming updates incrementally.

The UI should never freeze while waiting for AI responses.

---

# Error Experience

Errors should be understandable.

Bad:

Unknown Error

Good:

Gemini API returned 401.

Please verify your API key.

Include:

Retry

Open Settings

Copy Error

when appropriate.

---

# Accessibility

Support:

Keyboard navigation

High contrast themes

Scalable fonts

Screen readers (future)

---

# Future UI Ideas

Compact Overlay

Floating Mini Mode

Presentation Mode

Split Layout

Pinned Answers

Docked Sidebar

Workspace Layouts

These are future enhancements.

---

# Design Principle

Every UI element must answer:

"Does this help the user complete their task faster?"

If not,

remove it.