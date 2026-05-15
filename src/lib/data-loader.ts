/**
 * Client-side loader for the precomputed vocabulary artifacts.
 *
 * The artifacts live in /public/data/ and are served as static files. This
 * module fetches all four in parallel on first call, caches the result in
 * module scope, and exposes accessors that are O(1) after the initial load.
 *
 * Approximate sizes (gzipped):
 *   vocab.json       60 KB
 *   embeddings.bin   10 MB   ← dominant
 *   coords.json      400 KB
 *   vividness.json   80 KB
 *
 * On a typical connection, first load is 1–2 seconds.
 */

const EMBEDDING_DIM = 768;

interface VocabData {
  vocab: string[];
  embeddings: Float32Array;
  coords: Array<[number, number]>;
  vividness: Float32Array;
  /** Reverse index: word → position in vocab. */
  wordToIndex: Map<string, number>;
}

let cache: VocabData | null = null;
let inflight: Promise<VocabData> | null = null;

/**
 * Load all artifacts. Safe to call multiple times; returns the cached result
 * after the first call and deduplicates concurrent calls.
 */
export async function loadVocab(): Promise<VocabData> {
  if (cache) return cache;
  if (inflight) return inflight;

  inflight = (async () => {
    const [vocabResp, embeddingsResp, coordsResp, vividnessResp] =
      await Promise.all([
        fetch("/data/vocab.json"),
        fetch("/data/embeddings.bin"),
        fetch("/data/coords.json"),
        fetch("/data/vividness.json"),
      ]);

    const vocab: string[] = await vocabResp.json();
    const embeddingsBuffer = await embeddingsResp.arrayBuffer();
    const coords: Array<[number, number]> = await coordsResp.json();
    const vividnessRaw: number[] = await vividnessResp.json();

    const embeddings = new Float32Array(embeddingsBuffer);
    const vividness = new Float32Array(vividnessRaw);

    // Sanity checks.
    if (embeddings.length !== vocab.length * EMBEDDING_DIM) {
      throw new Error(
        `embeddings shape mismatch: got ${embeddings.length}, expected ${
          vocab.length * EMBEDDING_DIM
        }`,
      );
    }
    if (coords.length !== vocab.length) {
      throw new Error(
        `coords length mismatch: got ${coords.length}, expected ${vocab.length}`,
      );
    }
    if (vividness.length !== vocab.length) {
      throw new Error(
        `vividness length mismatch: got ${vividness.length}, expected ${vocab.length}`,
      );
    }

    const wordToIndex = new Map<string, number>();
    for (let i = 0; i < vocab.length; i++) {
      wordToIndex.set(vocab[i], i);
    }

    cache = { vocab, embeddings, coords, vividness, wordToIndex };
    inflight = null;
    return cache;
  })();

  return inflight;
}

/** Get the embedding for index `i` as a Float32Array view. Read-only. */
export function getEmbedding(data: VocabData, i: number): Float32Array {
  return data.embeddings.subarray(
    i * EMBEDDING_DIM,
    (i + 1) * EMBEDDING_DIM,
  );
}

/** Look up a word's vocab index, or `null` if not present. */
export function lookupWord(data: VocabData, word: string): number | null {
  const idx = data.wordToIndex.get(word.toLowerCase().trim());
  return idx === undefined ? null : idx;
}

export { EMBEDDING_DIM };
export type { VocabData };
