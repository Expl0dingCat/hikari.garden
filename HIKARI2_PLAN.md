# hikari.garden 2 — upgrade plan

*the garden grows up, without losing its softness*

This plan turns hikari.garden into hikari.garden 2: a richer emotional
instrument, a stronger engine, real sections, and a cohesive design language.
It is grounded in the current codebase (SvelteKit 2 + Svelte 5, PixiJS 8,
better-sqlite3, single-owner auth, `data/` for db + images).

---

## 1. Vision

hikari 1 answers: *"write something, a flower grows."*
hikari 2 answers: *"live a little, and a whole world remembers it with you."*

Three promises:

1. **More ways to feel** — the journal accepts more than text: voice, drawings,
   colors, letters to the future. Mood input gets more expressive, not more work.
2. **A living world** — flowers grow, age, hybridize, and echo back. The engine
   becomes a platform for seasons and events, not a pile of one-off effects.
3. **Places to wander** — the garden stays home, but there are rooms now:
   a meadow (timeline), an observatory (patterns), a greenhouse (favorites),
   a mailbox (time capsules).

Non-goals: no social network, no accounts-for-everyone, no feeds. Visitors stay
guests; the owner stays the gardener.

---

## 2. Current state (what we build on)

| Area | Today | Notes |
|---|---|---|
| Engine | `GardenEngine.ts` manually owns ~25 effect classes (weather, stars, wind, dew, rainbow, idle visitors, milestones, easter eggs…) | Every new effect = another field + init + update call in one god class |
| Flowers | `FlowerDNA` (petals, layers, symmetry, droop…) from mood vector + seed → `PixelArtRenderer` | Static after planting; no growth, no rarity system |
| Data | SQLite `entries` table, ad-hoc `ALTER TABLE` migrations in `db.ts` | No versioning, no FTS, JSON blobs in TEXT columns |
| Entry | title, text, 5-axis mood, tags, weather, images, Spotify song, seed | One entry kind only |
| Images | Raw files in `data/images`, served as-is | No thumbnails; 50MB originals ship to the lightbox; HEIC handled client-side only |
| Sections | One page + `flower/[id]` | Stats/help are modals |
| Quality | No tests, no CI, no lint gate | `console.log` in prod paths |

---

## 3. Pillar A — Engine 2.0

### A1. Effect plugin architecture
Replace the god-class with a registry:

```ts
interface GardenSystem {
  name: string;
  init(ctx: EngineContext): void;      // ctx: app, world, theme, camera, bus
  update(dt: number, ctx: EngineContext): void;
  resize?(w: number, h: number): void;
  destroy?(): void;
  quality?: 'low' | 'medium' | 'high'; // minimum tier this system runs at
}
```

- `GardenEngine` becomes a ~200-line orchestrator: ticker, camera, theme,
  system registry, event bus (`bus.emit('flower:planted', …)`).
- Every existing effect (`PetalRain`, `DewDrops`, `IdleVisitors`, …) ports to
  `GardenSystem` mechanically — no behavior change, one PR per batch.
- Seasonal/event content becomes data + a system, not engine surgery.

### A2. Performance & quality tiers
- Texture atlas for flowers: `PixelArtRenderer` bakes each DNA to a texture once;
  garden renders sprites, not per-frame Graphics.
- Quality tiers (auto-detected + user toggle): particle density, dew, star count,
  resolution cap. `low` targets phones; `high` allows WebGPU (Pixi 8 supports it —
  `preference: 'webgpu'` with WebGL fallback).
- Pause ticker when tab hidden; cap `devicePixelRatio` at 2.
- Viewport culling for flowers/grass outside camera.

### A3. Garden layout 2.0 — from spiral to grounds
- Keep the spiral as the "flower bed", add **zones**: a pond (reflections),
  a tree that grows with journaling streaks (sapling → oak over months),
  paths between beds, a bench (where idle visitors sit).
- Month navigation becomes walking between beds instead of swapping the world.

### A4. Living flowers
- **Growth**: new flowers plant as buds and reach full bloom over ~3 real days
  (`bloomState` becomes time-derived, not fixed).
- **Age**: old flowers get character — slight lean, deeper colors.
- **Hybrids**: two entries within 48h can cross-pollinate → rare hybrid DNA
  (shared palette genes). Purely cosmetic, seeded, deterministic.
- **Rarity**: 1-in-N seeds roll mutations (double crown, silver stem, glow).
  The reveal card names the mutation.

### A5. Ambient audio (opt-in)
- Generative soundscape driven by the same inputs as visuals: time of day,
  weather, season (Web Audio, no assets needed for wind/rain/crickets;
  small samples for birds/chimes).
- Master mute persisted; off by default; respects `prefers-reduced-motion`
  users by also defaulting audio off.

### A6. Server & data engine
- **Versioned migrations**: `PRAGMA user_version` + numbered migration files;
  automatic `data/backups/entries-YYYYMMDD.db` copy before migrating.
- **Image pipeline**: add `sharp` server-side — on upload, generate thumbnail
  (~400px) + display size (~1600px), strip EXIF/GPS (privacy), transcode HEIC
  server-side (removes the client canvas fallback). Originals kept untouched
  on disk (the 50MB limit stays for originals).
- **FTS5** virtual table over title/text/tags → instant search.
- **API hygiene**: zod validation on all POST/PATCH bodies, consistent
  `{ error }` shape, rate limit on `/api/login`.

---

## 4. Pillar B — More ways to share emotion

### B1. Mood input 2.0
- Keep the 5-axis vector as the *engine format*, add friendlier front-ends:
  - **Mood wheel**: pick 1–3 emotion words (a curated ~60-word wheel:
    "wistful", "electric", "hollow", "safe"…) → each word maps to a vector;
    blend them. Words are stored too — they become searchable and appear on
    the reveal card ("planted while feeling *wistful + safe*").
  - **Intensity stroke**: one drag gesture (slow/gentle ↔ fast/sharp) modulates
    energy + clarity. Optional, replaces nothing.
- Schema: `entries.mood_words TEXT` (JSON array), vector columns unchanged →
  all v1 flowers still valid.

### B2. New attachment kinds
Each is optional, each leaves a visible trace on the flower/reveal card:

| Kind | Capture | Trace |
|---|---|---|
| **Voice note** (≤3 min) | MediaRecorder → webm/opus, stored like images | reveal card gets a soft waveform player; flower hums when hovered |
| **Doodle** | small canvas with 4 brushes, saved as PNG | pressed into the reveal card like a margin sketch |
| **Color of the day** | one swatch from a picker | tints the flower's accent gene |
| **Letter to the future** | text + unlock date | flower shows a closed bud ribbon until the date; opens with a small ceremony (see B4) |
| **Gratitude triplet** | three short lines | three dew drops on the flower that reveal the lines on hover |

Storage: generalize `images` into an `attachments` table
(`id, entry_id, kind, filename, meta JSON`) with a migration that backfills
existing images. `/api/images` generalizes to `/api/attachments` (old route
kept as alias).

### B3. Memory echoes
- **"One year ago"**: when the owner opens the editor and an entry exists for
  this date ±1 day in a past year, that flower blooms as a translucent echo
  behind the editor.
- **Resurfacing**: the garden occasionally (1/visit max) drifts a petal from an
  old starred entry across the screen; clicking it opens that memory.

### B4. Time capsules & ceremonies
- Letters (B2) unlock with a sequence: bud trembles → opens → letter presented
  in a full-screen quiet view. Owner gets a subtle mailbox badge when one is ready.
- Anniversary of the garden itself: `AnniversaryGlow` upgrades into a yearly
  "garden birthday" event via the plugin system.

### B5. Visitors can feel too (guarded)
- **Dew gifts**: visitors can long-press a flower to leave one anonymous dewdrop
  (rate-limited per IP+flower, no text, no identity). Owner sees "3 people sat
  with this memory."
- **Companion garden** (env-flag, off by default): a second password grants a
  "companion" who can plant flowers in a visually distinct bed. Two-person
  garden, not multi-user — matches the app's spirit. Schema: `entries.author
  TEXT DEFAULT 'owner'`.

### B6. Postcards
- Any flower/month renders to a shareable PNG postcard (offscreen Pixi render:
  flower, name, date, mood words, tasteful frame) — download or Web Share API.
  This is the "share emotion outward" channel that doesn't require visitors.

---

## 5. Pillar C — Sections

Shell: a soft bottom-left compass nav (garden ⌂ · meadow · observatory ·
greenhouse · mailbox). Each section is a real route (deep-linkable), sharing
the theme system so time-of-day carries through the whole site.

| Route | Section | Contents |
|---|---|---|
| `/` | **garden** | the canvas, unchanged as home |
| `/meadow` | **meadow** | chronological journal: pressed-flower list view, each entry a card (flower sprite, title, excerpt, attachments). Infinite scroll + FTS search + tag/mood-word filters. The reading room the canvas can't be. |
| `/observatory` | **observatory** | GardenStats grows up: mood constellation (5-axis radar over time), streak calendar (GitHub-style but petals), weather-of-the-heart monthly climate summaries, most-common words, song shelf of every attached track |
| `/greenhouse` | **greenhouse** | starred entries + **collections** (owner-made albums: "summer 2026", "hard days I survived"). Replaces the `STARRED_MONTH` hack with real curation. |
| `/mailbox` | **mailbox** | time capsules: sealed letters waiting, opened letters archive |
| `/about` | **about** | the README's soul, in-app: what this is, hidden things hinted, colophon |

Mobile: compass collapses to a single button; sections are mobile-first layouts
(the canvas stays desktop-optimized but gets touch camera controls from A2).

---

## 6. Pillar D — Design 2.0

- **Design tokens**: extract the current per-phase CSS vars into a documented
  token set (`--h2-surface`, `--h2-ink`, `--h2-accent` × 5 time phases). Every
  component consumes tokens only; no hex literals in components.
- **Type system**: one display face (current pixel/serif charm), one reading
  face for meadow/letters (long-form legibility), fluid scale via `clamp()`.
- **Component kit**: Dialog, Button, Chip, Field, Toast — one implementation
  each (today LoginDialog/JournalEditor/FlowerReveal each hand-roll their own
  overlay/buttons). Kills visual drift and shrinks CSS.
- **Motion language**: three named durations + eases used everywhere
  (`bloom` 600ms, `drift` 300ms, `settle` 150ms); `prefers-reduced-motion`
  honored globally, including canvas particle density.
- **Accessibility pass**: DOM mirror list of flowers for screen readers
  (visually hidden, focusable — the canvas is currently invisible to AT),
  focus traps in dialogs, contrast audit per time phase, full keyboard nav.
- **PWA**: manifest + icon + service worker (offline shell, cached sections;
  drafts already in localStorage survive offline).

---

## 7. Delivery plan

Phases are sequential; each ships independently and the site stays usable
throughout. Rough sizing assumes evenings/weekends pace.

### Phase 0 — Foundations (~1 week) *(done 2026-07-12)*
- [x] Pin Node ≥22.12 (`.nvmrc` + `engines`), fix local install (dev machine is on 22.9)
- [x] CI: GitHub Actions — `eslint`, `svelte-check`, `vitest`, `vite build`, docker build
- [x] Vitest + first tests (FlowerDNA determinism, entries, auth, migrations, validation — 21 tests)
- [x] Versioned migrations (`PRAGMA user_version`) + auto-backup to `data/backups/` before migrate
- [x] `sharp` image pipeline: thumb/display webp variants, EXIF/GPS strip, server-side HEIC via heic-convert
- [x] Zod validation on entries/login/actions + login rate limit (5/15min) + star action auth guard
- [x] Debug logs gated behind `PUBLIC_DEBUG` / localStorage `hikari-debug`; ESLint flat config, lint clean

### Phase 1 — Engine 2.0 *(done 2026-07-13)*
- [x] `GardenSystem` interface + EventBus; all ~24 systems in an ordered plugin registry
- [x] Flower texture atlas (LRU 400, refcounted) + viewport culling (300px margin)
- [x] Quality tiers (auto-detect + localStorage) + hidden-tab pause + WebGPU opt-in
- [x] Camera 2.0: zoom-to-cursor, pinch+pan, elastic bounds, inertia, keyboard nav
- [x] FTS5 search backend + `/api/search`

### Phase 2 — Emotion 2.0 *(done 2026-07-13)*
- [x] `attachments` table + `/api/attachments` + `/api/media` (voice/doodle/gratitude)
- [x] Mood wheel — 64-word lexicon across 7 emotional registers, blends to the vector
- [x] Voice notes (MediaRecorder), doodle pad, color of the day (tints the accent gene)
- [x] Gratitude triplet + dewdrop traces on the reveal card
- [x] Memory echoes: on-this-day EchoCard in the editor + ResurfacingPetal system

### Phase 3 — Sections & Design *(done 2026-07-13)*
- [x] Component kit (Dialog/Button/Chip/Field/Toast + focusTrap); LoginDialog retrofit
- [x] Compass nav (bottom-left, phase-aware, mailbox badge) + theme carry-through
- [x] `/meadow` — timeline with FTS search, tag/mood-word filters, windowed scroll
- [x] `/observatory` — mood radar, year of petals, climate summaries, word cloud, song shelf, streaks
- [x] `/greenhouse` — collections CRUD + starred grid
- [x] `/mailbox` — sealed letters, opening ceremony, composer (bodies never leak pre-unlock)
- [x] Garden a11y: screen-reader flower mirror, canvas aria, reduced-motion → low quality
- [x] `/about`

### Phase 4 — The living, shareable garden *(done 2026-07-13)*
- [x] Flower growth (bud → bloom over 3 days), aging lean, 48h hybrids, 1-in-24 mutations — all gated on `dna_version 2`; v1 flowers frozen by snapshot test
- [x] Garden grounds: tree-of-streaks (5 stages + night lanterns), pond (themed water, ripples, star reflections), bench (butterfly/firefly visitors)
- [x] Time capsules + mailbox + opening ceremony (landed in Phase 3; letters tie-in here)
- [x] Postcards — offscreen canvas render, Web Share / PNG download
- [x] Dew gifts (anonymous, ip-hashed, deduped); companion garden via `HIKARI_COMPANION_PASSWORD_HASH` (companion plants in a teal-shifted hue, owner-only rooms stay sealed)
- [x] Generative ambient audio (wind/rain/crickets/birds/chimes — pure synthesis, off by default)
- [x] PWA: manifest, pixel-flower icons, service worker (never touches /api)

### Quick wins (can land any time, ~an evening each)
- Timelapse button surfaced in UI (engine already supports it)
- Lazy-load + thumbnail `img` in FlowerReveal once pipeline exists
- Entry word-count / "minutes of your life kept" in stats
- `Ctrl+K` search once FTS lands
- OpenGraph card per `?flower=` deep link (server-rendered meta tags)

---

## 8. Migration & compatibility rules

1. **Never lose a flower.** Every migration is additive or backfilled; DB backed
   up automatically before each schema bump; `data/` remains the single thing
   to back up.
2. **v1 seeds stay sacred.** `FlowerDNA` changes must be gated on a
   `dnaVersion` gene so existing seeds render pixel-identical forever.
3. **Feature flags via env** (`PUBLIC_*` pattern already in place) for anything
   outward-facing: companion garden, dew gifts, audio.
4. **Old URLs keep working**: `/`, `/flower/[id]`, `?flower=` deep links,
   `/api/images/*` (aliased to attachments).

## 9. Risks

- **Engine port regressions** → port effects in small batches behind a
  `PUBLIC_ENGINE_V2` flag; visual spot-check each batch against v1.
- **Scope creep** (this plan is a garden of its own) → phases 0–1 are the only
  prerequisites; every later feature is independently droppable.
- **Sharp on Alpine/Windows** → sharp ships prebuilds for both; pin version in
  Phase 0 and verify in the docker build on CI.
- **Voice notes storage growth** → 3-min opus ≈ 1.5MB; fine, but surface disk
  usage in observatory so the gardener sees it.
