# HOTKEYS.md

# Global Hotkey Design

## Philosophy

Keyboard-first.

Users should rarely need the mouse.

Every important workflow should be accessible using configurable Ctrl-based shortcuts.

---

# Default Hotkeys

Ctrl + \

Show / Hide Overlay

---

Ctrl + Enter

Send Transcript

---

Ctrl + S

Capture Screenshot + Attach

---

Ctrl + M

Toggle Send Mode

Manual

↓

Automatic

↓

Hybrid

---

Ctrl + R

Start / Stop Session

---

Ctrl + L

Clear Current Session

---

Ctrl + D

Toggle Developer Mode

---

Ctrl + ,

Open Settings

---

# Customization

Every shortcut must be configurable.

Users may disable shortcuts individually.

Conflicting shortcuts should be detected before saving.

---

# Global Registration

Hotkeys should work regardless of which application is focused.

They should unregister cleanly when Relay exits.

---

# Overlay Behavior

Hide shortcut

Should:

Hide window

Remove taskbar entry

Remove Alt+Tab entry

Continue background session

Restore shortcut

Should:

Restore previous position

Restore opacity

Restore size

Continue existing session

---

# Session Shortcuts

Starting a session should never require opening Settings.

One shortcut should be sufficient.

---

# Screenshot Shortcut

The screenshot shortcut immediately:

Captures

↓

Attaches to current request

↓

Optionally sends immediately (configurable)

Users may choose:

Capture only

or

Capture + Send

---

# Future Shortcuts

Microphone toggle

System audio toggle

Switch provider

Switch prompt profile

Increase font size

Decrease font size

Opacity adjustment

These are optional future additions.

---

# Design Principle

Hotkeys should become muscle memory.

The user should never need to remember more than a handful of shortcuts.