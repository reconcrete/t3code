import * as Schema from "effect/Schema";
import { msg } from "gt-react";

import {
  readLocalStorageValue,
  subscribeLocalStorageKey,
  useLocalStorage,
  writeLocalStorageValue,
} from "./hooks/useLocalStorage";
import type { RightPanelKind } from "./rightPanelStore";

/** A surface as the "Open a surface" menu names it; Files also covers single file tabs. */
export const OPEN_MAXIMIZED_SURFACES = [
  { id: "preview", label: msg("Browser") },
  { id: "terminal", label: msg("Terminal") },
  { id: "files", label: msg("Files") },
  { id: "diff", label: msg("Diff") },
  { id: "pull-request", label: msg("Pull request") },
  { id: "pull-requests", label: msg("Linked pull requests") },
  { id: "device", label: msg("Device") },
  { id: "thread", label: msg("Side chat") },
] as const satisfies ReadonlyArray<{ id: RightPanelKind; label: string }>;

export type OpenMaximizedSurfaceId = (typeof OPEN_MAXIMIZED_SURFACES)[number]["id"];

const OPEN_MAXIMIZED_KEY = "t3code:right-panel:open-maximized";
const OpenMaximizedSchema = Schema.Array(Schema.String);
export const DEFAULT_OPEN_MAXIMIZED: ReadonlyArray<string> = ["diff", "pull-request"];

// Every panel open consults this, so it is read once and dropped when any tab writes it.
let cachedOpenMaximized: ReadonlyArray<string> | null = null;
let watchingOpenMaximized = false;

export function useOpenMaximizedSurfaces() {
  return useLocalStorage(OPEN_MAXIMIZED_KEY, DEFAULT_OPEN_MAXIMIZED, OpenMaximizedSchema);
}

export function setOpenMaximizedSurfaces(surfaceIds: ReadonlyArray<string>): void {
  cachedOpenMaximized = null;
  writeLocalStorageValue(
    OPEN_MAXIMIZED_KEY,
    surfaceIds,
    DEFAULT_OPEN_MAXIMIZED,
    OpenMaximizedSchema,
  );
}

function readOpenMaximized(): ReadonlyArray<string> {
  if (
    !watchingOpenMaximized &&
    typeof window !== "undefined" &&
    typeof window.addEventListener === "function"
  ) {
    watchingOpenMaximized = true;
    subscribeLocalStorageKey(OPEN_MAXIMIZED_KEY, () => {
      cachedOpenMaximized = null;
    });
  }
  cachedOpenMaximized ??= readLocalStorageValue(
    OPEN_MAXIMIZED_KEY,
    DEFAULT_OPEN_MAXIMIZED,
    OpenMaximizedSchema,
  );
  return cachedOpenMaximized;
}

export function surfaceOpensMaximized(kind: RightPanelKind): boolean {
  return readOpenMaximized().includes(kind === "file" ? "files" : kind);
}
