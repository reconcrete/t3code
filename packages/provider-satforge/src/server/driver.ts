import { ProviderDriverKind } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import { settingsSecretLiteral } from "@t3tools/contracts/settingsSecretValue";
import {
  defaultProviderContinuationIdentity,
  type ProviderDriver,
  type ProviderInstance,
} from "@t3tools/provider-core/server/driver";
import { OpenCodeDriver, type OpenCodeDriverEnv } from "@t3tools/provider-opencode/server/driver";
import { OpenCodeSettings } from "@t3tools/provider-opencode/settings";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as HttpClientResponse from "effect/http/HttpClientResponse";

import { SATFORGE_DEFAULT_BASE_URL, SatForgeSettings } from "../settings.ts";

const DRIVER_KIND = ProviderDriverKind.make("satforge");
/** OpenCode's provider id, so model slugs read `satforge/<model>`. */
const OPENCODE_PROVIDER_ID = "satforge";
const FALLBACK_MODEL_IDS = ["deepseek-v4.1-flash"];
// SatForge's /models does not report limits; OpenCode needs them to compact long threads.
const MODEL_LIMIT = { context: 128_000, output: 16_384 };

const decodeSatForgeSettings = Schema.decodeSync(SatForgeSettings);
const decodeOpenCodeSettings = Schema.decodeSync(OpenCodeSettings);

const ModelList = Schema.Struct({
  data: Schema.Array(Schema.Struct({ id: Schema.String, kind: Schema.optional(Schema.String) })),
});

/** "deepseek-v4.1-flash" -> "DeepSeek V4.1 Flash" */
export function satForgeModelName(id: string): string {
  return id
    .split("-")
    .map((part) =>
      part === "deepseek"
        ? "DeepSeek"
        : /^v\d/.test(part)
          ? part.toUpperCase()
          : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join(" ");
}

/** OpenCode config that exposes only SatForge as an OpenAI-compatible provider. */
export function satForgeOpenCodeConfig(input: {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly modelIds: ReadonlyArray<string>;
}): string {
  return JSON.stringify({
    enabled_providers: [OPENCODE_PROVIDER_ID],
    provider: {
      [OPENCODE_PROVIDER_ID]: {
        npm: "@ai-sdk/openai-compatible",
        name: "SatForge",
        options: { baseURL: input.baseUrl, apiKey: input.apiKey },
        models: Object.fromEntries(
          input.modelIds.map((id) => [id, { name: satForgeModelName(id), limit: MODEL_LIMIT }]),
        ),
      },
    },
  });
}

const listChatModelIds = Effect.fn("SatForgeDriver.listChatModelIds")(function* (
  baseUrl: string,
  apiKey: string,
) {
  const client = yield* HttpClient.HttpClient;
  let request = HttpClientRequest.get(`${baseUrl}/models`);
  if (apiKey) request = HttpClientRequest.bearerToken(request, apiKey);
  const body = yield* client
    .execute(request)
    .pipe(
      Effect.flatMap(HttpClientResponse.filterStatusOk),
      Effect.flatMap(HttpClientResponse.schemaBodyJson(ModelList)),
    );
  const ids = body.data
    .filter((model) => model.kind === undefined || model.kind === "chat")
    .map((model) => model.id);
  return ids.length > 0 ? ids : FALLBACK_MODEL_IDS;
});

export const SatForgeDriver: ProviderDriver<SatForgeSettings, OpenCodeDriverEnv> = {
  driverKind: DRIVER_KIND,
  metadata: {
    displayName: "SatForge",
    supportsMultipleInstances: true,
  },
  configSchema: SatForgeSettings,
  defaultConfig: (): SatForgeSettings => decodeSatForgeSettings({}),
  create: Effect.fn("SatForgeDriver.create")(function* (input) {
    const { config, instanceId } = input;
    // The instance registry has already read a referenced key from its secret provider.
    const apiKey = settingsSecretLiteral(config.apiKey).trim();
    const baseUrl = (config.baseUrl || SATFORGE_DEFAULT_BASE_URL).replace(/\/+$/, "");
    const endpoint = URL.parse(baseUrl)?.origin ?? baseUrl;
    const modelIds = yield* listChatModelIds(baseUrl, apiKey).pipe(
      Effect.timeout("5 seconds"),
      Effect.orElseSucceed(() => FALLBACK_MODEL_IDS),
    );

    const inner = yield* OpenCodeDriver.create({
      ...input,
      environment: [
        ...input.environment.filter((variable) => variable.name !== "OPENCODE_CONFIG_CONTENT"),
        {
          name: "OPENCODE_CONFIG_CONTENT",
          value: satForgeOpenCodeConfig({ baseUrl, apiKey, modelIds }),
          sensitive: true,
        },
      ],
      config: decodeOpenCodeSettings({
        enabled: config.enabled,
        binaryPath: config.binaryPath,
        customModels: config.customModels,
      }),
    });

    const continuationIdentity = defaultProviderContinuationIdentity({
      driverKind: DRIVER_KIND,
      instanceId,
    });
    const isSatForgeModel = (model: { readonly slug: string }) =>
      model.slug.startsWith(`${OPENCODE_PROVIDER_ID}/`);
    const rebrand = <S extends ServerProvider>(snapshot: S): S => {
      const next: S = {
        ...snapshot,
        driver: DRIVER_KIND,
        continuation: { groupKey: continuationIdentity.continuationKey },
        models: snapshot.models.filter(isSatForgeModel),
        // OpenCode reports Go subscription usage; SatForge bills per request in sats.
        usageLimits: undefined,
        auth: { status: snapshot.auth.status, type: "apiKey", label: "API key", endpoint },
        ...(snapshot.status === "ready"
          ? { message: `Connected to ${URL.parse(endpoint)?.host ?? endpoint} through OpenCode.` }
          : {}),
      };
      if (snapshot.enabled && apiKey.length === 0) {
        return {
          ...next,
          status: "warning",
          message: "Add your SatForge API key in provider settings.",
        };
      }
      return next;
    };

    const { refreshUsage: _openCodeUsageRefresh, ...innerSnapshot } = inner.snapshot;
    return {
      ...inner,
      driverKind: DRIVER_KIND,
      continuationIdentity,
      snapshot: {
        ...innerSnapshot,
        getSnapshot: Effect.map(inner.snapshot.getSnapshot, rebrand),
        refresh: Effect.map(inner.snapshot.refresh, rebrand),
        streamChanges: Stream.map(inner.snapshot.streamChanges, rebrand),
        // OpenCode reads Go subscription usage here; SatForge has none.
        applyUsageLimits: () => Effect.void,
      },
      ...(inner.snapshotForCwd
        ? {
            snapshotForCwd: (cwd: string) =>
              Effect.map(inner.snapshotForCwd!(cwd), (snapshot) => {
                const branded = rebrand(snapshot);
                return snapshot.workspaceModels
                  ? {
                      ...branded,
                      workspaceModels: snapshot.workspaceModels.filter(isSatForgeModel),
                    }
                  : branded;
              }),
          }
        : {}),
      orchestrationAdapter: { ...inner.orchestrationAdapter, driver: DRIVER_KIND },
    } satisfies ProviderInstance;
  }),
};
