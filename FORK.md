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

## Environment filter

Commit: `feat(web): filter sidebar threads by environment`

- The sidebar filter menu lists environments above projects. Picking one narrows the thread
  list, sidebar search, and settled history to that environment.
- Environment and project scopes **intersect** (`resolveSidebarScopedProjectKeys` in
  `Sidebar.logic.ts`). Either one unset means that axis is unscoped.
- Persisted as `sidebarEnvironmentScopeIds` in `uiStateStore.ts`, an optional field, so
  official builds ignore it.
- Conflicts land in `Sidebar.tsx`, which upstream changes often. Re-attach the environment
  scope to wherever upstream now computes the scoped project set. Do not restore the old
  sidebar code.
- Check: `Sidebar.logic.test.ts` and `uiStateStore.test.ts`, then pick an environment and
  confirm that threads, search, and settled history all narrow.

## Sidebar views ("spaces")

Commit: `feat(web): sidebar views`

- A view is a named set of projects from any environment, keyed as
  `${environmentId}:${projectId}`. Views are created and edited in
  Settings > General > Views (`/settings/views`).
- A picker to the left of the project filter applies one view. It intersects with the
  environment and project filters, and selecting no view means all threads.
- Stored in localStorage (`t3code:sidebar:views` and `t3code:sidebar:active-view`), with
  nothing on the server.
- Most of the code is in new files (`sidebarViews.ts`, `SidebarViewPicker.tsx`,
  `SidebarViewsSettings.tsx`, `_chat.settings.views.tsx`). Conflicts land in the hooks:
  `Sidebar.tsx`, `SidebarThreadHeader.tsx`, the settings nav/search/scope files, and
  `routeTree.gen.ts`. Don't hand-merge `routeTree.gen.ts`: take upstream's version and
  regenerate it.
- Check: `Sidebar.logic.test.ts`, then create a view and confirm the picker filters the
  list and that the settings search finds "Views".

## Sidebar view shortcuts

Commit: `feat(web): shortcuts for sidebar views` (depends on Sidebar views)

- `sidebarView.jump.1`–`9` default to `mod+alt+1`–`9` and can be rebound in
  Settings > Keybindings. The Nth shortcut opens the Nth view in picker order, and pressing
  the active view's shortcut again returns to all threads.
- The commands are in `STATIC_KEYBINDING_COMMANDS` (contracts) and `DEFAULT_KEYBINDINGS`
  (shared). If upstream later takes `mod+alt+<digit>` for something of its own, upstream
  keeps it and these defaults move.
- Compatibility: a `keybindings.json` that rebinds these commands may fail to load in
  official builds. Defaults alone are fine.
- Check: `keybindings.test.ts`.

## `@` mentions outside the project

Commit: `feat(web): browse @ mentions outside the project`

- An `@` query starting with `~/`, `/` or `../` lists one folder (folders first, then files)
  instead of searching the project recursively. Anything else, including `./`, keeps the
  upstream recursive search.
- Enter or a click inserts a mention with the absolute path. Tab on a folder rewrites the
  query to `@<folder>/` and lists it; Tab on a file inserts it like Enter.
- Pasting text that ends in such an `@path` (e.g. from a snippet tool) leaves it as an open
  query instead of a chip, so the menu lists that folder. Hook: the trailing-space check in
  `insertClipboardText` in `ComposerPromptEditorTiptap.tsx`.
- Uses upstream's `filesystem.browse` with two optional fields: `includeFiles` (input) and
  `kind` (entry). Official servers drop `includeFiles` and list folders only; official
  clients drop `kind`. No persisted state.
- Logic is in `getComposerPathBrowse`/`getComposerPathBrowseEntries`
  (`client-runtime/state/filesystem.ts`). Conflicts land in the hooks:
  `useComposerMenuItems.ts` (the path branch), `onSelectComposerItem` in `ChatComposer.tsx`
  (the `key` argument), `composerCommandKey.ts`, and `WorkspaceEntries.browse`.
- Web only; mobile keeps the upstream search.
- Check: `client-runtime/src/state/filesystem.test.ts`, the browse tests in
  `WorkspaceEntries.test.ts`, and the pasted-path rows in
  `ComposerPromptEditorTiptap.input.browser.test.tsx`, then type `@~/`, Tab into a folder,
  and Enter on a file.

## Right panel opens maximized per surface

Commit: `feat(web): open diff and pull request panels maximized`

- When a user action brings a different surface to the front of the right panel (or opens
  the panel), the panel takes that surface's size: maximized for the surfaces chosen in
  Settings > Chat > Open maximized (Diff and Pull request by default), normal for the
  rest. Clicking an existing tab or re-opening the active surface keeps the current size,
  and agent or automatic opens never change it. The side chat surface's kind is `thread`.
- The rule is `openAction` in `rightPanelStore.ts`, used by the `open*`, `toggle`, `show`
  and `toggleVisibility` actions. Conflicts land there when upstream adds or renames
  open actions: route new user-initiated opens through `openAction`.
- Stored in localStorage (`t3code:right-panel:open-maximized`), nothing on the server.
- Check: the "sizes the panel for the surface a user opens" case in
  `rightPanelStore.test.ts`, then open Diff (maximized), add Files (normal), and toggle
  with upstream's maximize shortcut.

## SatForge provider

Commit: `feat(server): add SatForge provider`

- A `satforge` driver for SatForge's OpenAI-compatible inference API, paid in sats.
  Settings: API key (a secret field), base URL (blank means
  `https://inference.satforge.app/v1`), and the OpenCode binary path.
- SatForge only serves `/chat/completions`, so the driver runs on OpenCode: it wraps
  `OpenCodeDriver.create`, passes `OPENCODE_CONFIG_CONTENT` with `enabled_providers:
  ["satforge"]` and an `@ai-sdk/openai-compatible` provider whose models come from
  `/v1/models`, then rebrands the snapshot (driver, models, auth label, no usage limits).
  Breaks when upstream changes the `ProviderInstance` or `ManagedServerProvider` shape or
  how OpenCode reads `OPENCODE_CONFIG_CONTENT`.
- All logic is in `packages/provider-satforge`. Hooks are one-line registrations:
  `builtInDrivers.ts`, `settingsSecrets.ts`, `managedProviders.ts`, `providerClients.ts`,
  `providerStatusCache.ts`, the default-disabled list in `contracts/settings.ts`, default
  models in `contracts/model.ts`, `EXPORT_WORKSPACES` in `scripts/knip-check.ts`, `release-smoke.ts`, and the
  package.json deps.
- Official builds keep a `satforge` instance in settings (unknown drivers round-trip) and
  show it as unavailable.
- Check: `packages/provider-satforge` tests, then add SatForge in Settings > Providers, set
  the key, and run a turn that reads a file.
