import {
  createOpenAICompatible,
  type OpenAICompatibleProvider,
} from "@ai-sdk/openai-compatible";
import {
  loadApiKey,
  withoutTrailingSlash,
  type FetchFunction,
  type Resolvable,
} from "@ai-sdk/provider-utils";

export const DEFAULT_KADO_BASE_URL = "https://api.kado.so/v1";

/**
 * Kado chat model identifiers.
 *
 * `"kado"` is Kado's managed model router. Any BYOK or custom model ID
 * configured in your Kado workspace is also accepted.
 */
export type KadoChatModelId = "kado" | (string & {});

/**
 * Optional request metadata forwarded to Kado (for example, `user_ip` for
 * locality-aware answers and web search).
 */
export interface KadoMetadata {
  user_ip?: string;
  [key: string]: unknown;
}

export interface KadoProviderSettings {
  /**
   * Kado API key. Defaults to the `KADO_API_KEY` environment variable.
   */
  apiKey?: Resolvable<string>;

  /**
   * Base URL for Kado API requests.
   * Defaults to `https://api.kado.so/v1` (or `https://api.kado.so/p/<pool>/v1`
   * when `pool` is provided).
   */
  baseURL?: string;

  /**
   * Optional Kado pool slug. Used to construct `https://api.kado.so/p/<pool>/v1`
   * when `baseURL` is not explicitly set.
   */
  pool?: string;

  /**
   * Stable, opaque per-end-user identifier forwarded as `safety_identifier`.
   * Use a hash or UUID rather than raw PII such as email or phone number.
   */
  safetyIdentifier?: string;

  /**
   * Optional metadata forwarded in the request body (e.g., `{ user_ip }`).
   */
  metadata?: KadoMetadata;

  /**
   * Custom headers to include in requests.
   */
  headers?: Record<string, string>;

  /**
   * Optional URL query parameters to include in requests.
   */
  queryParams?: Record<string, string>;

  /**
   * Custom fetch implementation.
   */
  fetch?: FetchFunction;

  /**
   * Include token usage information in streaming responses.
   * Defaults to `true`.
   */
  includeUsage?: boolean;

  /**
   * Whether structured outputs are enabled.
   * Defaults to `true`.
   */
  supportsStructuredOutputs?: boolean;

  /**
   * Provider name used in AI SDK telemetry and metadata.
   * Defaults to `"kado"`.
   */
  name?: string;
}

export type KadoProvider = OpenAICompatibleProvider<
  KadoChatModelId,
  string,
  string,
  string
>;

function resolveBaseURL(options: KadoProviderSettings): string {
  if (options.baseURL) {
    return withoutTrailingSlash(options.baseURL) ?? DEFAULT_KADO_BASE_URL;
  }

  if (options.pool) {
    const pool = options.pool.trim();
    if (pool.length > 0) {
      return `https://api.kado.so/p/${encodeURIComponent(pool)}/v1`;
    }
  }

  return DEFAULT_KADO_BASE_URL;
}

function resolveApiKey(apiKey?: Resolvable<string>): Resolvable<string> {
  if (apiKey !== undefined) {
    return apiKey;
  }

  return () =>
    loadApiKey({
      apiKey: undefined,
      environmentVariableName: "KADO_API_KEY",
      description: "Kado",
    });
}

/**
 * Create a Kado AI provider instance for the Vercel AI SDK.
 */
export function createKado(options: KadoProviderSettings = {}): KadoProvider {
  const hasRequestBodyFields =
    options.safetyIdentifier !== undefined || options.metadata !== undefined;

  return createOpenAICompatible<KadoChatModelId, string, string, string>({
    name: options.name ?? "kado",
    baseURL: resolveBaseURL(options),
    apiKey: resolveApiKey(options.apiKey),
    headers: options.headers,
    queryParams: options.queryParams,
    fetch: options.fetch,
    includeUsage: options.includeUsage ?? true,
    supportsStructuredOutputs: options.supportsStructuredOutputs ?? true,
    transformRequestBody: hasRequestBodyFields
      ? (args) => ({
          ...args,
          ...(options.safetyIdentifier !== undefined
            ? { safety_identifier: options.safetyIdentifier }
            : {}),
          ...(options.metadata !== undefined
            ? { metadata: options.metadata }
            : {}),
        })
      : undefined,
  });
}

/**
 * Default Kado AI provider instance.
 * Reads `KADO_API_KEY` from the environment and targets `https://api.kado.so/v1`.
 */
export const kado: KadoProvider = createKado();
