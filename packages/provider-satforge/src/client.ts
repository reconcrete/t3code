import { ProviderDriverKind } from "@t3tools/contracts/providerInstance";
import { defineProviderClient } from "@t3tools/provider-core/client";

import { SatForgeSettings } from "./settings.ts";

export const satForgeClient = defineProviderClient({
  driverKind: ProviderDriverKind.make("satforge"),
  label: "SatForge",
  modelFamilies: ["DeepSeek "],
  settingsSchema: SatForgeSettings,
  icon: {
    viewBox: "0 1 23 22",
    fill: { light: "#161616", dark: "#F5F5F5" },
    paths: [
      // "S" from two stacked open ellipse bands sharing the middle bar.
      {
        d: "M10.33 5.625A5 5.25 0 1 0 6 13.5A2 2.25 0 1 1 4.268 16.875L1.67 18.375A5 5.25 0 1 0 6 10.5A2 2.25 0 1 1 7.732 7.125Z",
      },
      {
        d: "M13 3H22V6H16V10.5H20.5V13.5H16V21H13Z",
        fill: { light: "#E2731F", dark: "#F0852F" },
      },
    ],
  },
});
