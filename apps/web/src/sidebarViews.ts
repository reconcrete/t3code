import * as Schema from "effect/Schema";

import { useLocalStorage, writeLocalStorageValue } from "./hooks/useLocalStorage";

const SidebarViewSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  /** `${environmentId}:${projectId}`, so one view can hold projects from several environments. */
  projectKeys: Schema.Array(Schema.String),
});
export type SidebarView = typeof SidebarViewSchema.Type;

const SidebarViewsSchema = Schema.Array(SidebarViewSchema);
const ActiveSidebarViewSchema = Schema.NullOr(Schema.String);

const SIDEBAR_VIEWS_KEY = "t3code:sidebar:views";
const ACTIVE_SIDEBAR_VIEW_KEY = "t3code:sidebar:active-view";
const NO_VIEWS: ReadonlyArray<SidebarView> = [];

export function useSidebarViews() {
  return useLocalStorage(SIDEBAR_VIEWS_KEY, NO_VIEWS, SidebarViewsSchema);
}

export function useActiveSidebarViewId(): string | null {
  return useLocalStorage(ACTIVE_SIDEBAR_VIEW_KEY, null, ActiveSidebarViewSchema)[0];
}

export function setActiveSidebarViewId(viewId: string | null): void {
  writeLocalStorageValue(ACTIVE_SIDEBAR_VIEW_KEY, viewId, null, ActiveSidebarViewSchema);
}

export function sidebarViewProjectKey(environmentId: string, projectId: string): string {
  return `${environmentId}:${projectId}`;
}

type ProjectRef = { readonly environmentId: string; readonly projectId: string };

export function sidebarViewHasProject(view: SidebarView, ref: ProjectRef): boolean {
  return view.projectKeys.includes(sidebarViewProjectKey(ref.environmentId, ref.projectId));
}

/** A view intersects the project scope; a chosen project outside the view reads as unchosen. */
export function applySidebarView<
  TGroup extends { readonly memberProjectRefs: ReadonlyArray<ProjectRef> },
>(
  scope: {
    readonly projectScopeKeys: string[];
    readonly projectGroups: TGroup[];
    readonly scopedProjectKeys: Set<string> | null;
  },
  view: SidebarView | null,
) {
  if (view === null) return scope;
  const inView = (ref: ProjectRef) => sidebarViewHasProject(view, ref);
  const projectGroups = scope.projectGroups.filter((group) => group.memberProjectRefs.some(inView));
  const scopedProjectKeys =
    projectGroups.length === 0
      ? new Set(view.projectKeys)
      : new Set(
          projectGroups.flatMap((group) =>
            group.memberProjectRefs
              .filter(inView)
              .map((ref) => sidebarViewProjectKey(ref.environmentId, ref.projectId)),
          ),
        );
  return { ...scope, projectGroups, scopedProjectKeys };
}
