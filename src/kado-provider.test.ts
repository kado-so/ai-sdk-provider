import { generateText } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createKado, DEFAULT_KADO_BASE_URL, kado } from "./index.js";

function createMockFetch(responseText = "Hello from Kado") {
  const calls: Array<{
    url: string;
    headers: Record<string, string>;
    body: Record<string, unknown>;
  }> = [];

  const mockFetch: typeof fetch = vi.fn(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const rawHeaders = new Headers(init?.headers);
    const headers: Record<string, string> = {};
    rawHeaders.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });

    const body =
      typeof init?.body === "string"
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : {};

    calls.push({ url, headers, body });

    return new Response(
      JSON.stringify({
        id: "chatcmpl-test-123",
        object: "chat.completion",
        created: 1730000000,
        model: "kado",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: responseText,
            },
            finish_reason: "stop",
          },
        ],
        usage: {
          prompt_tokens: 12,
          completion_tokens: 8,
          total_tokens: 20,
        },
      }),
      {
        status: 200,
        headers: {
          "content-type": "application/json",
        },
      },
    );
  });

  return { mockFetch, calls };
}

describe("@kado-so/ai-sdk-provider", () => {
  const originalApiKey = process.env.KADO_API_KEY;

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.KADO_API_KEY;
    } else {
      process.env.KADO_API_KEY = originalApiKey;
    }
  });

  it("sends requests to the default Kado base URL with Bearer auth", async () => {
    const { mockFetch, calls } = createMockFetch("Lisbon itinerary");
    const provider = createKado({
      apiKey: "kado_live_test_key",
      fetch: mockFetch,
    });

    const result = await generateText({
      model: provider("kado"),
      prompt: "Plan a trip to Lisbon",
    });

    expect(result.text).toBe("Lisbon itinerary");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${DEFAULT_KADO_BASE_URL}/chat/completions`);
    expect(calls[0]?.headers.authorization).toBe("Bearer kado_live_test_key");
    expect(calls[0]?.body.model).toBe("kado");
  });

  it("resolves KADO_API_KEY lazily from process.env when apiKey is omitted", async () => {
    process.env.KADO_API_KEY = "kado_live_from_env";
    const { mockFetch, calls } = createMockFetch();
    const provider = createKado({ fetch: mockFetch });

    await generateText({
      model: provider("kado"),
      prompt: "Hello",
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.authorization).toBe("Bearer kado_live_from_env");
  });

  it("routes to the pool endpoint when pool is specified", async () => {
    const { mockFetch, calls } = createMockFetch();
    const provider = createKado({
      apiKey: "kado_live_pool_key",
      pool: "travel-app",
      fetch: mockFetch,
    });

    await generateText({
      model: provider("kado"),
      prompt: "Best hotels in Chiado?",
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://api.kado.so/p/travel-app/v1/chat/completions",
    );
  });

  it("forwards safetyIdentifier and metadata in the request body", async () => {
    const { mockFetch, calls } = createMockFetch();
    const provider = createKado({
      apiKey: "kado_live_test_key",
      safetyIdentifier: "usr_hash_98765",
      metadata: {
        user_ip: "203.0.113.42",
        locale: "en-US",
      },
      fetch: mockFetch,
    });

    await generateText({
      model: provider("kado"),
      prompt: "Recommend a carry-on suitcase",
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.body.safety_identifier).toBe("usr_hash_98765");
    expect(calls[0]?.body.metadata).toEqual({
      user_ip: "203.0.113.42",
      locale: "en-US",
    });
  });

  it("normalizes trailing slashes on custom baseURL", async () => {
    const { mockFetch, calls } = createMockFetch();
    const provider = createKado({
      apiKey: "kado_live_test_key",
      baseURL: "https://ai-api.si.kado.so/v1/",
      fetch: mockFetch,
    });

    await generateText({
      model: provider("kado"),
      prompt: "Staging check",
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://ai-api.si.kado.so/v1/chat/completions");
  });

  it("exports a default kado provider instance", () => {
    const model = kado("kado");
    expect(model.modelId).toBe("kado");
    expect(model.provider).toBe("kado.chat");
  });
});
