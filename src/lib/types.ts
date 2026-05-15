/**
 * Shared types for Latent Tourism.
 *
 * Keep this file small. Only types used in more than one place belong here.
 */

/** A single stop on a journey. */
export interface PathStop {
  /** Index into the vocab array. */
  index: number;
  /** The word itself. */
  word: string;
  /** 2D map coordinates, normalized to [0, 1]. */
  coord: [number, number];
  /** Vividness score for this word, in [0, 1]. */
  vividness: number;
  /**
   * Annotation: one sentence explaining why this word lives on the path.
   * Populated asynchronously after the route is computed. `null` while loading.
   */
  annotation: string | null;
}

/** A complete journey from origin to destination. */
export interface Journey {
  origin: string;
  destination: string;
  stops: PathStop[];
  /**
   * If the user requested a word not in the vocab, the route was computed
   * from the nearest in-vocab word. One entry per substituted endpoint
   * (origin and/or destination), so the UI can surface each. `null` when
   * both endpoints were exact matches.
   */
  fallback: Array<{
    requested: string;
    resolvedTo: string;
  }> | null;
}

/** Shape of the response from /api/annotate. */
export interface AnnotateResponse {
  annotations: Array<{
    stop: string;
    note: string;
  }>;
}
