# `@kado-so/ai-sdk-provider`

Official [Kado AI](https://kado.so) provider for the [Vercel AI SDK](https://ai-sdk.dev).

Kado is an ad-subsidized, OpenAI-compatible LLM gateway built for end-user applications (consumer chat, Q&A, search, and product assistants).

## Installation

```bash
pnpm add @kado-so/ai-sdk-provider ai
```

## Setup

Set your Kado API key in the environment:

```bash
export KADO_API_KEY="kado_live_..."
```

## Basic Usage

```ts
import { kado } from "@kado-so/ai-sdk-provider";
import { generateText } from "ai";

const { text } = await generateText({
  model: kado("kado"),
  prompt: "Plan a 3-night trip to Lisbon with a boutique hotel in Chiado.",
});

console.log(text);
```

## Per-User Configuration (`safetyIdentifier` & `metadata`)

For production apps, create a per-request provider instance with a stable, opaque `safetyIdentifier` (hash or UUID, never raw PII) and optional `metadata` such as `user_ip`:

```ts
import { createKado } from "@kado-so/ai-sdk-provider";
import { streamText } from "ai";

export async function POST(req: Request) {
  const { messages, userOpaqueId } = await req.json();

  const kado = createKado({
    apiKey: process.env.KADO_API_KEY,
    safetyIdentifier: userOpaqueId,
    metadata: {
      user_ip: req.headers.get("x-forwarded-for") ?? undefined,
    },
  });

  const result = streamText({
    model: kado("kado"),
    messages,
  });

  return result.toUIMessageStreamResponse();
}
```

## Options

`createKado(options)` accepts:

- `apiKey` — Kado API key (defaults to `process.env.KADO_API_KEY`).
- `baseURL` — Custom gateway base URL (defaults to `https://api.kado.so/v1`).
- `pool` — Optional Kado pool slug (routes to `https://api.kado.so/p/<pool>/v1` when `baseURL` is not set).
- `safetyIdentifier` — Stable, opaque end-user ID forwarded as `safety_identifier`.
- `metadata` — Optional metadata object forwarded as `metadata` (e.g. `{ user_ip }`).
- `headers` — Extra HTTP headers.
- `queryParams` — Extra URL query parameters.
- `fetch` — Custom `fetch` implementation.
- `includeUsage` — Include usage in streaming responses (default: `true`).
- `supportsStructuredOutputs` — Enable structured outputs (default: `true`).

## License

MIT
