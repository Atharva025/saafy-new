# Saafy design system

The rules for the interface Saafy uses **today**. Follow them for every UI change.
`DESIGN.md` is an older, rejected proposal. Ignore it.

Source of truth, in order: `src/ui/tokens.css`, the components in `src/ui/`, then this file.
If this file disagrees with the code, the code wins.

## Scope

- Current UI: `src/shell/` (layout and pages) and `src/ui/` (primitives).
- Old UI: `src/components/`, the `#/legacy` route and most of `src/index.css`. Don't copy styles from them or add to them.

## Direction

Keep the existing design and refine it in small, visible steps.

- Dark-first, with a warm "paper" light theme. Both must work.
- Glassmorphism, used with restraint. No skeuomorphism.
- One accent, "ember" orange. Artwork supplies the rest of the colour.
- Layout: sidebar, frosted top bar, rounded content pane, floating player. Bottom tabs and a mini player on phones.
- No redesigns, no new visual language, no copying another streaming app.

## Colour

Use tokens only, as Tailwind classes. No raw hex or default palette colours (`gray-500`, `blue-600`).

| Use | Classes |
|---|---|
| Canvas, solid panel | `bg-sf-bg`, `bg-sf-surface-1` |
| Card, hover or selected fill | `bg-sf-surface-2`, `bg-sf-surface-3` |
| Borders | `border-sf-border`, `border-sf-border-strong` |
| Text | `text-sf-fg`, `text-sf-fg-muted`, `text-sf-fg-subtle` |
| Primary action (black or white, not orange) | `bg-sf-primary text-sf-on-primary` |
| Accent: now playing, active, progress, liked | `text-sf-accent`, `bg-sf-accent-soft` |
| Errors | `text-sf-danger` |

Exceptions: the full-screen player and its popovers are dark in both themes and use fixed white-on-dark values. The Spotify import dialog swaps the accent for green (`.sf-spotify`).

## Type

Font: Inter (`--font-sf`, applied by `.sf-app`). Put `tabular-nums` on times and counts only; Inter's tabular set also widens hyphens, which looks wrong in names.

| Level | Use |
|---|---|
| Page title | `sf-page-title` |
| Section title | `sf-section-title` |
| Label above a title or list | `sf-eyebrow` |
| Body | `text-sm text-sf-fg` |
| Secondary | `text-sm text-sf-fg-muted`, or `text-xs` for metadata |

## Shape, space and motion

- Radius: `rounded-sf-sm` 6px, `md` 10px (art, rows), `lg` 14px (cards), `xl` 20px (dialogs). Buttons and chips are `rounded-full`.
- Shadow: `shadow-sf-1`, `shadow-sf-2`, `shadow-sf-3`.
- Spacing: Tailwind scale. Page sections are 24 to 32px apart; rows stay compact.
- Alignment: page titles, section titles, artwork and panels share one left edge. `Shelf` pulls its cards out by their own padding to keep it.
- Sections are separated by space. No rules under section titles, and no resting fill behind media cards.
- A selected chip is monochrome (`aria-pressed`); a selected segment uses `Tabs` or `sf-tab--active`. Neither is orange.
- Motion: `sf-transition` (150 to 240ms). It answers an action, and respects reduced motion.

## Components

Import from `@/ui`. Use these before writing new markup.

| Need | Component |
|---|---|
| Text button | `Button` (`primary`, `secondary`, `ghost`, `danger`; `sm`, `md`, `lg`) |
| Icon button | `IconButton` (`label` required) |
| Card, media tile | `Surface`, `MediaCard` |
| Artwork | `Cover` |
| Song in a list | `TrackRow` |
| Horizontal row | `Shelf` |
| Form controls | `Field`, `Switch`, `Slider`, `Tabs` |
| Nothing to show | `EmptyState` (icon, title, one sentence, next step) |
| Loading | `Skeleton`, shaped like the content |
| Dialog | `Modal` |
| Announce a release | an entry in `src/changelog.js` (never a one-off popup) |

Also: `sf-chip` for filter and mood pills (`aria-pressed` marks the chosen one), `ErrorState` in `src/shell`, icons from `lucide-react`.

## Glass

- `sf-glass` and `sf-glass-strong` for chrome that content scrolls under, and for menus.
- `sf-panel` and `sf-elevated` for cards.
- Dialogs and the command palette are **solid** (`bg-sf-surface-1`). Translucent ones were unreadable in light mode.

## Pitfalls

- Slow devices get `html[data-perf="low"]`, which turns blur off. Any new glass that sits over content needs a near-opaque fallback there.
- `src/index.css` styles anything with `role="dialog"` that lacks `sf-app`, `sf-dialog` or `sf-glass-pop`, and adds boxes around its children. Give new popovers one of these classes.
- Portals render outside `.sf-app`, so `.sf-app …` styles don't reach them. That includes `sf-eyebrow` inside a `Modal`: use `text-xs font-medium text-sf-fg-muted` there.
- ESLint (`npx eslint src/shell src/ui`) does not catch a JSX component used without an import. Open the page you changed.
- A `Modal` needs a stable `onClose` (`useCallback`), or focus jumps on every render.

## Before calling a change done

1. Checked in dark and light.
2. Checked at 375px and at desktop width, with no sideways scroll.
3. Keyboard reachable, with a visible focus ring (`FOCUS_RING` from `@/ui`).
4. Loading, empty and error states exist where data is loaded.
5. Long titles and Hindi text truncate or wrap cleanly.
6. Lint and build pass, and the page opens without console errors.
