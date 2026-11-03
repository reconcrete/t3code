# Personal fork features

This fork is upstream T3 Code plus the features below, kept as commits on `custom` on top
of the latest stable release tag. `.agents/skills/sync-upstream` replays them onto new
releases. Each entry gives what a conflict resolution has to keep working. It does not
describe the code; read the commit for that.

Rules for features:

- One feature is one commit. Fix a feature with `git commit --fixup <sha>` and autosquash,
  so each entry here maps to a single patch.
- Keep the footprint in upstream files small. Put the logic in new files and hook it in
  with a few lines, because new files never conflict.
- Keep the data folder interchangeable with official builds. Store fork state client-side
  (localStorage or new optional fields in UI state). Add no server migrations, settings
  schema fields, or contract values that official builds would reject.
- Adding a feature means adding an entry here in the same commit.
- Wrap UI copy in `<T>`, `gt`, or `msg` (lint requires it), but do not run `i18n:generate`.
  Keys missing from the catalogs render English, and regenerated catalogs would conflict on
  every sync.

## Sidebar views ("spaces")

Commit: `feat(web): sidebar views`

- A view is a named set of projects from any environment, keyed as
  `${environmentId}:${projectId}`. Views are created and edited in
  Settings > General > Views (`/settings/views`).
- A picker to the left of the project filter applies one view. It intersects with
  upstream's environment and project filters, and selecting no view means all threads.
  Opening a thread outside the view (history, palette, links) leaves the view.
- Stored in localStorage (`t3code:sidebar:views` and `t3code:sidebar:active-view`), with
  nothing on the server.
- Most of the code is in new files (`sidebarViews.ts`, `SidebarViewPicker.tsx`,
  `SidebarViewsSettings.tsx`, `_chat.settings.views.tsx`). `applySidebarView` narrows the
  result of upstream's `resolveSidebarProjectScope`; in `Sidebar.tsx` it wraps the local
  `resolveProjectScope`, so the list, search, settled history and route reveal all see it.
  Conflicts land in the hooks: `Sidebar.tsx`, `SidebarThreadHeader.tsx`, the settings
  nav/search/scope files, and `routeTree.gen.ts`. Don't hand-merge `routeTree.gen.ts`:
  take upstream's version and regenerate it.
- Check: `sidebarViews.test.ts`, then create a view and confirm the picker filters the
  list and search, and that the settings search finds "Views".

## Sidebar view shortcuts

Commit: `feat(web): shortcuts for sidebar views` (depends on Sidebar views)

- `sidebarView.jump.1`–`9` default to `mod+alt+1`–`9` and can be rebound in
  Settings > Keybindings. The Nth shortcut opens the Nth view in picker order, and pressing
  the active view's shortcut again returns to all threads.
- The commands are in `STATIC_KEYBINDING_COMMANDS` (contracts) and `DEFAULT_KEYBINDINGS`
  (shared). Later bindings win, so upstream's `mod+alt+3`/`4` on the Usage page (macOS)
  keep their meaning there. If upstream takes `mod+alt+<digit>` globally, upstream keeps
  it and these defaults move.
- Compatibility: a `keybindings.json` that rebinds these commands may fail to load in
  official builds. Defaults alone are fine.
- Check: `keybindings.test.ts`.
