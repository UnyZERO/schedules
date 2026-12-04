# UnyZERO Schedules — Version 3 (For Professionals) Integration & Polish

Integrate **For Professionals (`w`)** into UnyZERO Schedules with rich-text Scripts (including `.docx` and PDF export), compact Links, a synced Code editor with live preview, a unified **Project Flow** (`Tasks` + `Roadmap`), a dedicated **Scratchpad** (Extra Notes + 5 MB storage cleanup hub), and a transient **Dashboard Word Counter Bar** — while fixing V3 layout/editor bugs and optimizing PC, Tablet, and Mobile ergonomics.

---

### User Review & Critical Decisions

> [!IMPORTANT] All Phase 1 clarifying choices have been confirmed and lock in the design below:

- **Combined Tasks + Roadmap Section**: Named **`Project Flow`** (`✅ Tasks` + `🗺 Roadmap` tabs inside one workspace view).
- **New Uncategorized & Storage Cleanup Section**: Named **`Scratchpad`** (houses uncategorized quick notes/instructions, a live 5 MB storage limit guidance banner, and direct cleanup controls for saved Scripts and Code).
- **Unified `Edit`, `Save`, `Delete` Controls Across Professionals**: Applied consistently across every Professionals module (**Scripts**, **Links**, **Code**, **Project Flow**, **Scratchpad**, **Money**) with compact, touch-friendly controls.
- **Dashboard Word Counter `Paste` Behavior**: Attempts instant clipboard auto-paste (`navigator.clipboard.readText()`) first; if blocked by browser or iframe permissions, smoothly reveals a compact inline paste box without popups or local storage writes.

---

### 1. Overview & Core Concept

- **What It Does**: Adds a third full workspace mode (**`💼 For Professionals`**) alongside `For Study Works` and `For Personal Works`, enabling writers, creators, developers, and freelancers to draft formatted documents, bookmark project links, edit & preview HTML/JS/CSS snippets, track work milestones, monitor finances, and trim storage within the 5 MB offline browser budget.
- **Target Audience & Context**: Knowledge workers, developers, and creators using UnyZERO Schedules offline or online across Desktop (1440px), Tablet (800–1024px), and Mobile (<800px) devices.
- **Key Value**: Brings all professional creation tools into the existing unified PWA shell without breaking backward compatibility with saved Study/Personal user data (`unyzero_v1`), while eliminating V3's menu transparency regressions, code editor newline bug, and oversized mobile cards/buttons.

---

### 2. User Experience & Visual Design

- **Aesthetic Direction & Theme Continuity**: Preserves UnyZERO Schedules' dark glassmorphic surface architecture (`--bg: #050507`, `--p: #101015`, `--rd: #d71f35` crimson accent, `--gn: #3ecf8e` success, `--am: #e0a526` amber warning) with `Orbitron` / `Chakra Petch` display numerals and `Noto Sans Sinhala` body prose.
- **Menu Bar Alpha Parity Fix**: Removes V3's `body.lite` dimming and `backdrop-filter: none` override on the navigation drawer/sidebar so the menu bar keeps the exact same translucent alpha (`rgba(16,16,21,0.9)` / mobile `0.88`) and blur in Professionals mode as in Study and Personal modes.
- **SaaS Dashboard & Zero-Pill Discipline**:
  - Single-elevation containers separated by crisp `1px` hairline borders (`rgba(255,255,255,0.09)`), no nested shadowed card sandwiches, and `tabular-nums` on all counters, file sizes, line numbers, and financial metrics.
  - Compact single-line action buttons (`whitespace-nowrap`) with consistent `Edit (✎)`, `Save (✔ Save)`, and `Delete (🗑)` flows across all sections.
- **Dashboard Word Counter Bar (Professionals Only)**:
  - Anchored as a slim, low-profile horizontal strip at the bottom of the Professionals Dashboard (avoiding excessive width or tall stacking on Tablet and Mobile).
  - Left side features a crisp **white `Paste` CTA button** (`#ffffff` background, dark ink) + optional `Clear (✕)` control.
  - Center/right side displays live **Words** and **Characters** counts (`tabular-nums`) alongside a brief truncated excerpt/trailing preview of the pasted text. Never persisted to `localStorage`.
- **Responsive Optimization (PC / Tablet / Mobile)**:
  - **Scripts**: Split list + sticky formatting toolbar + warm paper sheet (`#e9e7e2`) on Desktop/Tablet; stacks into a compact horizontal/short doc picker + condensed toolbar + comfortable reading/editing padding (`18px–22px`) on Mobile so buttons aren't cramped or oversized.
  - **Links**: Multi-column compact cards on Desktop/Tablet; streamlined slim-height cards on Mobile preserving the left icon square, single-line ellipsis title, and 2-line `word-break: break-all` URL clamp, plus clean inline `Edit` / `Save` / `Pin` / `Delete` actions.
  - **Code**: Synced monospace gutter + editor + Find/Replace bar with right-sized compact controls on Mobile/Tablet so action rows don't balloon vertically.
  - **Project Flow & Scratchpad**: Unified tabbed / sectioned layout keeping mobile touch targets clean (`>= 40px` where primary) without bloated card padding.

---

### 3. Key Product Decisions & Trade-Offs

- **Dedicated `Scratchpad` Storage Management vs. Scattering Warnings**:
  - *Chosen Approach*: Place clear top-of-page 5 MB storage guidance and monthly cleanup reminders inside **Scratchpad**, paired with a direct **Saved Scripts & Code Cleanup List** showing exact KB sizes and 1-click Open/Rename/Delete actions.
  - *Why*: Text scripts and code snippets grow quickly; keeping cleanup right next to uncategorized notes prevents accidental quota exhaustion without cluttering primary writing or coding canvases.
- **Transient Word Counter State vs. Persisted Draft**:
  - *Chosen Approach*: Keep pasted Word Counter content strictly in React component memory, clearing automatically on reload or `Clear`.
  - *Why*: Users paste long external scripts strictly for quick word checks; keeping it ephemeral protects the 5 MB `localStorage` quota and avoids polluting backups.
- **Inline Auto-Paste with Permission Fallback**:
  - *Chosen Approach*: Clicking `Paste` tries `navigator.clipboard.readText()`; if denied inside an iframe or browser privacy prompt, an inline compact paste box focuses immediately.
  - *Why*: Works in 1 click wherever clipboard read is allowed, and gracefully works everywhere else without browser `alert()` popups.
- **Explicit Three-Mode Architecture (`'s' | 'p' | 'w'`)**:
  - *Chosen Approach*: Replace V3's ambiguous `PM()` helper (`p || w`) with dedicated checks and per-mode date/time fields (`exS/etS`, `exP/etP`, `exW/etW`) registered in `MODE_REGISTRY`.
  - *Why*: Prevents Professionals mode from inheriting Personal wording on Dashboard stats, Profile summaries, or How to Use guides.

---

### 4. Technical Architecture & Data Strategy

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        App Shell & Mode Registry                           │
│   Modes: Study ('s') │ Personal ('p') │ Professionals ('w')                 │
│   Unified Translucent Sidebar Alpha + Per-Mode Deadline (exS/exP/exW)      │
└───────────────────────────────┬────────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
┌───────────────┐     ┌───────────────────┐    ┌────────────────────────┐
│ Pro Dashboard │     │ Creation Modules  │    │ Organization & Utility │
│ • Stats & Cdn │     │ • Scripts (.docx, │    │ • Project Flow         │
│ • WordCounter │     │   PDF, Copy, Zoom)│    │   (Tasks + Roadmap)    │
│   Bar (Paste, │     │ • Links (Pin/Edit)│    │ • Scratchpad           │
│   Transient)  │     │ • Code (Line #,   │    │   (Extra Notes + 5MB   │
└───────────────┘     │   Find/Repl, Prev)│    │    Cleanup Manager)    │
                      └───────────────────┘    │ • Calendar / Money /   │
                                               │   Clock / Backup / How │
                                               └────────────────────────┘
```

- **Data Model Extensions (`unyzero_v1` Backward-Compatible)**:
  - Extend `AppMode` to `'s' | 'p' | 'w'` with dedicated `exW` / `etW` countdown storage and `'Work'` syllabus/task tree defaults (`Active Projects`, `Clients`, `Admin & Finance`, `Learning`).
  - Add typed arrays/fields with safe normalization defaults:
    - `scr`: Rich-text script documents (`id`, `t` title, `h` sanitized HTML, `m` timestamp, optional `del` / soft trash if needed).
    - `lnk`: Bookmark link cards (`id`, `t` topic, `u` URL, `pin`).
    - `cod` & `cdr`: Saved code snippets (`id`, `n` name, `c` source, `d` date) and active code editor draft (`cdr`).
    - `scz`: Persisted script editor zoom factor (`0.5`–`2.5`).
    - `padNotes`: Uncategorized Scratchpad notes (`id`, `t` title, `b` body, `tag`, `u` updated timestamp, `del`).
- **Interactive State & Bug Fixes**:
  - **Code Editor Leading-Newline Fix**: Control editor textarea state cleanly in React so `\n` is never prepended on re-render; maintain synced scroll between line gutter and code pane, `Tab` indentation, `Ctrl+S` save, `Ctrl+F` find, and sandboxed `<iframe srcDoc>` preview.
  - **XSS Sanitization & Plain-Text Paste in Scripts**: Sanitize loaded document HTML before rendering into `contenteditable`, enforce plain-text paste insertion, debounce auto-save while keeping explicit `✔ Save` confirmation and `.docx` OOXML ZIP generation + print-ready PDF overlay.
  - **Complete Handlers**: Every card, list item, search/filter control, tab switch, mode switcher card, and Edit/Save/Delete trigger wires directly to normalized immutable React state updates persisted to `localStorage`.
