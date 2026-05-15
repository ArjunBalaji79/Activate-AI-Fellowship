/**
 * Per-journey 2D projection for the map.
 *
 * The vocabulary has a global UMAP projection (coords.json), but connecting a
 * route's eight stops in journey order through their UMAP positions produces a
 * tangle — UMAP's 2D shadow doesn't preserve the path the walk took through
 * 768-D space. A route has to read as a route.
 *
 * So each journey gets its own honest linear projection:
 *
 *   x-axis  the origin→destination direction. A stop's x is how far along the
 *           journey it sits. Because the walk steps along this exact line, the
 *           stops come out ordered — the route reads left-to-right.
 *   y-axis  the direction of greatest spread among the stops, orthogonal to x.
 *           This is the real bend of the route: how far each stop strays from
 *           the straight line between the two ideas.
 *
 * Both axes are computed from the embeddings themselves, per journey. The
 * background scatter is projected through the same axes, so it stays an honest
 * picture of the territory this particular route crosses.
 */

import { EMBEDDING_DIM, getEmbedding, type VocabData } from "./data-loader";

export type Point = [number, number];

export interface JourneyProjection {
  /** Projected [x, y] for each stop, in order. Raw units — caller fits them. */
  stops: Point[];
  /** Projected [x, y] for each background sample index. */
  background: Point[];
}

/** Power-iteration steps for the y-axis. The system is tiny; this is plenty. */
const POWER_ITERATIONS = 48;

/**
 * Project a journey and a background sample into the journey's own 2D frame.
 *
 * @param stopIndices  vocab indices of the route's stops, in order
 * @param bgIndices    vocab indices to scatter as background texture
 */
export function projectJourney(
  data: VocabData,
  stopIndices: number[],
  bgIndices: number[],
): JourneyProjection {
  const D = EMBEDDING_DIM;
  const origin = getEmbedding(data, stopIndices[0]);
  const dest = getEmbedding(data, stopIndices[stopIndices.length - 1]);

  // x-axis: unit vector from origin to destination.
  const axisX = new Float32Array(D);
  let xNorm = 0;
  for (let i = 0; i < D; i++) {
    const v = dest[i] - origin[i];
    axisX[i] = v;
    xNorm += v * v;
  }
  xNorm = Math.sqrt(xNorm) || 1;
  for (let i = 0; i < D; i++) axisX[i] /= xNorm;

  // Each stop's displacement from the origin, with the x-component removed —
  // what's left is how the stop strays off the straight line.
  const residuals: Float32Array[] = stopIndices.map((idx) => {
    const e = getEmbedding(data, idx);
    const r = new Float32Array(D);
    for (let i = 0; i < D; i++) r[i] = e[i] - origin[i];
    let along = 0;
    for (let i = 0; i < D; i++) along += r[i] * axisX[i];
    for (let i = 0; i < D; i++) r[i] -= along * axisX[i];
    return r;
  });

  // y-axis: the leading principal direction of those residuals, by power
  // iteration. A fixed seed keeps the projection deterministic — the same
  // journey URL must always draw the same map.
  let y: Float32Array = new Float32Array(D);
  for (let i = 0; i < D; i++) y[i] = Math.sin(i * 2.399963229728653);
  y = normalizeOrthogonal(y, axisX);

  for (let step = 0; step < POWER_ITERATIONS; step++) {
    const next = new Float32Array(D);
    for (const r of residuals) {
      let proj = 0;
      for (let i = 0; i < D; i++) proj += r[i] * y[i];
      for (let i = 0; i < D; i++) next[i] += proj * r[i];
    }
    y = normalizeOrthogonal(next, axisX);
  }
  const axisY = y;

  const project = (idx: number): Point => {
    const e = getEmbedding(data, idx);
    let x = 0;
    let yy = 0;
    for (let i = 0; i < D; i++) {
      const d = e[i] - origin[i];
      x += d * axisX[i];
      yy += d * axisY[i];
    }
    return [x, yy];
  };

  const rawStops = stopIndices.map(project);
  const rawBg = bgIndices.map(project);

  // The y-axis sign from power iteration is arbitrary. Flip it so the route
  // always bows the same way — a consistent upward arch reads as intentional,
  // a coin-flip between arch and valley reads as a bug.
  let orthoSum = 0;
  for (let i = 1; i < rawStops.length - 1; i++) orthoSum += rawStops[i][1];
  if (orthoSum > 0) {
    for (const p of rawStops) p[1] = -p[1];
    for (const p of rawBg) p[1] = -p[1];
  }

  // Lay the stops out as an itinerary: evenly spaced left-to-right. The true
  // along-axis projection bunches the intermediate stops in the middle (they
  // are, semantically, all "in between") — even spacing is what makes the
  // route legible. The *bend* stays real: y is the genuine off-axis stray,
  // scaled to a fixed, tasteful arc height so every route reads consistently.
  const n = rawStops.length;

  // Both endpoints project to ortho 0 (the origin is the reference point, and
  // axisY is orthogonal to the origin→destination axis the destination lies
  // on). Scaling around 0 therefore puts both endpoints on the centerline —
  // the route enters and leaves level and bows through the middle, the way an
  // airline arc should.
  const orthos = rawStops.map((p) => p[1]);
  let maxAbsOrtho = 0;
  for (const o of orthos) maxAbsOrtho = Math.max(maxAbsOrtho, Math.abs(o));
  maxAbsOrtho = maxAbsOrtho || 1;

  /** Arc height as a fraction of the route's width. */
  const BEND = 0.42;
  const toY = (ortho: number) => 0.5 + (BEND * ortho) / (2 * maxAbsOrtho);

  // The star-field is spread by its own robust extent (3rd–97th percentile of
  // the background's projected coordinates) so it fills the frame instead of
  // collapsing into a clump — most of the vocabulary projects to a small dense
  // region on any given pair of axes. The route is drawn on top in its own
  // fit: the field is the ground, the route the figure.
  const bgXsSorted = rawBg.map((p) => p[0]).sort((a, b) => a - b);
  const bgYsSorted = rawBg.map((p) => p[1]).sort((a, b) => a - b);
  const percentile = (sorted: number[], q: number): number =>
    sorted.length === 0
      ? 0
      : sorted[
          Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))
        ];
  const bgX0 = percentile(bgXsSorted, 0.03);
  const bgY0 = percentile(bgYsSorted, 0.03);
  const bgXSpan = percentile(bgXsSorted, 0.97) - bgX0 || 1;
  const bgYSpan = percentile(bgYsSorted, 0.97) - bgY0 || 1;

  return {
    stops: rawStops.map((p, i) => [i / (n - 1), toY(p[1])] as Point),
    background: rawBg.map(
      (p) =>
        [(p[0] - bgX0) / bgXSpan, (p[1] - bgY0) / bgYSpan] as Point,
    ),
  };
}

/** Remove the `axis` component from `v`, then return it as a unit vector. */
function normalizeOrthogonal(
  v: Float32Array,
  axis: Float32Array,
): Float32Array {
  let dotAxis = 0;
  for (let i = 0; i < v.length; i++) dotAxis += v[i] * axis[i];
  for (let i = 0; i < v.length; i++) v[i] -= dotAxis * axis[i];

  let norm = 0;
  for (let i = 0; i < v.length; i++) norm += v[i] * v[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= norm;
  return v;
}
