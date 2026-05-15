/**
 * Console harness for the pathfinder — run before any UI exists.
 *
 *   npx tsx scripts/test-pathfinder.ts
 *
 * Loads the precomputed artifacts straight off disk (no browser fetch) and
 * prints the five canonical test routes from docs/pathfinding.md. If a route
 * starts reading as boring or incoherent, the algorithm has regressed.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { findPath } from "../src/lib/pathfinder";
import { EMBEDDING_DIM, type VocabData } from "../src/lib/data-loader";

const DATA = join(import.meta.dirname, "..", "public", "data");

function loadFromDisk(): VocabData {
  const vocab: string[] = JSON.parse(
    readFileSync(join(DATA, "vocab.json"), "utf-8"),
  );
  const buf = readFileSync(join(DATA, "embeddings.bin"));
  const embeddings = new Float32Array(
    buf.buffer,
    buf.byteOffset,
    buf.byteLength / 4,
  );
  const coords: Array<[number, number]> = JSON.parse(
    readFileSync(join(DATA, "coords.json"), "utf-8"),
  );
  const vividness = new Float32Array(
    JSON.parse(readFileSync(join(DATA, "vividness.json"), "utf-8")),
  );

  if (embeddings.length !== vocab.length * EMBEDDING_DIM) {
    throw new Error(
      `embeddings shape: ${embeddings.length} vs ${vocab.length * EMBEDDING_DIM}`,
    );
  }

  const wordToIndex = new Map<string, number>();
  vocab.forEach((w, i) => wordToIndex.set(w, i));
  return { vocab, embeddings, coords, vividness, wordToIndex };
}

const data = loadFromDisk();
console.log(`loaded ${data.vocab.length} words\n`);

const routes: Array<[string, string]> = [
  ["kendo", "regret"],
  ["compiler", "grief"],
  ["loneliness", "physics"],
  ["silicon", "memory"],
  ["bread", "democracy"],
];

for (const [origin, dest] of routes) {
  const t0 = performance.now();
  const journey = findPath(data, origin, dest);
  const ms = (performance.now() - t0).toFixed(0);

  const line = journey.stops.map((s) => s.word).join("  ·  ");
  console.log(`${origin} → ${dest}   (${ms}ms)`);
  console.log(`  ${line}`);
  if (journey.fallback) {
    for (const f of journey.fallback) {
      console.log(`  fallback: "${f.requested}" → "${f.resolvedTo}"`);
    }
  }
  console.log();
}
