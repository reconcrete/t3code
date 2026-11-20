import { describe, expect, it } from "@effect/vitest";

import { satForgeModelName, satForgeOpenCodeConfig } from "./driver.ts";

describe("satForgeOpenCodeConfig", () => {
  it("exposes only SatForge as an OpenAI-compatible OpenCode provider", () => {
    const config = JSON.parse(
      satForgeOpenCodeConfig({
        baseUrl: "https://inference.satforge.app/v1",
        apiKey: "sk-test",
        modelIds: ["deepseek-v4.1-flash"],
      }),
    );
    expect(config.enabled_providers).toEqual(["satforge"]);
    expect(config.provider.satforge).toMatchObject({
      npm: "@ai-sdk/openai-compatible",
      options: { baseURL: "https://inference.satforge.app/v1", apiKey: "sk-test" },
      models: { "deepseek-v4.1-flash": { name: "DeepSeek V4.1 Flash" } },
    });
  });

  it("names models from their ids", () => {
    expect(satForgeModelName("deepseek-v4.1-flash")).toBe("DeepSeek V4.1 Flash");
    expect(satForgeModelName("qwen-coder")).toBe("Qwen Coder");
  });
});
