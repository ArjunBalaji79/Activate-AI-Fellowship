import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

import { buildAnnotationPrompt } from "@/lib/prompts";
import type { AnnotateResponse } from "@/lib/types";

/**
 * POST /api/annotate
 *
 * Body: { stops: string[] }  — the ordered words of a computed route.
 * Returns: a stream of newline-delimited JSON, one `{ stop, note }` per line.
 *
 * The annotations are streamed so each stop's note can fade into the itinerary
 * the moment it's written, rather than after the whole route is done. One
 * Claude call per distinct route, the finished set cached in module scope by
 * route hash — a repeat of the same journey replays instantly.
 *
 * The map renders fine without this endpoint; annotations are the prose layer.
 */

const MODEL = "claude-sonnet-4-6";
const NDJSON = { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" };

/** Route hash → annotations. In-memory is enough for v1 (see ARCHITECTURE.md). */
const cache = new Map<string, AnnotateResponse["annotations"]>();

export async function POST(request: Request) {
  let stops: unknown;
  try {
    stops = (await request.json())?.stops;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (
    !Array.isArray(stops) ||
    stops.length < 2 ||
    !stops.every((s) => typeof s === "string" && s.length > 0)
  ) {
    return NextResponse.json(
      { error: "Body must be { stops: string[] } with at least two stops." },
      { status: 400 },
    );
  }
  const route = stops as string[];
  const cacheKey = route.join("→");

  // Cached route: replay the finished annotations as one immediate burst, in
  // the same line format the live stream uses, so the client reads it alike.
  const cached = cache.get(cacheKey);
  if (cached) {
    const body = cached.map((a) => JSON.stringify(a)).join("\n") + "\n";
    return new Response(body, { headers: NDJSON });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    // Not an error the user caused — the map still works, just without prose.
    return NextResponse.json(
      { error: "Annotations are unavailable: ANTHROPIC_API_KEY is not set." },
      { status: 503 },
    );
  }

  const client = new Anthropic({ apiKey });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const collected: AnnotateResponse["annotations"] = [];
      let buffer = "";

      // Parse one model line; forward it if it's a well-formed annotation.
      const emitLine = (raw: string) => {
        const line = raw.trim();
        if (!line) return;
        try {
          const obj = JSON.parse(line) as { stop?: unknown; note?: unknown };
          if (typeof obj.note === "string") {
            const annotation = {
              stop: typeof obj.stop === "string" ? obj.stop : "",
              note: obj.note.trim(),
            };
            collected.push(annotation);
            controller.enqueue(
              encoder.encode(JSON.stringify(annotation) + "\n"),
            );
          }
        } catch {
          // Incomplete or stray line — the model is still mid-thought.
        }
      };

      try {
        const modelStream = client.messages.stream({
          model: MODEL,
          max_tokens: 1200,
          messages: [{ role: "user", content: buildAnnotationPrompt(route) }],
        });

        modelStream.on("text", (delta) => {
          buffer += delta;
          let newline: number;
          while ((newline = buffer.indexOf("\n")) >= 0) {
            emitLine(buffer.slice(0, newline));
            buffer = buffer.slice(newline + 1);
          }
        });

        await modelStream.finalMessage();
        emitLine(buffer); // flush any unterminated final line

        if (collected.length > 0) cache.set(cacheKey, collected);
        controller.close();
      } catch (error) {
        console.error("annotate: Claude stream failed", error);
        controller.error(error);
      }
    },
  });

  return new Response(stream, { headers: NDJSON });
}
