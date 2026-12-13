# Chirp — UI Anatomy (X desktop web reference)

Fictional brand "Chirp"; visual language recreated from observation of the reference product's public layout patterns. No copied assets, logos, or artwork.

## Layout (desktop ≥1280px)
- Page container max-width 1265px, centered, three columns on pure-black `#000000` background.
- **Left rail** ~275px: logo mark top-left, vertical nav (Home, Explore, Notifications, Bookmarks, Lists, Profile, Settings, More), full-width pill "Post" button, profile chip pinned bottom (avatar, name, @handle, … menu with Log out).
- **Center column** 600px, `border-x` hairlines `#2f3336`: sticky blurred header with tabs (For you / Following) underlined accent; composer under header on Home; timeline of post rows separated by hairlines.
- **Right rail** ~350px: sticky search pill (rounded-full, `#202327` fill), "What's happening" trends card (`#16181c`, rounded-2xl), "Who to follow" card, footer micro-links.

## Density & type
- Base font: system sans stack (`-apple-system, "Segoe UI", Roboto, Helvetica, Arial`). Body 15px/1.4; names 15px bold; secondary text 15px `#71767b`; micro 13px.
- Post rows: 16px padding, 40px avatar, action bar icons 18–20px with counts 13px.
- Nav items: 20px icon + 20px label, 12px vertical padding, hover pill `rgba(231,233,234,0.1)`.

## Color tokens (dark-first, `:root`)
- `--bg-app #000000`, `--bg-panel #16181c`, `--bg-input #202327`, `--bg-hover rgba(231,233,234,.1)`
- `--text-primary #e7e9ea`, `--text-secondary #71767b`
- `--border-subtle #2f3336`
- `--accent #1d9bf0`, `--accent-hover #1a8cd8`
- `--like #f91880`, `--repost #00ba7c`, `--danger #f4212e`
- Separation via hairline borders + lightness steps, no shadows except menus/modals.

## Signature interactions
- Tab underline: 4px accent bar under active tab label.
- Action hover: circular tinted wash (blue replies/views, green repost, pink like) at 10% alpha.
- Like fills pink; repost turns green; bookmark fills accent.
- Composer ring counter appears after 260 chars (amber), red + disabled over 280.
- Menus/modals: 150ms fade+scale(0.98→1), Escape closes topmost, focus returns to trigger.

## Responsive
- ≥1024px: full three columns. 768–1023px: icon-only left rail (68px), right rail hidden. <768px: single column, top bar with avatar, bottom nav bar, touch targets ≥40px.
