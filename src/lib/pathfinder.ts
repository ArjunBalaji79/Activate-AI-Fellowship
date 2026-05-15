/**
 * Curiosity-weighted pathfinding through the embedding space.
 *
 * The naive walk — interpolate between two embeddings, take the nearest word at
 * each step — routes every journey through the dense generic middle ("thing",
 * "way", "feeling"). The fix is `vividness`: a per-word weight, computed at
 * build time, that biases each pick toward words worth landing on.
 *
 *   score(word, target) = cosine(word, target) × (FLOOR + (1−FLOOR) × vividness)
 *
 * See docs/pathfinding.md for the reasoning behind every constant here.
 */

import { type VocabData, getEmbedding } from "./data-loader";
import type { Journey, PathStop } from "./types";

/** Total stops including both endpoints. Fixed for v1 — see docs/cuts.md. */
export const DEFAULT_STOPS = 8;

/**
 * Interpolation range for the intermediate stops. The endpoints sit at t=0 and
 * t=1; the stops in between are spread across [T_MIN, T_MAX] rather than the
 * full [0, 1]. Pushing them off the endpoints keeps the first and last stops
 * from being mere neighbours of the origin and destination, and biases the
 * whole route toward the more interesting territory in the middle.
 */
const T_MIN = 0.2;
const T_MAX = 0.8;

/**
 * Vividness floor. A word with vividness 0 still scores `FLOOR × cosine`, so it
 * stays routable — it just loses every tie to a more vivid neighbour. Set to 0
 * and the walk detours through bizarre rarities; set to 1 and vividness stops
 * mattering. 0.3 was hand-tuned against the five test routes.
 */
const VIVIDNESS_FLOOR = 0.3;

/**
 * Diversity gate. Without it the greedy walk degenerates into morphology —
 * `suffer · suffering · suffered`, `compiled · compilation` — because a word
 * and its inflections sit almost on top of each other in the embedding space.
 *
 * Each candidate is scored against every word already on the route (endpoints
 * included). Cosine below SOFT: no penalty. Between SOFT and CAP: linearly
 * penalized. Above CAP: vetoed outright. The result is that each stop has to be
 * a genuinely new place, not a re-spelling of the last one.
 */
const DIVERSITY_SOFT = 0.58;
const DIVERSITY_CAP = 0.82;

/** Dot product. Embeddings are pre-normalized, so for unit vectors this is cosine. */
function dot(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

/**
 * Interpolate between two vectors at fraction `t`, renormalized to unit length.
 * Renormalizing keeps the target on the unit sphere so the dot product against
 * the (unit) word vectors stays a true cosine.
 */
function lerpUnit(a: Float32Array, b: Float32Array, t: number): Float32Array {
  const out = new Float32Array(a.length);
  let norm = 0;
  for (let i = 0; i < a.length; i++) {
    const v = a[i] * (1 - t) + b[i] * t;
    out[i] = v;
    norm += v * v;
  }
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}

/**
 * Diversity multiplier for a candidate against the words already on the route.
 * Returns 0 (vetoed) if the candidate is too close to any of them, otherwise a
 * factor in (0, 1] that shrinks as it crowds an existing stop.
 */
function diversityFactor(
  candidate: Float32Array,
  routeVecs: Float32Array[],
): number {
  let factor = 1;
  for (const ref of routeVecs) {
    const sim = dot(candidate, ref);
    if (sim >= DIVERSITY_CAP) return 0;
    if (sim > DIVERSITY_SOFT) {
      factor *= 1 - (sim - DIVERSITY_SOFT) / (DIVERSITY_CAP - DIVERSITY_SOFT);
    }
  }
  return factor;
}

/**
 * Pick the unused word that maximizes the curiosity-weighted score:
 *
 *   cosine(word, target) × vividness-weight × diversity-factor
 *
 * `routeVecs` holds the embeddings of every word already placed — endpoints
 * and chosen stops — so the pick is steered away from their neighbourhoods.
 */
function findBestStop(
  data: VocabData,
  target: Float32Array,
  used: Set<number>,
  routeVecs: Float32Array[],
): number {
  let bestIdx = -1;
  let bestScore = -Infinity;

  for (let i = 0; i < data.vocab.length; i++) {
    if (used.has(i)) continue;
    const vec = getEmbedding(data, i);
    const cosine = dot(vec, target);
    if (cosine <= 0) continue; // opposite hemisphere — never a sensible stop

    const diversity = diversityFactor(vec, routeVecs);
    if (diversity === 0) continue;

    const weight = VIVIDNESS_FLOOR + (1 - VIVIDNESS_FLOOR) * data.vividness[i];
    const score = cosine * weight * diversity;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/** The outcome of resolving a user-typed word to a vocab index. */
export interface WordResolution {
  /** Index into the vocab array. */
  index: number;
  /** The in-vocab word actually used (may differ from what was typed). */
  word: string;
  /** The word the user typed, lowercased and trimmed. */
  requested: string;
  /** True when `word` is a substitute because `requested` wasn't in vocab. */
  isFallback: boolean;
}

/** Common English suffixes, longest first, for cheap morphological fallback. */
const SUFFIXES = ["ness", "ing", "ies", "ful", "est", "ed", "er", "es", "ly", "s"];

/**
 * Levenshtein distance with an early-out: returns a value `> cap` (not the true
 * distance) as soon as the whole working row exceeds `cap`. Lets the nearest-
 * word scan skip most of the vocabulary cheaply.
 */
function editDistance(a: string, b: string, cap: number): number {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > cap) return cap + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

/**
 * Resolve a user-typed word to a vocab index. Tries, in order:
 *   1. exact match
 *   2. suffix-stripped match (`regretfully` → `regretful` → `regret`)
 *   3. nearest word by edit distance
 *
 * Always returns a resolution — the embedding space has no "not found".
 */
export function resolveWord(data: VocabData, raw: string): WordResolution {
  const requested = raw.toLowerCase().trim().replace(/[^a-z]/g, "");

  const exact = data.wordToIndex.get(requested);
  if (exact !== undefined) {
    return { index: exact, word: requested, requested, isFallback: false };
  }

  // Morphological fallback: peel suffixes until something lands in vocab.
  let stem = requested;
  for (let pass = 0; pass < 3 && stem.length > 3; pass++) {
    let peeled = false;
    for (const suf of SUFFIXES) {
      if (stem.endsWith(suf) && stem.length - suf.length >= 3) {
        const candidate = stem.slice(0, stem.length - suf.length);
        const hit = data.wordToIndex.get(candidate);
        if (hit !== undefined) {
          return { index: hit, word: candidate, requested, isFallback: true };
        }
        stem = candidate;
        peeled = true;
        break;
      }
    }
    if (!peeled) break;
  }

  // Last resort: nearest word by edit distance over the whole vocab.
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < data.vocab.length; i++) {
    const d = editDistance(requested, data.vocab[i], bestDist);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
      if (d <= 1) break;
    }
  }
  return {
    index: bestIdx,
    word: data.vocab[bestIdx],
    requested,
    isFallback: true,
  };
}

/**
 * Compute a journey: greedy curiosity-weighted walk from `originRaw` to
 * `destRaw` through `numStops` total stops (endpoints included).
 *
 * Stops carry no annotations — those arrive later from /api/annotate.
 */
export function findPath(
  data: VocabData,
  originRaw: string,
  destRaw: string,
  numStops: number = DEFAULT_STOPS,
): Journey {
  const origin = resolveWord(data, originRaw);
  const dest = resolveWord(data, destRaw);

  const originVec = getEmbedding(data, origin.index);
  const destVec = getEmbedding(data, dest.index);

  // No-repeat: a word can't appear twice. Seed with both endpoints so the
  // middle of the line can't simply re-pick the origin or destination.
  const indices: number[] = [origin.index];
  const used = new Set<number>([origin.index, dest.index]);

  // Every word already on the route, for the diversity gate. Both endpoints
  // count — that's what stops the walk from picking `regrets` next to `regret`.
  const routeVecs: Float32Array[] = [originVec, destVec];

  const intermediates = numStops - 2;
  for (let i = 1; i < numStops - 1; i++) {
    // Spread the intermediate stops across [T_MIN, T_MAX], not [0, 1].
    const t =
      intermediates === 1
        ? 0.5
        : T_MIN + ((T_MAX - T_MIN) * (i - 1)) / (intermediates - 1);
    const target = lerpUnit(originVec, destVec, t);
    const best = findBestStop(data, target, used, routeVecs);
    indices.push(best);
    used.add(best);
    routeVecs.push(getEmbedding(data, best));
  }
  indices.push(dest.index);

  const stops: PathStop[] = indices.map((idx) => ({
    index: idx,
    word: data.vocab[idx],
    coord: data.coords[idx],
    vividness: data.vividness[idx],
    annotation: null,
  }));

  const fallback: Journey["fallback"] = [];
  if (origin.isFallback) {
    fallback.push({ requested: origin.requested, resolvedTo: origin.word });
  }
  if (dest.isFallback) {
    fallback.push({ requested: dest.requested, resolvedTo: dest.word });
  }

  return {
    origin: origin.word,
    destination: dest.word,
    stops,
    fallback: fallback.length > 0 ? fallback : null,
  };
}

/**
 * The `k` nearest words to a given vocab index, by cosine similarity.
 * Used by the optional stop-detail panel; cheap enough to run on demand.
 */
export function nearestNeighbors(
  data: VocabData,
  index: number,
  k: number,
): number[] {
  const vec = getEmbedding(data, index);
  const scored: Array<{ i: number; sim: number }> = [];
  for (let i = 0; i < data.vocab.length; i++) {
    if (i === index) continue;
    scored.push({ i, sim: dot(getEmbedding(data, i), vec) });
  }
  scored.sort((a, b) => b.sim - a.sim);
  return scored.slice(0, k).map((s) => s.i);
}
