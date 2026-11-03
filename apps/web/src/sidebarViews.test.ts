import { describe, expect, it } from "vite-plus/test";

import { applySidebarView } from "./sidebarViews";

const group = (...keys: string[]) => ({
  memberProjectRefs: keys.map((key) => {
    const [environmentId, projectId] = key.split(":") as [string, string];
    return { environmentId, projectId };
  }),
});
const scope = (...groups: ReturnType<typeof group>[]) => ({
  projectScopeKeys: [],
  projectGroups: groups,
  scopedProjectKeys:
    groups.length === 0
      ? null
      : new Set(
          groups.flatMap((g) =>
            g.memberProjectRefs.map((r) => `${r.environmentId}:${r.projectId}`),
          ),
        ),
});
const view = (...projectKeys: string[]) => ({ id: "v", name: "V", projectKeys });
const keysOf = (result: { scopedProjectKeys: Set<string> | null }) =>
  result.scopedProjectKeys === null ? null : [...result.scopedProjectKeys].toSorted();

describe("applySidebarView", () => {
  it("intersects the project scope with the view", () => {
    expect(keysOf(applySidebarView(scope(), null))).toBeNull();
    expect(keysOf(applySidebarView(scope(), view("laptop:docs", "server:app")))).toEqual([
      "laptop:docs",
      "server:app",
    ]);
    const app = group("laptop:app", "server:app");
    expect(keysOf(applySidebarView(scope(app), view("server:app")))).toEqual(["server:app"]);
  });

  it("reads a chosen project outside the view as unchosen", () => {
    const result = applySidebarView(scope(group("laptop:app")), view("server:docs"));
    expect(result.projectGroups).toEqual([]);
    expect(keysOf(result)).toEqual(["server:docs"]);
  });
});
