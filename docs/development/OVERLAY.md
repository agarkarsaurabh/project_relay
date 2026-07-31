# OVERLAY.md

# Overlay Engine

## Philosophy

The overlay is the only interface the user should regularly interact with.

It should feel lightweight, responsive, and almost invisible until needed.

The overlay should never resemble a messaging application.

---

# Responsibilities

Display streamed AI responses.

Display status.

Display current mode.

Display provider connection state.

Render Markdown.

Support transparency.

Support click-through mode.

---

# Layout

Minimal.

Preferred layout:

Question

↓

Divider

↓

Answer

↓

Small status bar

The overlay should avoid unnecessary visual clutter.

---

# Status Bar

Displays:

Current Provider

Current Model

Session State

Current Send Mode

Latency (optional)

Microphone state

Developer Mode may expose additional information.

---

# Streaming

Responses should appear token-by-token.

Never wait for the complete answer.

---

# Themes

Dark (default)

Light

AMOLED

Future custom themes.

---

# Customization

Opacity

Font Size

Width

Height

Position

Corner Radius

Padding

Line Spacing

Maximum Width

---

# Markdown Support

Supported:

Lists

Bold

Italic

Inline Code

Code Blocks

Tables

Links

Avoid excessive formatting.

---

# Click Through Mode

When enabled:

Mouse clicks pass through the overlay.

Keyboard shortcuts continue functioning.

---

# Always On Top

Configurable.

Default:

Enabled.

---

# Resize

Users may resize.

Minimum dimensions should prevent unreadable layouts.

---

# Persistence

Overlay position

Overlay size

Opacity

Theme

Visibility

should all persist across restarts.

---

# Performance

Rendering should remain smooth during streaming.

Avoid full re-renders.

Only update changed content.

---

# Future Enhancements

Pinned answers

Multiple layouts

Compact mode

Split mode

Floating mini overlay

Multi-monitor support

These features are not required for MVP.

---

# Design Principle

The overlay should always prioritize readability over decoration.

Every pixel should serve a purpose.